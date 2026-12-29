import { Order as JsOrder } from 'blockly/javascript';
import { Blockly, javascriptGenerator } from './blocklyConfig';
import { runWorkspaceProgram } from './runner';
import { playInstrumentNote, playSoundFx } from './soundEngine';

const MAZE_DIRS = [
  { dr: -1, dc: 0 }, // 0: North (-Y)
  { dr: 0, dc: 1 },  // 1: East (+X)
  { dr: 1, dc: 0 },  // 2: South (+Y)
  { dr: 0, dc: -1 }, // 3: West (-X)
];

function sleepAbortable(ms, signal) {
  if (signal?.aborted) return Promise.reject(new Error('USER_CANCELLED'));
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(t);
      reject(new Error('USER_CANCELLED'));
    };
    const t = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

function compileGameWorkspace(workspace, withTraceHighlight) {
  const prevPrefix = javascriptGenerator.STATEMENT_PREFIX;
  javascriptGenerator.STATEMENT_PREFIX = withTraceHighlight ? 'await __hl(%1);\n' : null;
  let code = '';
  try {
    code = javascriptGenerator.workspaceToCode(workspace);
  } finally {
    javascriptGenerator.STATEMENT_PREFIX = prevPrefix;
  }
  return code;
}

// ============================================================
// 1. PUZZLE EVALUATOR (HEWAN / BLOCKLY GAMES)
// ============================================================
export function evaluatePuzzleWorkspace(workspace, suite) {
  const list = suite?.primary?.items || [];
  if (!workspace || list.length === 0) {
    return { passed: false, items: [], summary: 'Workspace belum siap.' };
  }

  const cardBlocks = workspace.getAllBlocks(false).filter((b) => b.type === 'puzzle_organism');
  const results = [];

  for (const meta of list) {
    const blk = cardBlocks.find((b) => b.orgId_ === meta.id);
    if (!blk) {
      results.push({
        id: meta.id,
        name: meta.nameId,
        picOk: false,
        legsOk: false,
        traitsOk: false,
        traitsCount: 0,
        detail: 'Kartu hewan tidak ditemukan.',
      });
      continue;
    }

    const picBlk = blk.getInputTargetBlock('PICTURE');
    const picOk = Boolean(picBlk && picBlk.type === 'puzzle_picture' && picBlk.picOrgId_ === meta.id);

    const legsVal = blk.getFieldValue('LEGS');
    const legsOk = legsVal === meta.legs;

    const attachedTraits = [];
    let tBlk = blk.getInputTargetBlock('TRAITS');
    while (tBlk) {
      if (tBlk.type === 'puzzle_trait' && tBlk.traitId_) {
        attachedTraits.push(tBlk.traitId_);
      }
      tBlk = tBlk.getNextBlock();
    }

    const expectedIds = meta.traits.map((t) => t.id);
    const matchedTraits = expectedIds.filter((id) => attachedTraits.includes(id)).length;
    const traitsOk =
      attachedTraits.length === expectedIds.length && matchedTraits === expectedIds.length;

    const wrongParts = [];
    if (!picOk) wrongParts.push('gambar');
    if (!legsOk) wrongParts.push('jumlah kaki');
    if (!traitsOk) wrongParts.push('2 ciri');

    results.push({
      id: meta.id,
      name: meta.nameId,
      picOk,
      legsOk,
      traitsOk,
      traitsCount: matchedTraits,
      ok: picOk && legsOk && traitsOk,
      detail:
        wrongParts.length === 0
          ? 'Lengkap & tepat'
          : `Periksa: ${wrongParts.join(', ')}`,
    });
  }

  const correctCount = results.filter((r) => r.ok).length;
  const passed = correctCount === results.length && results.length > 0;
  return {
    passed,
    correctCount,
    totalCount: results.length,
    items: results,
    summary: passed
      ? `Hebat! Ke-${results.length} klasifikasi hewan benar semua.`
      : `${correctCount} dari ${results.length} hewan sudah tepat. Cek indikator tiap kartu.`,
  };
}

// ============================================================
// 2. MAZE SIMULATOR & MULTI-VARIANT VERIFIER
// ============================================================
export async function executeMazeOnVariant(
  code,
  variant,
  {
    animate = false,
    onStageUpdate = null,
    speedMsRef = null,
    mutedRef = null,
    signal = null,
    stepController = null,
    onHighlight = null,
    onStepPause = null,
    workspace = null,
  } = {}
) {
  let r = variant.start.r;
  let c = variant.start.c;
  let dir = variant.start.dir;
  const trail = [{ r, c }];
  let steps = 0;
  let crashed = false;
  let stepCounter = 0;

  const isGoal = () => r === variant.goal.r && c === variant.goal.c;

  const emit = (statusText = '', crashPos = null) => {
    if (!onStageUpdate) return;
    onStageUpdate({
      mode: 'maze',
      maze: variant,
      r,
      c,
      dir,
      trail: [...trail],
      crashed,
      crashPos,
      goalReached: isGoal(),
      statusText,
      sprite: 'robot',
    });
  };

  const canWalk = (relDir) => {
    const checkDir = (dir + relDir + 4) % 4;
    const nr = r + MAZE_DIRS[checkDir].dr;
    const nc = c + MAZE_DIRS[checkDir].dc;
    return Boolean(variant.grid[nr]?.[nc] > 0);
  };

  const api = {
    notDone: () => !isGoal() && !crashed,
    isPathForward: () => canWalk(0),
    isPathLeft: () => canWalk(3),
    isPathRight: () => canWalk(1),
    async moveForward() {
      if (signal?.aborted) throw new Error('USER_CANCELLED');
      if (crashed || isGoal()) return;
      steps += 1;
      if (steps > 180) throw new Error('MAX_STEPS');

      const nr = r + MAZE_DIRS[dir].dr;
      const nc = c + MAZE_DIRS[dir].dc;
      if (!(variant.grid[nr]?.[nc] > 0)) {
        crashed = true;
        emit('Menabrak dinding!', { r: nr, c: nc });
        if (animate) playSoundFx('bump', Boolean(mutedRef?.current));
        throw new Error('MAZE_CRASH');
      }
      r = nr;
      c = nc;
      trail.push({ r, c });
      emit(isGoal() ? 'Tujuan tercapai!' : '');
      if (animate) {
        const waitMs = Math.max(40, (speedMsRef?.current ?? 60) * 3);
        await sleepAbortable(waitMs, signal);
      }
    },
    async turnLeft() {
      if (signal?.aborted) throw new Error('USER_CANCELLED');
      if (crashed || isGoal()) return;
      steps += 1;
      if (steps > 180) throw new Error('MAX_STEPS');
      dir = (dir + 3) % 4;
      emit();
      if (animate) {
        const waitMs = Math.max(30, (speedMsRef?.current ?? 60) * 2.2);
        await sleepAbortable(waitMs, signal);
      }
    },
    async turnRight() {
      if (signal?.aborted) throw new Error('USER_CANCELLED');
      if (crashed || isGoal()) return;
      steps += 1;
      if (steps > 180) throw new Error('MAX_STEPS');
      dir = (dir + 1) % 4;
      emit();
      if (animate) {
        const waitMs = Math.max(30, (speedMsRef?.current ?? 60) * 2.2);
        await sleepAbortable(waitMs, signal);
      }
    },
  };

  emit();

  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const wrapped = `let __guard = 600;\n${code}`;
    const fn = new AsyncFunction('__maze', '__hl', wrapped);
    await fn(api, async (blockId) => {
      if (signal?.aborted) throw new Error('USER_CANCELLED');
      if (animate) onHighlight?.(blockId);
      if (stepController?.paused && workspace) {
        stepCounter += 1;
        const b = workspace.getBlockById?.(blockId);
        onStepPause?.({
          stepIndex: stepCounter,
          blockId,
          label: b ? String(b.toString(40) || b.type) : 'Blok',
        });
        await stepController.waitNext(signal);
      }
    });
  } catch (err) {
    const m = String(err?.message || err || '');
    if (m.includes('USER_CANCELLED')) {
      return { passed: false, reason: 'Dihentikan pengguna.', cancelled: true };
    }
    if (m.includes('MAZE_CRASH')) {
      return { passed: false, reason: 'Robot menabrak tembok labirin! Periksa arah atau belokanmu.' };
    }
    if (m.includes('INFINITE_LOOP') || m.includes('MAX_STEPS')) {
      return {
        passed: false,
        reason: 'Robot berputar terlalu lama tanpa mencapai tujuan (indikasi loop tak berhenti).',
      };
    }
    return { passed: false, reason: `Kesalahan eksekusi: ${m}` };
  } finally {
    if (animate) onHighlight?.(null);
  }

  if (isGoal()) {
    if (animate) playSoundFx('win', Boolean(mutedRef?.current));
    return { passed: true, steps };
  }
  return {
    passed: false,
    reason: 'Program selesai, tetapi robot belum sampai di titik tujuan.',
  };
}

export async function runMazeChallenge(workspace, suite, opts = {}) {
  const usedBlocks = workspace.getAllBlocks(false).length;
  const maxBlocks = suite.config.maxBlocks ?? Infinity;
  const overQuota = usedBlocks > maxBlocks;

  if (usedBlocks === 0) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [],
      summary: 'Kanvas masih kosong. Susun blok perintah terlebih dahulu!',
    };
  }

  const animCode = compileGameWorkspace(workspace, true);
  const primaryRes = await executeMazeOnVariant(animCode, suite.primary, {
    ...opts,
    animate: true,
    workspace,
  });

  if (primaryRes.cancelled) {
    return {
      passed: false,
      cancelled: true,
      usedBlocks,
      maxBlocks,
      variantResults: [{ label: 'Peta Utama', passed: false }],
      summary: primaryRes.reason,
    };
  }

  const variantResults = [{ label: 'Peta Utama', passed: primaryRes.passed }];
  if (!primaryRes.passed) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults,
      summary: primaryRes.reason,
    };
  }

  if (overQuota) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults,
      summary: `Sampai tujuan, tetapi jumlah blok (${usedBlocks}) melebihi batas maksimal (${maxBlocks} blok). Sederhanakan pakai loop/kondisi!`,
    };
  }

  if (suite.checks.length > 0) {
    const fastCode = compileGameWorkspace(workspace, false);
    for (let i = 0; i < suite.checks.length; i++) {
      const res = await executeMazeOnVariant(fastCode, suite.checks[i], { animate: false });
      variantResults.push({ label: `Varian Acak #${i + 2}`, passed: res.passed });
      if (!res.passed) {
        return {
          passed: false,
          usedBlocks,
          maxBlocks,
          variantResults,
          summary:
            `Berhasil di peta utama, tetapi gagal pada Varian #${i + 2} (${res.reason}) ` +
            'Gunakan perulangan atau sensor kondisi jalur agar lulus di semua variasi peta!',
        };
      }
    }
  }

  return {
    passed: true,
    usedBlocks,
    maxBlocks,
    variantResults,
    summary:
      suite.checks.length > 0
        ? `Mantap! Logika kamu lulus di peta utama dan ${suite.checks.length} varian peta acak sekaligus.`
        : `Tuntas! Robot berhasil mencapai tujuan menggunakan ${usedBlocks} blok.`,
  };
}

// ============================================================
// 3. BIRD SIMULATOR & MULTI-VARIANT VERIFIER
// ============================================================
function distPointToSegment(px, py, seg) {
  const vx = seg.x2 - seg.x1;
  const vy = seg.y2 - seg.y1;
  const wx = px - seg.x1;
  const wy = py - seg.y1;
  const len2 = vx * vx + vy * vy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / len2));
  const projX = seg.x1 + t * vx;
  const projY = seg.y1 + t * vy;
  return Math.hypot(px - projX, py - projY);
}

export async function executeBirdOnVariant(
  code,
  variant,
  {
    animate = false,
    onStageUpdate = null,
    speedMsRef = null,
    mutedRef = null,
    signal = null,
    stepController = null,
    onHighlight = null,
    onStepPause = null,
    workspace = null,
  } = {}
) {
  let x = variant.bird.x;
  let y = variant.bird.y;
  let heading = 0;
  let hasWorm = Boolean(variant.startHasWorm);
  const trail = [{ x, y }];
  let tick = 0;
  let stepCounter = 0;

  const emit = (statusText = '', crashed = false) => {
    if (!onStageUpdate) return;
    onStageUpdate({
      mode: 'bird',
      arena: variant,
      x,
      y,
      heading,
      hasWorm,
      trail: [...trail],
      crashed,
      statusText,
      sprite: 'bird',
    });
  };

  const api = {
    heading: (deg) => {
      heading = Number(deg) || 0;
    },
    noWorm: () => !hasWorm,
    getX: () => Math.round(x),
    getY: () => Math.round(y),
  };

  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
  let tickFn;
  try {
    tickFn = new AsyncFunction('__bird', '__hl', code);
  } catch (err) {
    return { passed: false, reason: `Susunan blok belum lengkap: ${err.message}` };
  }

  emit();

  while (tick < 110) {
    if (signal?.aborted) return { passed: false, reason: 'Dihentikan pengguna.', cancelled: true };
    tick += 1;

    try {
      await tickFn(api, async (blockId) => {
        if (signal?.aborted) throw new Error('USER_CANCELLED');
        if (animate && tick === 1) onHighlight?.(blockId);
        if (animate && stepController?.paused && workspace && tick <= 3) {
          stepCounter += 1;
          const b = workspace.getBlockById?.(blockId);
          onStepPause?.({
            stepIndex: stepCounter,
            blockId,
            label: b ? String(b.toString(40) || b.type) : 'Blok',
          });
          await stepController.waitNext(signal);
        }
      });
    } catch (err) {
      const m = String(err?.message || err || '');
      if (m.includes('USER_CANCELLED')) {
        return { passed: false, reason: 'Dihentikan pengguna.', cancelled: true };
      }
      return { passed: false, reason: `Kesalahan kondisi: ${m}` };
    }

    const rad = (heading * Math.PI) / 180;
    const stepSize = 3.2;
    x += Math.cos(rad) * stepSize;
    y += Math.sin(rad) * stepSize;
    trail.push({ x, y });

    if (x < 1 || x > 99 || y < 1 || y > 99) {
      emit('Keluar batas arena!', true);
      if (animate) playSoundFx('bump', Boolean(mutedRef?.current));
      return { passed: false, reason: 'Burung terbang keluar batas arena!' };
    }

    for (const wall of variant.walls || []) {
      if (distPointToSegment(x, y, wall) <= 2.3) {
        emit('Menabrak penghalang!', true);
        if (animate) playSoundFx('bump', Boolean(mutedRef?.current));
        return { passed: false, reason: 'Burung menabrak dinding penghalang! Cek batas koordinat x/y.' };
      }
    }

    if (!hasWorm && Math.hypot(x - variant.worm.x, y - variant.worm.y) <= 9.5) {
      hasWorm = true;
      if (animate) playSoundFx('coin', Boolean(mutedRef?.current));
    }

    if (hasWorm && Math.hypot(x - variant.nest.x, y - variant.nest.y) <= 9.5) {
      emit('Sampai di sarang!');
      if (animate) {
        onHighlight?.(null);
        playSoundFx('win', Boolean(mutedRef?.current));
      }
      return { passed: true, ticks: tick };
    }

    emit();
    if (animate) {
      const waitMs = Math.max(18, Math.round((speedMsRef?.current ?? 60) * 0.75));
      try {
        await sleepAbortable(waitMs, signal);
      } catch {
        return { passed: false, reason: 'Dihentikan pengguna.', cancelled: true };
      }
    }
  }

  if (animate) onHighlight?.(null);
  return {
    passed: false,
    reason: hasWorm
      ? 'Sudah mengambil cacing, tetapi belum mencapai sarang sebelum batas waktu.'
      : 'Belum berhasil mengambil cacing sebelum batas waktu.',
  };
}

export async function runBirdChallenge(workspace, suite, opts = {}) {
  const usedBlocks = workspace.getAllBlocks(false).length;
  const maxBlocks = suite.config.maxBlocks ?? Infinity;
  const overQuota = usedBlocks > maxBlocks;

  if (usedBlocks === 0) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [],
      summary: 'Kanvas masih kosong. Tambahkan blok arah terbang atau kondisi!',
    };
  }

  const animCode = compileGameWorkspace(workspace, true);
  const primaryRes = await executeBirdOnVariant(animCode, suite.primary, {
    ...opts,
    animate: true,
    workspace,
  });

  if (primaryRes.cancelled) {
    return {
      passed: false,
      cancelled: true,
      usedBlocks,
      maxBlocks,
      variantResults: [{ label: 'Arena Utama', passed: false }],
      summary: primaryRes.reason,
    };
  }

  const variantResults = [{ label: 'Arena Utama', passed: primaryRes.passed }];
  if (!primaryRes.passed) {
    return { passed: false, usedBlocks, maxBlocks, variantResults, summary: primaryRes.reason };
  }

  if (overQuota) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults,
      summary: `Sampai di sarang, tetapi jumlah blok (${usedBlocks}) melebihi kuota (${maxBlocks} blok).`,
    };
  }

  if (suite.checks.length > 0) {
    const fastCode = compileGameWorkspace(workspace, false);
    for (let i = 0; i < suite.checks.length; i++) {
      const res = await executeBirdOnVariant(fastCode, suite.checks[i], { animate: false });
      variantResults.push({ label: `Varian Posisi #${i + 2}`, passed: res.passed });
      if (!res.passed) {
        return {
          passed: false,
          usedBlocks,
          maxBlocks,
          variantResults,
          summary: `Berhasil di arena awal, tetapi gagal saat posisi digeser (Varian #${i + 2}: ${res.reason})`,
        };
      }
    }
  }

  return {
    passed: true,
    usedBlocks,
    maxBlocks,
    variantResults,
    summary:
      suite.checks.length > 0
        ? `Luar biasa! Logika koordinatmu lolos di arena utama dan ${suite.checks.length} posisi varian acak.`
        : `Tuntas! Burung tiba di sarang dengan ${usedBlocks} blok.`,
  };
}

// ============================================================
// 4. TURTLE GEOMETRY VERIFIER
// ============================================================
function segMidpointMatches(target, drawnList, tol = 7) {
  const tx1 = target.x1;
  const ty1 = target.y1;
  const tx2 = target.x2;
  const ty2 = target.y2;
  const tmx = (tx1 + tx2) / 2;
  const tmy = (ty1 + ty2) / 2;
  const tLen = Math.hypot(tx2 - tx1, ty2 - ty1);

  return drawnList.some((d) => {
    const dmx = (d.x1 + d.x2) / 2;
    const dmy = (d.y1 + d.y2) / 2;
    const dLen = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
    if (Math.hypot(dmx - tmx, dmy - tmy) > tol) return false;
    if (Math.abs(dLen - tLen) > tol * 1.4) return false;
    const sameOrder =
      Math.hypot(d.x1 - tx1, d.y1 - ty1) <= tol && Math.hypot(d.x2 - tx2, d.y2 - ty2) <= tol;
    const revOrder =
      Math.hypot(d.x1 - tx2, d.y1 - ty2) <= tol && Math.hypot(d.x2 - tx1, d.y2 - ty1) <= tol;
    return sameOrder || revOrder;
  });
}

export async function runTurtleChallenge(workspace, suite, opts = {}) {
  const usedBlocks = workspace.getAllBlocks(false).length;
  const maxBlocks = suite.config.maxBlocks ?? Infinity;

  if (usedBlocks === 0) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [],
      summary: 'Kanvas masih kosong. Susun blok Draw / Loop lebih dulu!',
    };
  }

  const res = await runWorkspaceProgram(workspace, {
    initialStage: {
      sprite: 'turtle',
      background: 'plain',
      penDown: true,
      turtleTarget: suite.primary.targetSegments,
    },
    onPrint: () => {},
    onAsk: async () => null,
    onCanvasDraw: opts.onCanvasDraw,
    onStageMetrics: opts.onStageMetrics,
    speedMsRef: opts.speedMsRef,
    mutedRef: opts.mutedRef,
    signal: opts.signal,
    stepController: opts.stepController,
    onStepPause: opts.onStepPause,
    onHighlight: opts.onHighlight,
    captureTrace: false,
  });

  if (res.error) {
    return {
      passed: false,
      cancelled: res.error.includes('dihentikan'),
      usedBlocks,
      maxBlocks,
      variantResults: [],
      summary: res.error,
    };
  }

  const drawn = res.stage?.finalState?.lines || [];

  if (suite.config.isSandbox) {
    const ok = drawn.length >= 3;
    return {
      passed: ok,
      usedBlocks,
      maxBlocks,
      variantResults: [{ label: 'Karya Geometri', passed: ok }],
      summary: ok
        ? 'Karya geometrimu berhasil digambar! Kamu siap mencoba eksplorasi lebih luas di Blockly Studio.'
        : 'Gambar minimal 3 segmen garis di kanvas.',
    };
  }

  const targets = suite.primary.targetSegments || [];
  let matchedCount = 0;
  for (const t of targets) {
    if (segMidpointMatches(t, drawn)) matchedCount += 1;
  }

  const targetLen = targets.reduce((s, t) => s + Math.hypot(t.x2 - t.x1, t.y2 - t.y1), 0);
  const drawnLen = drawn.reduce((s, d) => s + Math.hypot(d.x2 - d.x1, d.y2 - d.y1), 0);
  const tooMuchExtra = drawnLen > targetLen * 1.4 + 25;

  const requiredColor = suite.config.requiredColor;
  const colorOk =
    !requiredColor ||
    drawn.some((l) => String(l.color).toLowerCase() === requiredColor.toLowerCase());

  if (matchedCount < targets.length) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [{ label: 'Bentuk Target', passed: false }],
      summary: `Baru ${matchedCount} dari ${targets.length} garis target yang cocok. Cocokkan garis bayangan biru tipis pada kanvas.`,
    };
  }

  if (tooMuchExtra) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [{ label: 'Bentuk Target', passed: false }],
      summary: 'Bentuk utama terbentuk, tetapi ada garis berlebih di luar pola target. Pastikan pena diangkat saat melompat.',
    };
  }

  if (!colorOk) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [{ label: 'Warna Pena', passed: false }],
      summary: `Pola sudah tepat, tetapi warna pena harus ${suite.config.requiredColorLabel}.`,
    };
  }

  if (usedBlocks > maxBlocks) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [{ label: 'Kuota Blok', passed: false }],
      summary: `Gambar tepat, tetapi memakai ${usedBlocks} blok (batas ${maxBlocks} blok). Pakai perulangan agar lebih ringkas!`,
    };
  }

  if (opts.mutedRef && !opts.mutedRef.current) {
    playSoundFx('win', false);
  }
  return {
    passed: true,
    usedBlocks,
    maxBlocks,
    variantResults: [{ label: 'Pola & Sudut', passed: true }],
    summary: `Presisi sempurna! Seluruh ${targets.length} garis pola selesai dengan ${usedBlocks} blok.`,
  };
}

// ============================================================
// 5. MOVIE FRAME EVALUATOR & ANIMATION RUNNER
// ============================================================
export function evaluateMovieFrame(workspace, t = 0) {
  if (!workspace) return { shapes: [], error: null };
  const code = compileGameWorkspace(workspace, false);
  const shapes = [];
  let activeColor = '#2196f3';

  const api = {
    time: () => t,
    colour: (c) => {
      activeColor = String(c || '#2196f3');
    },
    circle: (x, y, r) => {
      shapes.push({
        kind: 'circle',
        x: Number(x) || 0,
        y: Number(y) || 0,
        r: Math.max(1, Number(r) || 10),
        color: activeColor,
      });
    },
    rect: (x, y, w, h) => {
      shapes.push({
        kind: 'rect',
        x: Number(x) || 0,
        y: Number(y) || 0,
        w: Math.max(1, Number(w) || 10),
        h: Math.max(1, Number(h) || 10),
        color: activeColor,
      });
    },
    line: (x1, y1, x2, y2, width) => {
      shapes.push({
        kind: 'line',
        x1: Number(x1) || 0,
        y1: Number(y1) || 0,
        x2: Number(x2) || 0,
        y2: Number(y2) || 0,
        width: Math.max(1, Number(width) || 4),
        color: activeColor,
      });
    },
  };

  try {
    const fn = new Function('__movie', code);
    fn(api);
    return { shapes, error: null };
  } catch (err) {
    return { shapes: [], error: String(err?.message || err) };
  }
}

function classifyMovieColour(hex) {
  const s = String(hex || '').trim().toLowerCase();
  const m = /^#([0-9a-f]{6})$/.exec(s);
  if (!m) return s;
  const r = parseInt(m[1].slice(0, 2), 16);
  const g = parseInt(m[1].slice(2, 4), 16);
  const b = parseInt(m[1].slice(4, 6), 16);
  if (r > 180 && g < 100 && b < 100) return 'red';
  if (b > 170 && r < 110 && g < 160) return 'blue';
  if (g > 130 && r < 100 && b < 140) return 'green';
  if (r > 200 && g > 180 && b < 100) return 'yellow';
  if (r > 200 && g > 100 && b < 100) return 'orange';
  if (r > 120 && b > 120 && g < 110) return 'purple';
  if (r > 225 && g > 225 && b > 225) return 'white';
  if (r < 60 && g < 60 && b < 60) return 'black';
  return s;
}

function matchMovieShape(target, drawnList, checkColor) {
  const tol = 6.5;
  return drawnList.some((d) => {
    if (d.kind !== target.kind) return false;
    if (checkColor && classifyMovieColour(d.color) !== classifyMovieColour(target.color)) {
      return false;
    }
    if (target.kind === 'circle') {
      return (
        Math.hypot(d.x - target.x, d.y - target.y) <= tol &&
        Math.abs(d.r - target.r) <= tol
      );
    }
    if (target.kind === 'rect') {
      return (
        Math.hypot(d.x - target.x, d.y - target.y) <= tol &&
        Math.abs(d.w - target.w) <= tol &&
        Math.abs(d.h - target.h) <= tol
      );
    }
    if (target.kind === 'line') {
      const same =
        Math.hypot(d.x1 - target.x1, d.y1 - target.y1) <= tol &&
        Math.hypot(d.x2 - target.x2, d.y2 - target.y2) <= tol;
      const rev =
        Math.hypot(d.x1 - target.x2, d.y1 - target.y2) <= tol &&
        Math.hypot(d.x2 - target.x1, d.y2 - target.y1) <= tol;
      return same || rev;
    }
    return false;
  });
}

export async function runMovieChallenge(workspace, suite, opts = {}) {
  const usedBlocks = workspace.getAllBlocks(false).length;
  const maxBlocks = suite.config.maxBlocks ?? Infinity;

  if (usedBlocks === 0) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [],
      summary: 'Kanvas masih kosong. Susun blok bentuk (lingkaran / kotak / garis) terlebih dulu!',
    };
  }

  // Putar animasi dari t = 0 sampai t = 100
  const frameStep = 4;
  for (let t = 0; t <= 100; t += frameStep) {
    if (opts.signal?.aborted) {
      return { passed: false, cancelled: true, usedBlocks, maxBlocks, variantResults: [], summary: 'Dihentikan.' };
    }
    const frame = evaluateMovieFrame(workspace, t);
    if (frame.error) {
      return { passed: false, usedBlocks, maxBlocks, variantResults: [], summary: `Kesalahan: ${frame.error}` };
    }
    opts.onStageUpdate?.({
      mode: 'movie',
      t,
      shapes: frame.shapes,
      targetShapes: suite.primary.targetFn(t),
    });
    const waitMs = Math.max(12, Math.round((opts.speedMsRef?.current ?? 60) * 0.65));
    try {
      await sleepAbortable(waitMs, opts.signal);
    } catch {
      return { passed: false, cancelled: true, usedBlocks, maxBlocks, variantResults: [], summary: 'Dihentikan.' };
    }
  }

  if (suite.config.isSandbox) {
    const f0 = evaluateMovieFrame(workspace, 0).shapes;
    const f1 = evaluateMovieFrame(workspace, 100).shapes;
    const moved =
      f0.length >= 2 &&
      f1.length >= 2 &&
      JSON.stringify(f0) !== JSON.stringify(f1);
    return {
      passed: moved,
      usedBlocks,
      maxBlocks,
      variantResults: [{ label: 'Animasi Kreatif', passed: moved }],
      summary: moved
        ? 'Keren! Kreasimu memiliki animasi bergerak seiring perubahan nilai time.'
        : 'Gambar minimal 2 bentuk dan hubungkan setidaknya 1 properti ke blok waktu (time) agar bergerak.',
    };
  }

  const checkpoints = [0, 25, 50, 75, 100];
  const variantResults = [];
  for (const cp of checkpoints) {
    const drawn = evaluateMovieFrame(workspace, cp).shapes;
    const expected = suite.primary.targetFn(cp);
    const allMatched =
      drawn.length === expected.length &&
      expected.every((ex) => matchMovieShape(ex, drawn, Boolean(suite.config.checkColor)));
    variantResults.push({ label: `time=${cp}`, passed: allMatched });
  }

  const allFramesOk = variantResults.every((r) => r.passed);
  if (!allFramesOk) {
    const failedAt = variantResults.find((r) => !r.passed)?.label || 'time=0';
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults,
      summary: `Animasi belum tepat pada ${failedAt}. Geser pengatur waktu untuk mencocokkan posisi bayangan target.`,
    };
  }

  if (usedBlocks > maxBlocks) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults,
      summary: `Bentuk & gerak cocok, tetapi jumlah blok (${usedBlocks}) melebihi batas (${maxBlocks}).`,
    };
  }

  if (opts.mutedRef && !opts.mutedRef.current) playSoundFx('win', false);
  return {
    passed: true,
    usedBlocks,
    maxBlocks,
    variantResults,
    summary: 'Sempurna! Posisi dan rumus animasimu tepat pada seluruh titik waktu (0 → 100).',
  };
}

// ============================================================
// 6. MUSIC MULTI-TRACK EVALUATOR
// ============================================================
function compileMusicWorkspace(workspace) {
  const fb = javascriptGenerator.forBlock;
  const origDef = fb.procedures_defnoreturn;
  const origCall = fb.procedures_callnoreturn;

  fb.procedures_defnoreturn = (b, g) => {
    origDef(b, g);
    const key = `%${g.getProcedureName(b.getFieldValue('NAME'))}`;
    if (g.definitions_[key]) {
      g.definitions_[key] = g.definitions_[key].replace(
        /(^|\n)function\s+([^(]+)\(([^)]*)\)/,
        (_, lead, name, args) =>
          `${lead}async function ${name}(__tIdx = 0${args.trim() ? `, ${args}` : ''})`
      );
    }
    return null;
  };
  fb.procedures_callnoreturn = (b, g) => {
    const raw = String(origCall(b, g) || '').trim().replace(/;$/, '');
    const patched = raw.replace(
      /\(([^)]*)\)$/,
      (_, args) => `(typeof __tIdx !== 'undefined' ? __tIdx : 0${args.trim() ? `, ${args}` : ''})`
    );
    return `await ${patched};\n`;
  };

  let code = '';
  try {
    code = javascriptGenerator.workspaceToCode(workspace);
  } finally {
    fb.procedures_defnoreturn = origDef;
    fb.procedures_callnoreturn = origCall;
  }
  return code;
}

export function normalizeMusicTrack(track = []) {
  const out = [];
  for (const ev of track) {
    if (!ev) continue;
    const prev = out[out.length - 1];
    if (ev.rest && prev?.rest) {
      prev.dur = Number((prev.dur + Number(ev.dur || 0)).toFixed(4));
    } else {
      out.push({ ...ev, dur: Number(ev.dur || 0.25) });
    }
  }
  return out;
}

export async function runMusicChallenge(workspace, suite, opts = {}) {
  const usedBlocks = workspace.getAllBlocks(false).length;
  const maxBlocks = suite.config.maxBlocks ?? Infinity;

  if (usedBlocks === 0) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      variantResults: [],
      playedTracks: [],
      summary: 'Kanvas masih kosong. Tambahkan blok nada di dalam "saat ▶ diklik" (when ▶ clicked)!',
    };
  }

  const code = compileMusicWorkspace(workspace);
  const tracks = [];
  const instruments = [];
  const playedTracks = [];

  const api = {
    addTrack: (fn) => {
      const idx = tracks.length;
      tracks.push(fn);
      instruments[idx] = 'piano';
      playedTracks[idx] = [];
    },
    instrument: (idx, inst) => {
      instruments[idx] = String(inst || 'piano');
    },
    async play(idx, pitch, dur) {
      if (opts.signal?.aborted) throw new Error('USER_CANCELLED');
      const d = Math.max(0.05, Math.min(2, Number(dur) || 0.25));
      const inst = instruments[idx] || 'piano';
      playedTracks[idx].push({ pitch: String(pitch), dur: d, inst, rest: false });
      opts.onTracksProgress?.(playedTracks.map((t) => [...t]));
      if (!opts.mutedRef?.current) {
        await playInstrumentNote(pitch, d * 0.85, inst, false);
      }
      const speedMul = (opts.speedMsRef?.current ?? 60) / 60;
      await sleepAbortable(Math.max(40, Math.round(d * 720 * Math.max(0.4, speedMul))), opts.signal);
    },
    async rest(idx, dur) {
      if (opts.signal?.aborted) throw new Error('USER_CANCELLED');
      const d = Math.max(0.05, Math.min(3, Number(dur) || 0.25));
      playedTracks[idx].push({ rest: true, dur: d, inst: instruments[idx] || 'piano' });
      opts.onTracksProgress?.(playedTracks.map((t) => [...t]));
      const speedMul = (opts.speedMsRef?.current ?? 60) / 60;
      await sleepAbortable(Math.max(40, Math.round(d * 720 * Math.max(0.4, speedMul))), opts.signal);
    },
  };

  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const wrapped = `let __guard = 2000;\nlet __tIdx = 0;\n${code}`;
    const fn = new AsyncFunction('__music', wrapped);
    await fn(api);
    await Promise.all(tracks.map((trackFn, idx) => trackFn(idx)));
  } catch (err) {
    const m = String(err?.message || err);
    if (m.includes('USER_CANCELLED')) {
      return { passed: false, cancelled: true, usedBlocks, maxBlocks, variantResults: [], playedTracks, summary: 'Pemutaran dihentikan.' };
    }
    return { passed: false, usedBlocks, maxBlocks, variantResults: [], playedTracks, summary: `Kesalahan: ${m}` };
  }

  const fnCount = workspace.getTopBlocks(false).filter((b) => b.type === 'procedures_defnoreturn').length;
  const distinctInst = new Set(instruments.filter(Boolean)).size;
  const cfg = suite.config;

  if (cfg.isSandbox) {
    const totalNotes = playedTracks.reduce((s, tr) => s + tr.filter((n) => !n.rest).length, 0);
    const ok = totalNotes >= 6 && (distinctInst >= 2 || playedTracks.length >= 2);
    return {
      passed: ok,
      usedBlocks,
      maxBlocks,
      playedTracks,
      variantResults: [{ label: 'Komposisi Bebas', passed: ok }],
      summary: ok
        ? 'Komposisi indah! Kamu sudah siap bereksperimen bebas di Blockly Studio.'
        : 'Mainkan minimal 6 nada dengan minimal 2 instrumen atau 2 jalur lagu.',
    };
  }

  if (playedTracks.length < (cfg.minTracks || 1)) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      playedTracks,
      variantResults: [{ label: 'Jumlah Jalur', passed: false }],
      summary: `Butuh minimal ${cfg.minTracks} blok "saat ▶ diklik" (when ▶ clicked) berjalan paralel.`,
    };
  }

  if (fnCount < (cfg.minFunctions || 0)) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      playedTracks,
      variantResults: [{ label: 'Modular Fungsi', passed: false }],
      summary: `Gunakan minimal ${cfg.minFunctions} Fungsi (Procedure) untuk merangkum pola nada yang berulang!`,
    };
  }

  if (distinctInst < (cfg.minInstruments || 0)) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      playedTracks,
      variantResults: [{ label: 'Variasi Instrumen', passed: false }],
      summary: `Atur minimal ${cfg.minInstruments} instrumen berbeda antar jalur lagu.`,
    };
  }

  const variantResults = [];
  for (let i = 0; i < cfg.targetTracks.length; i++) {
    const exp = normalizeMusicTrack(cfg.targetTracks[i]);
    const got = normalizeMusicTrack(playedTracks[i] || []);
    const match =
      exp.length === got.length &&
      exp.every((en, j) => {
        const gn = got[j];
        if (Boolean(en.rest) !== Boolean(gn.rest)) return false;
        if (en.rest) return Math.abs(en.dur - gn.dur) < 0.02;
        return en.pitch === gn.pitch && Math.abs(en.dur - gn.dur) < 0.02;
      });
    variantResults.push({ label: `Jalur ${i + 1}`, passed: match });
  }

  if (!variantResults.every((r) => r.passed)) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      playedTracks,
      variantResults,
      summary: 'Urutan nada atau durasinya belum cocok dengan target di papan musik.',
    };
  }

  if (usedBlocks > maxBlocks) {
    return {
      passed: false,
      usedBlocks,
      maxBlocks,
      playedTracks,
      variantResults,
      summary: `Lagu terdengar pas, tetapi memakai ${usedBlocks} blok (batas ${maxBlocks} blok). Manfaatkan Fungsi!`,
    };
  }

  const fnNote = cfg.minFunctions > 0 ? ` (${fnCount} fungsi)` : '';
  return {
    passed: true,
    usedBlocks,
    maxBlocks,
    playedTracks,
    variantResults,
    summary: `Harmoni sempurna! Seluruh jalur lagu${fnNote} cocok dengan target.`,
  };
}
