import { Order as JsOrder } from 'blockly/javascript';
import { Blockly, hasDrawPenBlocks, hasVisualStageBlocks, javascriptGenerator } from './blocklyConfig';
import { playMusicalNote, playSoundFx } from './soundEngine';
import {
  createInitialStageState,
  STAGE_HEIGHT,
  STAGE_TARGETS,
  STAGE_WIDTH,
} from './stageEngine';

const RAINBOW_HEX = ['#ef4444', '#f59e0b', '#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];
const MAX_TRACE_ROWS = 100;

function translateError(err) {
  const msg = String(err?.message || err || '');
  if (msg.includes('INFINITE_LOOP')) {
    return 'Perulangan terlalu panjang (lebih dari 5.000 langkah). Periksa syarat berhenti pada blok loop kamu.';
  }
  if (msg.includes('is not defined')) {
    return 'Ada variabel atau fungsi yang belum dibuat atau namanya tidak cocok.';
  }
  if (msg.includes('USER_CANCELLED')) {
    return 'Program dihentikan oleh pengguna.';
  }
  return `Terjadi kesalahan saat menjalankan program: ${msg}`;
}

function abortableSleep(ms, signal) {
  if (signal?.aborted) return Promise.reject(new Error('USER_CANCELLED'));
  if (ms <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error('USER_CANCELLED'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener?.('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener?.('abort', onAbort, { once: true });
  });
}

function clampByte(n) {
  return Math.max(0, Math.min(255, Math.round(Number(n) || 0)));
}

function cloneVal(v) {
  return Array.isArray(v) ? [...v] : v;
}

function valuesEqual(a, b) {
  if (a === b) return true;
  if (Number.isNaN(a) && Number.isNaN(b)) return true;
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, idx) => valuesEqual(item, b[idx]));
  }
  return false;
}

function formatTraceVal(v) {
  if (v === undefined) return '—';
  if (Array.isArray(v)) return `[${v.join(', ')}]`;
  return String(v);
}

function describeBlock(workspace, blockId) {
  if (blockId === '__END__') return 'Selesai';
  const b = workspace?.getBlockById?.(blockId);
  if (!b) return 'Blok';
  try {
    const txt = String(b.toString(46) || b.type)
      .replace(/\s+/g, ' ')
      .trim();
    return txt || b.type;
  } catch {
    return b.type;
  }
}

export function createStepController(startPaused = false) {
  let paused = Boolean(startPaused);
  let waiter = null;

  return {
    get paused() {
      return paused;
    },
    step() {
      paused = true;
      const w = waiter;
      waiter = null;
      w?.('step');
    },
    continueRun() {
      paused = false;
      const w = waiter;
      waiter = null;
      w?.('continue');
    },
    waitNext(signal) {
      if (!paused) return Promise.resolve('continue');
      if (signal?.aborted) return Promise.reject(new Error('USER_CANCELLED'));
      return new Promise((resolve, reject) => {
        const onAbort = () => {
          waiter = null;
          reject(new Error('USER_CANCELLED'));
        };
        waiter = (action) => {
          signal?.removeEventListener?.('abort', onAbort);
          if (action === 'continue') paused = false;
          resolve(action);
        };
        signal?.addEventListener?.('abort', onAbort, { once: true });
      });
    },
  };
}

function createStageRunnerApi({
  initialStage,
  onCanvasDraw,
  onStageMetrics,
  speedMsRef,
  mutedRef,
  signal,
}) {
  let state = createInitialStageState(initialStage);
  const stats = {
    hitTarget: false,
    bounced: false,
    notesPlayed: [],
    soundsPlayed: [],
  };
  const halfW = STAGE_WIDTH / 2 - 14;
  const halfH = STAGE_HEIGHT / 2 - 14;
  const snapshot = () => ({ ...state, lines: [...state.lines], prints: [...state.prints] });
  const paintOnly = () => onCanvasDraw?.(snapshot());
  const commitStep = () => {
    const snap = snapshot();
    onCanvasDraw?.(snap);
    onStageMetrics?.(snap);
  };
  const checkCancelled = () => {
    if (signal?.aborted) throw new Error('USER_CANCELLED');
  };

  async function animateStep(nextX, nextY) {
    const startX = state.x;
    const startY = state.y;
    const totalMs = speedMsRef?.current ?? 60;
    const steps = totalMs >= 50 ? Math.max(3, Math.min(8, Math.round(totalMs / 22))) : 1;

    for (let s = 1; s <= steps; s++) {
      checkCancelled();
      const t = s / steps;
      const nx = startX + (nextX - startX) * t;
      const ny = startY + (nextY - startY) * t;
      if (state.penDown) {
        const px = s === 1 ? startX : startX + (nextX - startX) * ((s - 1) / steps);
        const py = s === 1 ? startY : startY + (nextY - startY) * ((s - 1) / steps);
        state.lines.push({
          x1: px,
          y1: py,
          x2: nx,
          y2: ny,
          color: state.penColour,
          width: state.penWidth,
        });
      }
      state.x = nx;
      state.y = ny;
      if (s === steps) {
        commitStep();
      } else {
        paintOnly();
      }
      if (totalMs > 0) await abortableSleep(Math.max(4, Math.round(totalMs / steps)), signal);
    }
  }

  return {
    emitInitial: commitStep,
    getStageSummary: () => ({ finalState: snapshot(), ...stats }),
    async moveForward(dist) {
      checkCancelled();
      const d = Number(dist) || 0;
      const rad = (state.heading * Math.PI) / 180;
      const nx = state.x + Math.sin(rad) * d;
      const ny = state.y + Math.cos(rad) * d;
      await animateStep(nx, ny);
    },
    async moveBackward(dist) {
      await this.moveForward(-(Number(dist) || 0));
    },
    async turnRight(deg) {
      checkCancelled();
      state.heading += Number(deg) || 0;
      commitStep();
      const waitMs = Math.round((speedMsRef?.current ?? 60) * 0.6);
      if (waitMs > 0) await abortableSleep(Math.max(8, waitMs), signal);
    },
    async turnLeft(deg) {
      await this.turnRight(-(Number(deg) || 0));
    },
    async penDown() {
      checkCancelled();
      state.penDown = true;
      commitStep();
    },
    async penUp() {
      checkCancelled();
      state.penDown = false;
      commitStep();
    },
    async penColour(val) {
      checkCancelled();
      if (val === 'RANDOM') {
        state.penColour = RAINBOW_HEX[Math.floor(Math.random() * RAINBOW_HEX.length)];
      } else {
        state.penColour = String(val || '#2196f3');
      }
      commitStep();
    },
    async penRGB(r, g, b) {
      checkCancelled();
      state.penColour = `rgb(${clampByte(r)}, ${clampByte(g)}, ${clampByte(b)})`;
      commitStep();
    },
    async penWidth(w) {
      checkCancelled();
      state.penWidth = Math.max(1, Math.min(20, Number(w) || 2));
      commitStep();
    },
    async drawPrint(text, fontSize = 18) {
      checkCancelled();
      state.prints.push({
        x: state.x,
        y: state.y,
        heading: state.heading,
        text: text === undefined ? '' : String(text),
        color: state.penColour,
        fontSize: Number(fontSize) || 18,
      });
      commitStep();
      const waitMs = Math.round((speedMsRef?.current ?? 60) * 0.7);
      if (waitMs > 0) await abortableSleep(Math.max(15, waitMs), signal);
    },
    async clearCanvas() {
      checkCancelled();
      state.lines = [];
      state.prints = [];
      state.speech = '';
      commitStep();
    },
    async setSprite(kind) {
      checkCancelled();
      state.sprite = String(kind || 'robot');
      commitStep();
    },
    async setBackground(bg) {
      checkCancelled();
      state.background = String(bg || 'grid');
      commitStep();
    },
    async goTo(x, y) {
      checkCancelled();
      const nx = Number(x) || 0;
      const ny = Number(y) || 0;
      if (state.penDown) {
        state.lines.push({
          x1: state.x,
          y1: state.y,
          x2: nx,
          y2: ny,
          color: state.penColour,
          width: state.penWidth,
        });
      }
      state.x = nx;
      state.y = ny;
      commitStep();
      const waitMs = Math.round((speedMsRef?.current ?? 60) * 0.65);
      if (waitMs > 0) await abortableSleep(Math.max(10, waitMs), signal);
    },
    async changeX(dx) {
      checkCancelled();
      await animateStep(state.x + (Number(dx) || 0), state.y);
    },
    async changeY(dy) {
      checkCancelled();
      await animateStep(state.x, state.y + (Number(dy) || 0));
    },
    async setHeading(deg) {
      checkCancelled();
      state.heading = Number(deg) || 0;
      commitStep();
    },
    async say(text) {
      checkCancelled();
      state.speech = text === undefined ? '' : String(text);
      commitStep();
      const waitMs = speedMsRef?.current ?? 60;
      if (waitMs > 0) await abortableSleep(Math.max(30, Math.min(450, waitMs * 2)), signal);
    },
    async bounceIfEdge() {
      checkCancelled();
      let bounced = false;
      if (state.x > halfW) {
        state.x = halfW;
        state.heading = -state.heading;
        bounced = true;
      } else if (state.x < -halfW) {
        state.x = -halfW;
        state.heading = -state.heading;
        bounced = true;
      }
      if (state.y > halfH) {
        state.y = halfH;
        state.heading = 180 - state.heading;
        bounced = true;
      } else if (state.y < -halfH) {
        state.y = -halfH;
        state.heading = 180 - state.heading;
        bounced = true;
      }
      if (bounced) {
        stats.bounced = true;
        commitStep();
      }
    },
    getX() {
      return Math.round(state.x);
    },
    getY() {
      return Math.round(state.y);
    },
    getHeading() {
      return Math.round(((state.heading % 360) + 360) % 360);
    },
    isTouchingEdge() {
      return Math.abs(state.x) >= halfW || Math.abs(state.y) >= halfH;
    },
    isAtTarget() {
      const hit = STAGE_TARGETS.some((t) => Math.hypot(state.x - t.x, state.y - t.y) <= 24);
      if (hit) stats.hitTarget = true;
      return hit;
    },
    async setSpriteSize(pct) {
      checkCancelled();
      state.size = Math.max(30, Math.min(250, Number(pct) || 100));
      commitStep();
    },
    async wait(sec) {
      checkCancelled();
      const total = Math.max(0, Math.min(5000, (Number(sec) || 0) * 1000));
      if ((speedMsRef?.current ?? 60) > 0) await abortableSleep(total, signal);
    },
    async showSprite() {
      checkCancelled();
      state.visible = true;
      commitStep();
    },
    async hideSprite() {
      checkCancelled();
      state.visible = false;
      commitStep();
    },
    async playNote(note, sec) {
      checkCancelled();
      const dur = Math.max(0.05, Math.min(2, Number(sec) || 0.25));
      stats.notesPlayed.push(String(note || 'C4'));
      if ((speedMsRef?.current ?? 60) > 0) {
        await playMusicalNote(note, dur, Boolean(mutedRef?.current));
        checkCancelled();
        await abortableSleep(Math.round(dur * 1000), signal);
      }
    },
    async playSound(kind) {
      checkCancelled();
      stats.soundsPlayed.push(String(kind || 'pop'));
      if ((speedMsRef?.current ?? 60) > 0) {
        await playSoundFx(kind, Boolean(mutedRef?.current));
        checkCancelled();
        await abortableSleep(90, signal);
      }
    },
    async rest(sec) {
      checkCancelled();
      const dur = Math.max(0.02, Math.min(3, Number(sec) || 0.25));
      if ((speedMsRef?.current ?? 60) > 0) {
        await abortableSleep(Math.round(dur * 1000), signal);
      }
    },
  };
}

/**
 * Menjalankan kode workspace secara aman (async), menangkap output print/write,
 * mendukung panggung Draw/Sprite/Sound beranimasi, eksekusi Langkah demi Langkah,
 * Tabel Jejak variabel otomatis, pembatalan instan, sorotan blok aktif, dan modal input.
 */
export async function runWorkspaceProgram(
  workspace,
  {
    onPrint,
    onAsk,
    onCanvasDraw,
    onStageMetrics,
    speedMsRef,
    mutedRef,
    signal,
    onHighlight,
    stepController = null,
    onStepPause = null,
    onTraceUpdate = null,
    captureTrace = true,
    initialStage = undefined,
  }
) {
  if (!workspace) {
    return { vars: [], trace: [], traceVars: [], traceTruncated: false, stage: null, error: null };
  }

  const stageMode = hasVisualStageBlocks(workspace);
  const usesPen = hasDrawPenBlocks(workspace);
  const stageApi = createStageRunnerApi({
    initialStage: {
      ...initialStage,
      penDown: initialStage?.penDown !== undefined ? initialStage.penDown : usesPen,
    },
    onCanvasDraw,
    onStageMetrics,
    speedMsRef,
    mutedRef,
    signal,
  });
  if (stageMode) stageApi.emitInitial();

  const usePrefix = Boolean(captureTrace || stageMode || stepController);
  const fb = javascriptGenerator.forBlock;
  const orig = {
    defRet: fb.procedures_defreturn,
    defNoRet: fb.procedures_defnoreturn,
    callRet: fb.procedures_callreturn,
  };
  const origFinish = javascriptGenerator.finish;
  const makeDefAsync = (fn) => (b, g) => {
    fn(b, g);
    const key = `%${g.getProcedureName(b.getFieldValue('NAME'))}`;
    if (g.definitions_[key]) {
      g.definitions_[key] = g.definitions_[key].replace(/(^|\n)function\s+/, '$1async function ');
    }
    return null;
  };

  let code = '';
  let varSnapshotEntries = '';
  let usedVarNames = [];
  javascriptGenerator.STATEMENT_PREFIX = usePrefix ? 'await __hl(%1, __snap);\n' : null;
  fb.procedures_defreturn = makeDefAsync(orig.defRet);
  fb.procedures_defnoreturn = makeDefAsync(orig.defNoRet);
  fb.procedures_callreturn = (b, g) => {
    const [expr] = orig.callRet(b, g);
    return [`(await ${expr})`, JsOrder.AWAIT];
  };
  javascriptGenerator.finish = function (rawCode) {
    const usedModels = Blockly.Variables.allUsedVarModels(workspace);
    usedVarNames = usedModels.map((v) => v.name);
    varSnapshotEntries = usedModels
      .map((v) => {
        const jsName = this.getVariableName(v.getId());
        return `${JSON.stringify(v.name)}: (typeof ${jsName} !== 'undefined' ? ${jsName} : undefined)`;
      })
      .join(', ');
    return origFinish.call(this, rawCode);
  };
  try {
    code = javascriptGenerator.workspaceToCode(workspace);
  } finally {
    javascriptGenerator.STATEMENT_PREFIX = null;
    javascriptGenerator.finish = origFinish;
    fb.procedures_defreturn = orig.defRet;
    fb.procedures_defnoreturn = orig.defNoRet;
    fb.procedures_callreturn = orig.callRet;
  }

  const wrappedSource = `
    let __guard = 5000;
    const __snap = () => ({ ${varSnapshotEntries} });
    ${code}
    ${usePrefix ? 'await __hl("__END__", __snap);' : ''}
    return __snap();
  `;

  const traceRows = [];
  let traceTruncated = false;
  let prevBlockId = null;
  let prevSnap = {};
  let printCounter = 0;
  let prevPrintCounter = 0;
  let lastPrintText = '';
  let stepCounter = 0;

  const recordTraceChange = (blockId, nextRawSnap) => {
    if (!captureTrace) return;
    const currSnap = {};
    for (const name of usedVarNames) currSnap[name] = cloneVal(nextRawSnap?.[name]);

    const changed = usedVarNames.filter((name) => !valuesEqual(currSnap[name], prevSnap[name]));
    const didPrint = printCounter > prevPrintCounter;
    if (changed.length > 0 || didPrint) {
      if (traceRows.length < MAX_TRACE_ROWS) {
        const values = {};
        for (const name of usedVarNames) values[name] = formatTraceVal(currSnap[name]);
        traceRows.push({
          step: traceRows.length + 1,
          blockId,
          label: describeBlock(workspace, blockId),
          values,
          changed,
          printed: didPrint ? lastPrintText : '',
        });
        onTraceUpdate?.([...traceRows], usedVarNames, traceTruncated);
      } else if (!traceTruncated) {
        traceTruncated = true;
        onTraceUpdate?.([...traceRows], usedVarNames, true);
      }
    }
    prevSnap = currSnap;
    prevPrintCounter = printCounter;
  };

  try {
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    const fn = new AsyncFunction('__show', '__ask', '__stage', '__hl', wrappedSource);
    const rawVars = await fn(
      (value, newline) => {
        const strVal = value === undefined ? 'kosong' : String(value);
        printCounter += 1;
        lastPrintText = strVal;
        onPrint(strVal, newline);
      },
      async (promptText, isNumber) => {
        const res = await onAsk(String(promptText || 'Masukkan nilai:'), isNumber);
        if (res === null) throw new Error('USER_CANCELLED');
        return isNumber ? Number(res) : String(res);
      },
      stageApi,
      async (blockId, snapFn) => {
        if (signal?.aborted) throw new Error('USER_CANCELLED');
        const snapNow = snapFn ? snapFn() : {};

        if (prevBlockId) {
          recordTraceChange(prevBlockId, snapNow);
        }
        if (blockId === '__END__') return;

        prevBlockId = blockId;
        if (stageMode || stepController?.paused) {
          onHighlight?.(blockId);
        }
        if (stepController?.paused) {
          stepCounter += 1;
          onStepPause?.({
            stepIndex: stepCounter,
            blockId,
            label: describeBlock(workspace, blockId),
            vars: Object.entries(snapNow)
              .filter(([, v]) => v !== undefined)
              .map(([name, value]) => ({ name, value: formatTraceVal(value) })),
          });
          await stepController.waitNext(signal);
        }
      }
    );

    const vars = Object.entries(rawVars || {})
      .filter(([, v]) => v !== undefined)
      .map(([name, value]) => ({
        name,
        value: formatTraceVal(value),
      }));

    return {
      vars,
      trace: traceRows,
      traceVars: usedVarNames,
      traceTruncated,
      stage: stageApi.getStageSummary(),
      error: null,
    };
  } catch (err) {
    return {
      vars: [],
      trace: traceRows,
      traceVars: usedVarNames,
      traceTruncated,
      stage: stageApi.getStageSummary(),
      error: translateError(err),
    };
  } finally {
    onHighlight?.(null);
  }
}

export { Blockly };
