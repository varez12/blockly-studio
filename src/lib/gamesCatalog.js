import { PUZZLE_ANIMALS } from './gameBlocks.js';

export const GAMES_UNITS = [
  {
    id: 'puzzle',
    number: 1,
    title: 'Puzzle',
    subtitle: 'Klasifikasi hewan, jumlah kaki & ciri (Blockly Games)',
    levels: 1,
    ready: true,
    accent: '#059669',
  },
  {
    id: 'maze',
    number: 2,
    title: 'Maze',
    subtitle: 'Urutan, loop & kondisi jalur labirin',
    levels: 10,
    ready: true,
    accent: '#6d28d9',
  },
  {
    id: 'bird',
    number: 3,
    title: 'Bird',
    subtitle: 'Sudut terbang, koordinat & logika if/else',
    levels: 10,
    ready: true,
    accent: '#d97706',
  },
  {
    id: 'turtle',
    number: 4,
    title: 'Turtle',
    subtitle: 'Geometri sudut & perulangan bersarang',
    levels: 10,
    ready: true,
    accent: '#0284c7',
  },
  {
    id: 'movie',
    number: 5,
    title: 'Movie',
    subtitle: 'Animasi koordinat berbasis time',
    levels: 10,
    ready: true,
    accent: '#7c3aed',
  },
  {
    id: 'music',
    number: 6,
    title: 'Music',
    subtitle: 'Modularitas fungsi & multi-track nada',
    levels: 10,
    ready: true,
    accent: '#db2777',
  },
];

/** PRNG deterministik (Mulberry32) agar tiap variasi acak konsisten & dapat diuji ulang. */
export function createSeededRng(seed) {
  let a = (Number(seed) || 1) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = (rng, list) => list[Math.floor(rng() * list.length)];
const shuffle = (rng, arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

// ============================================================
// UNIT 1: PUZZLE HEWAN (4 hewan acak dari 8)
// ============================================================
export function generatePuzzleSuite(seed = 1) {
  const rng = createSeededRng(seed * 7919 + 13);
  const chosen = shuffle(rng, PUZZLE_ANIMALS).slice(0, 4);

  const picOrder = shuffle(rng, chosen);
  const traitItems = shuffle(
    rng,
    chosen.flatMap((item) => item.traits.map((t) => ({ itemId: item.id, traitId: t.id })))
  );

  const blocks = [];
  chosen.forEach((item, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    blocks.push({
      type: 'puzzle_organism',
      x: 20 + col * 228,
      y: 16 + row * 196,
      extraState: { orgId: item.id },
      fields: { LEGS: '?' },
    });
  });

  picOrder.forEach((item, idx) => {
    blocks.push({
      type: 'puzzle_picture',
      x: 484 + (idx % 2) * 96,
      y: 16 + Math.floor(idx / 2) * 82,
      extraState: { orgId: item.id },
    });
  });

  traitItems.forEach((tr, idx) => {
    blocks.push({
      type: 'puzzle_trait',
      x: 484 + (idx % 2) * 164,
      y: 190 + Math.floor(idx / 2) * 48,
      extraState: { traitId: tr.traitId },
    });
  });

  return {
    config: {
      unitId: 'puzzle',
      level: 1,
      title: 'Klasifikasi Hewan & Ciri',
      goal: 'Pasangkan gambar, jumlah kaki, dan 2 ciri yang tepat pada ke-4 kartu hewan acak ini.',
      hint: 'Bedakan jumlah kaki (Siput & Ikan = 0, Bebek & Burung = 2, Kucing & Kura-kura = 4, Lebah = 6, Laba-laba = 8) lalu cocokan 2 cirinya.',
      maxBlocks: Infinity,
      requiresMultiCheck: false,
    },
    primary: {
      items: chosen,
      initialState: { blocks: { languageVersion: 0, blocks } },
    },
    checks: [],
  };
}

// ============================================================
// UNIT 2: MAZE GENERATOR (10 Level + Multi-Varian Anti-Contek)
// ============================================================
const DIRS = [
  { dr: -1, dc: 0 }, // 0: North
  { dr: 0, dc: 1 },  // 1: East
  { dr: 1, dc: 0 },  // 2: South
  { dr: 0, dc: -1 }, // 3: West
];

function carveMazeFromSegments(rows, cols, start, steps) {
  const grid = Array.from({ length: rows }, () => Array(cols).fill(0));
  let r = start.r;
  let c = start.c;
  let dir = start.dir;
  grid[r][c] = 2;

  for (const act of steps) {
    if (act === 'L') {
      dir = (dir + 3) % 4;
    } else if (act === 'R') {
      dir = (dir + 1) % 4;
    } else if (typeof act === 'number') {
      for (let i = 0; i < act; i++) {
        r += DIRS[dir].dr;
        c += DIRS[dir].dc;
        if (r < 0 || r >= rows || c < 0 || c >= cols) {
          throw new Error(`Maze path OOB at (${r},${c})`);
        }
        grid[r][c] = 1;
      }
    } else if (act && typeof act === 'object' && act.decoyDir) {
      // Ukir cabang pengecoh tepat 1 atau 2 petak tanpa menabrak jalur utama
      const dDir = act.decoyDir === 'L' ? (dir + 3) % 4 : act.decoyDir === 'R' ? (dir + 1) % 4 : dir;
      const len = act.len || 1;
      let dr = r;
      let dc = c;
      for (let k = 0; k < len; k++) {
        dr += DIRS[dDir].dr;
        dc += DIRS[dDir].dc;
        if (dr >= 0 && dr < rows && dc >= 0 && dc < cols && grid[dr][dc] === 0) {
          grid[dr][dc] = 1;
        }
      }
    }
  }
  grid[r][c] = 3;
  return {
    rows,
    cols,
    grid,
    start: { ...start },
    goal: { r, c },
  };
}

function buildMazeVariant(level, variantIdx, seed) {
  const rng = createSeededRng(seed * 4999 + level * 97 + variantIdx * 31);
  const mirrorFlip = (variantIdx === 1 ? seed % 2 === 1 : (seed + variantIdx) % 2 === 1);

  switch (level) {
    case 1: {
      const len = seed % 2 === 0 ? 2 : 3;
      const horiz = seed % 4 < 2;
      if (horiz) {
        return carveMazeFromSegments(7, 7, { r: 3, c: 1, dir: 1 }, [len]);
      }
      return carveMazeFromSegments(7, 7, { r: 5, c: 3, dir: 0 }, [len]);
    }

    case 2: {
      const turn1 = mirrorFlip ? 'R' : 'L';
      const turn2 = mirrorFlip ? 'L' : 'R';
      if (mirrorFlip) {
        return carveMazeFromSegments(7, 7, { r: 4, c: 1, dir: 1 }, [1, turn1, 1, turn2, 1]);
      }
      return carveMazeFromSegments(7, 7, { r: 2, c: 1, dir: 1 }, [1, turn1, 1, turn2, 1]);
    }

    case 3: {
      const lengths = [5, 6, 4];
      const len = lengths[(seed + variantIdx) % lengths.length];
      if ((seed + variantIdx) % 2 === 0) {
        return carveMazeFromSegments(9, 9, { r: 4, c: 1, dir: 1 }, [len]);
      }
      return carveMazeFromSegments(9, 9, { r: 7, c: 4, dir: 0 }, [len]);
    }

    case 4: {
      const turnA = seed % 2 === 0 ? 'L' : 'R';
      const turnB = turnA === 'L' ? 'R' : 'L';
      const stairs = variantIdx === 1 ? 4 : 3;
      const steps = [];
      for (let i = 0; i < stairs; i++) {
        steps.push(1, turnA, 1, turnB);
      }
      if (turnA === 'L') {
        return carveMazeFromSegments(8, 8, { r: 6, c: 1, dir: 1 }, steps);
      }
      return carveMazeFromSegments(8, 8, { r: 1, c: 1, dir: 1 }, steps);
    }

    case 5: {
      const turnDir = seed % 2 === 0 ? 'L' : 'R';
      const tailLengths = [4, 5, 6];
      const tail = tailLengths[(seed + variantIdx) % tailLengths.length];
      const steps = [2, turnDir, tail];
      if (turnDir === 'L') {
        return carveMazeFromSegments(9, 9, { r: 7, c: 2, dir: 1 }, steps);
      }
      return carveMazeFromSegments(9, 9, { r: 1, c: 2, dir: 1 }, steps);
    }

    case 6: {
      const turnDir = seed % 2 === 0 ? 'L' : 'R';
      const segSets = [
        [3, turnDir, 4, turnDir, 4],
        [4, turnDir, 3, turnDir, 5],
        [2, turnDir, 5, turnDir, 3],
      ];
      const steps = segSets[(seed + variantIdx) % segSets.length];
      if (turnDir === 'L') {
        return carveMazeFromSegments(9, 9, { r: 7, c: 2, dir: 1 }, steps);
      }
      return carveMazeFromSegments(9, 9, { r: 1, c: 2, dir: 1 }, steps);
    }

    case 7: {
      // Belok konsisten + cabang pengecoh di sisi berlawanan
      const turnDir = seed % 2 === 0 ? 'L' : 'R';
      const oppDir = turnDir === 'L' ? 'R' : 'L';
      const segSets = [
        [2, { decoyDir: oppDir, len: 1 }, 2, turnDir, 2, { decoyDir: oppDir, len: 1 }, 2, turnDir, 4],
        [3, { decoyDir: oppDir, len: 1 }, 2, turnDir, 1, { decoyDir: oppDir, len: 1 }, 3, turnDir, 3],
        [1, { decoyDir: oppDir, len: 1 }, 4, turnDir, 3, { decoyDir: oppDir, len: 1 }, 1, turnDir, 4],
      ];
      const steps = segSets[(seed + variantIdx) % segSets.length];
      if (turnDir === 'L') {
        return carveMazeFromSegments(9, 9, { r: 6, c: 1, dir: 1 }, steps);
      }
      return carveMazeFromSegments(9, 9, { r: 2, c: 1, dir: 1 }, steps);
    }

    case 8: {
      const patternA = (seed + variantIdx) % 2 === 0;
      const d1 = patternA ? 'L' : 'R';
      const d2 = patternA ? 'R' : 'L';
      const a = 2 + (variantIdx % 2);
      const b = 1 + ((seed + variantIdx) % 2);
      const c = 2 + ((variantIdx + 1) % 2);
      const steps = [a, d1, b, d2, c, d1, 1];
      return carveMazeFromSegments(9, 9, { r: 4, c: 1, dir: 1 }, steps);
    }

    case 9: {
      // Pengecoh di samping saat jalan masih lurus -> memaksa `if path ahead: move else: turn`
      const turnDir = seed % 2 === 0 ? 'L' : 'R';
      const sets = [
        [2, { decoyDir: turnDir, len: 1 }, 3, turnDir, 2, { decoyDir: turnDir, len: 1 }, 2, turnDir, 4],
        [3, { decoyDir: turnDir, len: 1 }, 2, turnDir, 2, { decoyDir: turnDir, len: 1 }, 2, turnDir, 3],
        [2, { decoyDir: turnDir, len: 1 }, 2, turnDir, 3, { decoyDir: turnDir, len: 1 }, 2, turnDir, 3],
      ];
      const steps = sets[(seed + variantIdx) % sets.length];
      if (turnDir === 'L') {
        return carveMazeFromSegments(9, 9, { r: 7, c: 1, dir: 1 }, steps);
      }
      return carveMazeFromSegments(9, 9, { r: 1, c: 1, dir: 1 }, steps);
    }

    case 10: {
      // 3 Labirin berliku yang terhubung tunggal (solvable oleh kaidah tangan kiri maupun tangan kanan)
      const templates = [
        {
          rows: 9,
          cols: 9,
          start: { r: 7, c: 1, dir: 0 },
          goal: { r: 1, c: 7 },
          grid: [
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 1, 1, 1, 0, 1, 1, 3, 0],
            [0, 1, 0, 1, 0, 1, 0, 0, 0],
            [0, 1, 0, 1, 1, 1, 1, 1, 0],
            [0, 1, 0, 0, 0, 0, 0, 1, 0],
            [0, 1, 1, 1, 0, 1, 0, 1, 0],
            [0, 0, 0, 1, 0, 1, 0, 1, 0],
            [0, 2, 1, 1, 1, 1, 1, 1, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
          ],
        },
        {
          rows: 9,
          cols: 9,
          start: { r: 7, c: 1, dir: 1 },
          goal: { r: 1, c: 7 },
          grid: [
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 1, 1, 1, 1, 0, 1, 3, 0],
            [0, 1, 0, 0, 1, 0, 1, 0, 0],
            [0, 1, 0, 1, 1, 1, 1, 1, 0],
            [0, 0, 0, 1, 0, 0, 0, 1, 0],
            [0, 1, 1, 1, 0, 1, 1, 1, 0],
            [0, 1, 0, 0, 0, 1, 0, 0, 0],
            [0, 2, 1, 1, 1, 1, 1, 1, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
          ],
        },
        {
          rows: 9,
          cols: 9,
          start: { r: 1, c: 1, dir: 2 },
          goal: { r: 7, c: 7 },
          grid: [
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
            [0, 2, 1, 1, 0, 1, 1, 1, 0],
            [0, 1, 0, 1, 0, 1, 0, 1, 0],
            [0, 1, 0, 1, 1, 1, 0, 1, 0],
            [0, 1, 0, 0, 0, 0, 0, 1, 0],
            [0, 1, 1, 1, 1, 0, 1, 1, 0],
            [0, 0, 0, 0, 1, 0, 1, 0, 0],
            [0, 1, 1, 1, 1, 1, 1, 3, 0],
            [0, 0, 0, 0, 0, 0, 0, 0, 0],
          ],
        },
      ];
      const t = templates[(seed + variantIdx) % templates.length];
      return {
        rows: t.rows,
        cols: t.cols,
        grid: t.grid.map((row) => [...row]),
        start: { ...t.start },
        goal: { ...t.goal },
      };
    }

    default:
      return carveMazeFromSegments(7, 7, { r: 3, c: 1, dir: 1 }, [2]);
  }
}

const MAZE_SPECS = [
  {
    level: 1,
    title: 'Urutan Langkah Pertama',
    goal: 'Susun blok gerak maju untuk mengarahkan robot mencapai titik tujuan.',
    hint: 'Hitung jumlah petak di depan robot lalu gabungkan blok gerak maju.',
    maxBlocks: 4,
    allowedBlocks: ['maze_moveForward'],
    requiresMultiCheck: false,
  },
  {
    level: 2,
    title: 'Belok Kiri & Kanan',
    goal: 'Pandu robot melewati jalur berbelok menuju titik tujuan.',
    hint: 'Perhatikan arah hadap robot sebelum menentukan belok kiri atau kanan.',
    maxBlocks: 6,
    allowedBlocks: ['maze_moveForward', 'maze_turn'],
    requiresMultiCheck: false,
  },
  {
    level: 3,
    title: 'Perulangan Efisien (Kuota Ketat)',
    goal: 'Capai ujung lorong hanya dengan maksimal 2 blok!',
    hint: 'Masukkan blok gerak maju ke dalam blok "ulangi sampai tujuan".',
    maxBlocks: 2,
    allowedBlocks: ['maze_forever', 'maze_moveForward'],
    requiresMultiCheck: true,
  },
  {
    level: 4,
    title: 'Pola Tangga Berulang',
    goal: 'Taklukkan jalur tangga berulang dengan batas 5 blok agar lulus di semua variasi.',
    hint: 'Temukan 4 langkah berulang (maju, belok, maju, belok balik) di dalam blok ulangi.',
    maxBlocks: 5,
    allowedBlocks: ['maze_forever', 'maze_moveForward', 'maze_turn'],
    requiresMultiCheck: true,
  },
  {
    level: 5,
    title: 'Awalan + Perulangan',
    goal: 'Belok menuju lorong utama lalu terus maju sampai tujuan (maks 5 blok).',
    hint: 'Letakkan gerak awal + belok di atas blok ulangi sampai tujuan.',
    maxBlocks: 5,
    allowedBlocks: ['maze_forever', 'maze_moveForward', 'maze_turn'],
    requiresMultiCheck: true,
  },
  {
    level: 6,
    title: 'Sensor Arah Tunggal (If)',
    goal: 'Gunakan blok kondisi "jika ada jalan..." agar program otomatis berbelok di setiap panjang lorong berbeda.',
    hint: 'Di dalam ulangi: gerak maju, lalu cek "jika ada jalan ke kiri/kanan -> belok".',
    maxBlocks: 5,
    allowedBlocks: ['maze_forever', 'maze_moveForward', 'maze_turn', 'maze_if'],
    requiresMultiCheck: true,
  },
  {
    level: 7,
    title: 'Abaikan Persimpangan Pengecoh',
    goal: 'Berbeloklah ke sisi jalur yang benar dan abaikan gang buntu di sisi seberang.',
    hint: 'Perhatikan arah belok jalur utama, jangan gunakan belok ke sisi cabang buntu.',
    maxBlocks: 6,
    allowedBlocks: ['maze_forever', 'maze_moveForward', 'maze_turn', 'maze_if'],
    requiresMultiCheck: true,
  },
  {
    level: 8,
    title: 'Dua Sensor Kiri & Kanan',
    goal: 'Gunakan dua kondisi "jika ada jalan" (kiri dan kanan) untuk jalur berliku dengan panjang acak.',
    hint: 'Cek jalan ke kiri maupun ke kanan di dalam blok ulangi agar lulus 3 variasi peta.',
    maxBlocks: 6,
    allowedBlocks: ['maze_forever', 'maze_moveForward', 'maze_turn', 'maze_if'],
    requiresMultiCheck: true,
  },
  {
    level: 9,
    title: 'Cabang Ganda (If / Else)',
    goal: 'Dengan hanya 4 blok, lewati jalur yang memiliki cabang pengecoh di samping!',
    hint: 'Pakai blok "jika ada jalan di depan -> gerak maju, jika tidak -> belok" agar gang samping terabaikan.',
    maxBlocks: 4,
    allowedBlocks: ['maze_forever', 'maze_moveForward', 'maze_turn', 'maze_ifElse'],
    requiresMultiCheck: true,
  },
  {
    level: 10,
    title: 'Algoritma Labirin Penuh',
    goal: 'Rancang logika telusur labirin agar robot bisa menembus 3 bentuk labirin kompleks!',
    hint: 'Terapkan kaidah dinding (misal: jika ada jalan kanan -> belok kanan & maju; jika tidak cek depan; jika tidak putar kiri).',
    maxBlocks: 9,
    allowedBlocks: ['maze_forever', 'maze_moveForward', 'maze_turn', 'maze_if', 'maze_ifElse'],
    requiresMultiCheck: true,
  },
];

export function generateMazeSuite(level = 1, seed = 1) {
  const spec = MAZE_SPECS[Math.max(0, Math.min(9, level - 1))];
  const primary = buildMazeVariant(spec.level, 0, seed);
  const checks = spec.requiresMultiCheck
    ? [buildMazeVariant(spec.level, 1, seed), buildMazeVariant(spec.level, 2, seed)]
    : [];
  return {
    config: { unitId: 'maze', ...spec },
    primary,
    checks,
  };
}

// ============================================================
// UNIT 3: BIRD GENERATOR (10 Level + Multi-Varian Anti-Contek)
// ============================================================
function buildBirdVariant(level, variantIdx, seed) {
  const v = (seed + variantIdx) % 3;
  switch (level) {
    case 1: {
      const configs = [
        { bird: { x: 20, y: 20 }, worm: { x: 80, y: 80 }, nest: { x: 80, y: 80 }, walls: [], startHasWorm: true },
        { bird: { x: 20, y: 80 }, worm: { x: 80, y: 20 }, nest: { x: 80, y: 20 }, walls: [], startHasWorm: true },
        { bird: { x: 18, y: 50 }, worm: { x: 84, y: 50 }, nest: { x: 84, y: 50 }, walls: [], startHasWorm: true },
      ];
      return configs[seed % configs.length];
    }
    case 2: {
      const horiz = seed % 2 === 0;
      const offset = variantIdx * 8;
      if (horiz) {
        return {
          bird: { x: 18, y: 20 },
          worm: { x: 75 + offset / 2, y: 20 },
          nest: { x: 75 + offset / 2, y: 82 - offset / 2 },
          walls: [{ x1: 0, y1: 50, x2: 58, y2: 50 }],
          startHasWorm: false,
        };
      }
      return {
        bird: { x: 20, y: 18 },
        worm: { x: 20, y: 78 - offset / 2 },
        nest: { x: 82 - offset / 2, y: 78 - offset / 2 },
        walls: [{ x1: 50, y1: 0, x2: 50, y2: 58 }],
        startHasWorm: false,
      };
    }
    case 3: {
      const upFirst = seed % 2 === 0;
      const shift = variantIdx * 6;
      if (upFirst) {
        return {
          bird: { x: 15, y: 20 },
          worm: { x: 48 + shift / 2, y: 53 + shift / 2 },
          nest: { x: 84, y: 17 - shift / 2 },
          walls: [{ x1: 50, y1: 0, x2: 50, y2: 36 }],
          startHasWorm: false,
        };
      }
      return {
        bird: { x: 15, y: 80 },
        worm: { x: 48 + shift / 2, y: 47 - shift / 2 },
        nest: { x: 84, y: 83 + shift / 2 },
        walls: [{ x1: 50, y1: 64, x2: 50, y2: 100 }],
        startHasWorm: false,
      };
    }
    case 4: {
      const goRightFirst = seed % 2 === 0;
      const xShift = variantIdx * 7;
      if (goRightFirst) {
        return {
          bird: { x: 18 + xShift, y: 80 },
          worm: { x: 80, y: 20 },
          nest: { x: 80, y: 20 },
          walls: [{ x1: 0, y1: 50, x2: 60, y2: 50 }],
          startHasWorm: true,
        };
      }
      return {
        bird: { x: 82 - xShift, y: 80 },
        worm: { x: 20, y: 20 },
        nest: { x: 20, y: 20 },
        walls: [{ x1: 40, y1: 50, x2: 100, y2: 50 }],
        startHasWorm: true,
      };
    }
    case 5: {
      const fromTop = seed % 2 === 0;
      const shift = variantIdx * 6;
      if (fromTop) {
        return {
          bird: { x: 20, y: 82 - shift },
          worm: { x: 80, y: 20 },
          nest: { x: 80, y: 20 },
          walls: [{ x1: 50, y1: 35, x2: 50, y2: 100 }],
          startHasWorm: true,
        };
      }
      return {
        bird: { x: 20, y: 18 + shift },
        worm: { x: 80, y: 80 },
        nest: { x: 80, y: 80 },
        walls: [{ x1: 50, y1: 0, x2: 50, y2: 65 }],
        startHasWorm: true,
      };
    }
    case 6: {
      const s = variantIdx * 4;
      return {
        bird: { x: 20, y: 20 + s },
        worm: { x: 80, y: 20 },
        nest: { x: 22, y: 80 },
        walls: [{ x1: 0, y1: 50, x2: 60, y2: 50 }],
        startHasWorm: false,
      };
    }
    case 7: {
      const s = variantIdx * 4;
      return {
        bird: { x: 18, y: 82 - s },
        worm: { x: 18, y: 22 },
        nest: { x: 82, y: 22 + s },
        walls: [
          { x1: 35, y1: 56, x2: 35, y2: 100 },
          { x1: 65, y1: 0, x2: 65, y2: 54 },
        ],
        startHasWorm: false,
      };
    }
    case 8: {
      const s = variantIdx * 4;
      return {
        bird: { x: 20 + s, y: 20 },
        worm: { x: 80, y: 80 },
        nest: { x: 20, y: 80 },
        walls: [
          { x1: 0, y1: 50, x2: 50, y2: 50 },
          { x1: 50, y1: 28, x2: 50, y2: 60 },
        ],
        startHasWorm: false,
      };
    }
    case 9: {
      const s = v * 3;
      return {
        bird: { x: 18, y: 82 - s },
        worm: { x: 78, y: 20 },
        nest: { x: 20, y: 20 + s },
        walls: [
          { x1: 0, y1: 50, x2: 64, y2: 50 },
          { x1: 38, y1: 50, x2: 38, y2: 68 },
        ],
        startHasWorm: false,
      };
    }
    case 10: {
      const s = v * 3;
      return {
        bird: { x: 18, y: 20 + s },
        worm: { x: 82, y: 20 },
        nest: { x: 51, y: 52 },
        walls: [
          { x1: 35, y1: 35, x2: 35, y2: 72 },
          { x1: 35, y1: 35, x2: 68, y2: 35 },
          { x1: 68, y1: 35, x2: 68, y2: 72 },
        ],
        startHasWorm: false,
      };
    }
    default:
      return { bird: { x: 20, y: 20 }, worm: { x: 80, y: 80 }, nest: { x: 80, y: 80 }, walls: [], startHasWorm: true };
  }
}

const BIRD_SPECS = [
  {
    level: 1,
    title: 'Sudut Arah Terbang',
    goal: 'Arahkan sudut terbang burung menuju sarang secara tepat.',
    hint: '0° menghadap ke kanan, 90° lurus ke atas, 45° miring kanan-atas.',
    maxBlocks: 1,
    allowedBlocks: ['bird_heading'],
    requiresMultiCheck: false,
  },
  {
    level: 2,
    title: 'Kondisi Cacing (If / Else)',
    goal: 'Ambil cacing terlebih dahulu, lalu belok menuju sarang (lulus pada jarak berbeda).',
    hint: 'Gunakan blok "jika tidak punya cacing (does not have worm) -> arah 1, jika tidak -> arah 2".',
    maxBlocks: 4,
    allowedBlocks: ['bird_if_else', 'bird_noWorm', 'bird_heading'],
    requiresMultiCheck: true,
  },
  {
    level: 3,
    title: 'Terbang Diagonal Dua Fase',
    goal: 'Terbang diagonal mengambil cacing di atas/bawah pembatas lalu menukik ke sarang.',
    hint: 'Gunakan sudut 45°, 135°, 225°, atau 315° dengan kondisi tidak punya cacing.',
    maxBlocks: 4,
    allowedBlocks: ['bird_if_else', 'bird_noWorm', 'bird_heading'],
    requiresMultiCheck: true,
  },
  {
    level: 4,
    title: 'Perbandingan Koordinat X',
    goal: 'Lintasi ujung dinding menggunakan syarat perbandingan posisi x.',
    hint: 'Perhatikan garis koordinat dinding pembatas (mis. jika x < 70 terus dulu).',
    maxBlocks: 6,
    allowedBlocks: ['bird_if_else', 'bird_compare', 'bird_position', 'math_number', 'bird_heading'],
    requiresMultiCheck: true,
  },
  {
    level: 5,
    title: 'Perbandingan Koordinat Y',
    goal: 'Lewati celah bawah atau atas dinding berdasarkan koordinat y!',
    hint: 'Bandingkan posisi y dengan batas tinggi dinding (y > ... atau y < ...).',
    maxBlocks: 6,
    allowedBlocks: ['bird_if_elif_else', 'bird_if_else', 'bird_compare', 'bird_position', 'math_number', 'bird_heading'],
    requiresMultiCheck: true,
  },
  {
    level: 6,
    title: 'Tiga Cabang (Jika / Atau Jika)',
    goal: 'Gabungkan syarat tidak punya cacing dan batas koordinat agar burung memutar dinding dengan aman.',
    hint: 'Pakai "jika -> atau jika -> jika tidak" untuk memisahkan 3 zona jalur terbang.',
    maxBlocks: 9,
    allowedBlocks: ['bird_if_elif_else', 'bird_if_else', 'bird_noWorm', 'bird_compare', 'bird_position', 'math_number', 'bird_heading'],
    requiresMultiCheck: true,
  },
  {
    level: 7,
    title: 'Koridor Dua Sekat',
    goal: 'Atur urutan percabangan melintasi dua sekat dinding vertikal & horizontal.',
    hint: 'Cek lebih dulu posisi sebelum celah pertama, lalu cek apakah tidak punya cacing.',
    maxBlocks: 10,
    allowedBlocks: ['bird_if_elif_else', 'bird_if_else', 'bird_noWorm', 'bird_compare', 'bird_position', 'math_number', 'bird_heading'],
    requiresMultiCheck: true,
  },
  {
    level: 8,
    title: 'Logika Gabungan (Dan / Atau)',
    goal: 'Gunakan blok operator "dan / atau" untuk melewati gerbang sempit antar dinding.',
    hint: 'Gabungkan dua syarat (mis. x < 65 dan tidak punya cacing).',
    maxBlocks: 12,
    allowedBlocks: ['bird_if_elif_else', 'bird_if_else', 'bird_noWorm', 'bird_and_or', 'bird_compare', 'bird_position', 'math_number', 'bird_heading'],
    requiresMultiCheck: true,
  },
  {
    level: 9,
    title: 'Peta Sekat Multi-Zona',
    goal: 'Keluar dari lorong kiri atas, ambil cacing di seberang, lalu kembali masuk menuju sarang bawah.',
    hint: 'Bagi ruang menjadi zona berdasarkan x dan y serta kondisi cacing.',
    maxBlocks: 14,
    allowedBlocks: ['bird_if_elif_else', 'bird_if_else', 'bird_noWorm', 'bird_and_or', 'bird_compare', 'bird_position', 'math_number', 'bird_heading'],
    requiresMultiCheck: true,
  },
  {
    level: 10,
    title: 'Navigasi Mandiri Penuh',
    goal: 'Selesaikan rute memutar U-sekat hingga mengambil cacing dan mendarat tepat di sarang.',
    hint: 'Saat tidak punya cacing, lewati celah bawah kanan terlebih dulu; setelah dapat, arahkan kembali melewati celah atas.',
    maxBlocks: 15,
    allowedBlocks: ['bird_if_elif_else', 'bird_if_else', 'bird_noWorm', 'bird_and_or', 'bird_compare', 'bird_position', 'math_number', 'bird_heading'],
    requiresMultiCheck: true,
  },
];

export function generateBirdSuite(level = 1, seed = 1) {
  const spec = BIRD_SPECS[Math.max(0, Math.min(9, level - 1))];
  const primary = buildBirdVariant(spec.level, 0, seed);
  const checks = spec.requiresMultiCheck
    ? [buildBirdVariant(spec.level, 1, seed), buildBirdVariant(spec.level, 2, seed)]
    : [];
  return {
    config: { unitId: 'bird', ...spec },
    primary,
    checks,
  };
}

// ============================================================
// UNIT 4: TURTLE GENERATOR (10 Level Geometri Berparameter)
// ============================================================
function traceSegmentsFromSteps(ops, initial = { x: 0, y: 0, heading: 0, penDown: true, color: '#2196f3' }) {
  let x = initial.x;
  let y = initial.y;
  let heading = initial.heading;
  let penDown = initial.penDown;
  let color = initial.color;
  const segs = [];

  for (const op of ops) {
    if (op.type === 'move') {
      const rad = (heading * Math.PI) / 180;
      const nx = x + Math.sin(rad) * op.dist;
      const ny = y + Math.cos(rad) * op.dist;
      if (penDown && Math.abs(op.dist) > 0.1) {
        segs.push({ x1: x, y1: y, x2: nx, y2: ny, color });
      }
      x = nx;
      y = ny;
    } else if (op.type === 'turn') {
      heading += op.deg;
    } else if (op.type === 'pen') {
      penDown = op.down;
    } else if (op.type === 'color') {
      color = op.color;
    }
  }
  return segs;
}

const pushPolygon = (ops, sides, len) => {
  const deg = 360 / sides;
  for (let i = 0; i < sides; i++) {
    ops.push({ type: 'move', dist: len }, { type: 'turn', deg });
  }
};

const pushStar = (ops, len) => {
  for (let i = 0; i < 5; i++) {
    ops.push({ type: 'move', dist: len }, { type: 'turn', deg: 144 });
  }
};

export function generateTurtleSuite(level = 1, seed = 1) {
  const lvl = Math.max(1, Math.min(10, level));
  const lengths = [70, 85, 100];
  const dist = lengths[(seed + lvl) % lengths.length];

  if (lvl === 1) {
    const ops = [];
    pushPolygon(ops, 4, dist);
    return {
      config: {
        unitId: 'turtle',
        level: 1,
        title: `Persegi Sisi ${dist}`,
        goal: `Gambarlah persegi sempurna dengan panjang tiap sisi ${dist} piksel.`,
        hint: `Gunakan "repeat 4 times": maju ${dist}, lalu putar kanan 90°.`,
        maxBlocks: 6,
        defaultDist: dist,
        defaultDeg: 90,
        requiredColor: null,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  if (lvl === 2) {
    const polyChoices = [
      { sides: 5, name: 'Segi-5 (Pentagon)', deg: 72, len: 75 },
      { sides: 6, name: 'Segi-6 (Heksagon)', deg: 60, len: 65 },
      { sides: 8, name: 'Segi-8 (Oktagon)', deg: 45, len: 50 },
    ];
    const poly = polyChoices[seed % polyChoices.length];
    const ops = [];
    pushPolygon(ops, poly.sides, poly.len);
    return {
      config: {
        unitId: 'turtle',
        level: 2,
        title: `${poly.name} · Sisi ${poly.len}`,
        goal: `Ubah sudut putar & jumlah ulangan untuk menggambar ${poly.name} (panjang sisi ${poly.len}).`,
        hint: `Rumus sudut luar poligon beraturan = 360° ÷ jumlah sisi (${360} ÷ ${poly.sides} = ${poly.deg}°).`,
        maxBlocks: 6,
        defaultDist: poly.len,
        defaultDeg: poly.deg,
        requiredColor: null,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  if (lvl === 3) {
    const cols = [
      { name: 'Oranye', hex: '#f59e0b' },
      { name: 'Merah', hex: '#ef4444' },
      { name: 'Biru', hex: '#2196f3' },
    ];
    const c = cols[seed % cols.length];
    const starLen = [80, 100, 115][seed % 3];
    const ops = [{ type: 'color', color: c.hex }];
    pushStar(ops, starLen);
    return {
      config: {
        unitId: 'turtle',
        level: 3,
        title: `Bintang ${c.name} (${starLen})`,
        goal: `Atur warna pena menjadi ${c.name} dan gambar bintang 5 sudut berukuran ${starLen}.`,
        hint: `Sudut putar bintang 5 sudut adalah 144° diulang 5 kali.`,
        maxBlocks: 7,
        defaultDist: starLen,
        defaultDeg: 144,
        requiredColor: c.hex,
        requiredColorLabel: c.name,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  if (lvl === 4) {
    const jump = [95, 110, 125][seed % 3];
    const lineLen = [40, 55, 70][seed % 3];
    const ops = [{ type: 'color', color: '#f59e0b' }];
    pushStar(ops, 55);
    ops.push(
      { type: 'pen', down: false },
      { type: 'move', dist: jump },
      { type: 'pen', down: true },
      { type: 'move', dist: lineLen }
    );
    return {
      config: {
        unitId: 'turtle',
        level: 4,
        title: 'Pena Naik & Garis Terpisah',
        goal: `Gambar bintang sisi 55, angkat pena sejauh ${jump}, lalu gambar garis sepanjang ${lineLen}.`,
        hint: 'Gunakan blok "pena angkat" sebelum melompat agar tidak meninggalkan jejak, lalu "pena turun".',
        maxBlocks: 12,
        defaultDist: 55,
        defaultDeg: 144,
        requiredColor: null,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  if (lvl === 5) {
    const ringCount = seed % 2 === 0 ? 4 : 3;
    const outerTurn = 360 / ringCount;
    const ops = [{ type: 'color', color: '#f59e0b' }];
    for (let i = 0; i < ringCount; i++) {
      pushStar(ops, 42);
      ops.push(
        { type: 'pen', down: false },
        { type: 'move', dist: 92 },
        { type: 'turn', deg: outerTurn },
        { type: 'pen', down: true }
      );
    }
    return {
      config: {
        unitId: 'turtle',
        level: 5,
        title: `Pola ${ringCount} Bintang Simetris`,
        goal: `Gunakan loop bersarang untuk menggambar ${ringCount} bintang berukuran 42 dengan jarak lompat 92.`,
        hint: `Loop luar diulang ${ringCount} kali (lompat 92 lalu putar ${outerTurn}°); loop dalam menggambar bintang.`,
        maxBlocks: 14,
        defaultDist: 42,
        defaultDeg: 144,
        requiredColor: null,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  if (lvl === 6) {
    const count = 3;
    const ops = [{ type: 'color', color: '#f59e0b' }];
    for (let i = 0; i < count; i++) {
      pushStar(ops, 38);
      ops.push(
        { type: 'pen', down: false },
        { type: 'turn', deg: 45 },
        { type: 'move', dist: 72 },
        { type: 'turn', deg: -45 },
        { type: 'pen', down: true }
      );
    }
    return {
      config: {
        unitId: 'turtle',
        level: 6,
        title: 'Deretan 3 Bintang Diagonal',
        goal: 'Gambar 3 bintang berukuran 38 tersusun miring (belok 45°, lompat 72, belok -45°).',
        hint: 'Setelah menggambar 1 bintang, putar 45° untuk lompat lalu kembalikan sudut (-45°) sebelum bintang berikutnya.',
        maxBlocks: 16,
        defaultDist: 38,
        defaultDeg: 144,
        requiredColor: null,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  if (lvl === 7) {
    const arms = seed % 2 === 0 ? 4 : 6;
    const turnArm = 360 / arms;
    const ops = [{ type: 'color', color: '#0284c7' }];
    for (let i = 0; i < arms; i++) {
      pushPolygon(ops, 4, 55);
      ops.push({ type: 'turn', deg: turnArm });
    }
    return {
      config: {
        unitId: 'turtle',
        level: 7,
        title: `Mandala ${arms} Persegi`,
        goal: `Putar pola persegi sisi 55 sebanyak ${arms} kali mengelilingi pusat (${turnArm}° tiap langkah).`,
        hint: `Pakai loop luar ${arms} kali yang berisi loop persegi + putar ${turnArm}°.`,
        maxBlocks: 10,
        defaultDist: 55,
        defaultDeg: 90,
        requiredColor: null,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  if (lvl === 8) {
    const rays = seed % 2 === 0 ? 12 : 18;
    const deg = 360 / rays;
    const ops = [{ type: 'color', color: '#f59e0b' }];
    for (let i = 0; i < rays; i++) {
      ops.push(
        { type: 'move', dist: 95 },
        { type: 'move', dist: -95 },
        { type: 'turn', deg }
      );
    }
    return {
      config: {
        unitId: 'turtle',
        level: 8,
        title: `Sinar Matahari ${rays} Arah`,
        goal: `Gambar pola sinar matahari ${rays} garis (maju 95, mundur 95, putar ${deg}°).`,
        hint: `Ulangi ${rays} kali agar tepat menutup lingkaran 360°.`,
        maxBlocks: 8,
        defaultDist: 95,
        defaultDeg: deg,
        requiredColor: null,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  if (lvl === 9) {
    const sides = 3;
    const stepLen = [65, 80, 90][seed % 3];
    const ops = [];
    const cols = ['#ef4444', '#10b981', '#2196f3'];
    for (let k = 0; k < sides; k++) {
      ops.push({ type: 'color', color: cols[k] });
      pushPolygon(ops, 3, stepLen);
      ops.push({ type: 'turn', deg: 120 });
    }
    return {
      config: {
        unitId: 'turtle',
        level: 9,
        title: `Kincir 3 Segitiga Warna (${stepLen})`,
        goal: `Gambar 3 segitiga sisi ${stepLen} yang berputar 120° dengan warna berbeda tiap sisi sayap.`,
        hint: 'Gunakan pola segitiga (3 × 120°) lalu putar 120° sebelum menggambar segitiga warna berikutnya.',
        maxBlocks: 27,
        defaultDist: stepLen,
        defaultDeg: 120,
        requiredColor: null,
        isSandbox: false,
      },
      primary: { targetSegments: traceSegmentsFromSteps(ops) },
      checks: [],
    };
  }

  return {
    config: {
      unitId: 'turtle',
      level: 10,
      title: 'Studio Geometri Bebas',
      goal: 'Seluruh blok terbuka! Rancang karya geometrimu sendiri (minimal 3 garis) atau lanjut berkarya di Blockly Studio.',
      hint: 'Gabungkan fungsi, variabel panjang yang berubah, dan warna pena untuk membuat spiral atau fraktal unik.',
      maxBlocks: Infinity,
      defaultDist: 75,
      defaultDeg: 60,
      requiredColor: null,
      isSandbox: true,
    },
    primary: { targetSegments: [] },
    checks: [],
  };
}

// ============================================================
// UNIT 5: MOVIE GENERATOR (10 Level Animasi Matematika time 0..100)
// ============================================================
export function generateMovieSuite(level = 1, seed = 1) {
  const lvl = Math.max(1, Math.min(10, level));
  const v = seed % 3;

  switch (lvl) {
    case 1: {
      const pos = [
        { x: 50, y: 70, r: 15 },
        { x: 30, y: 60, r: 12 },
        { x: 70, y: 40, r: 14 },
      ][v];
      return {
        config: {
          unitId: 'movie',
          level: 1,
          title: `Bentuk Statis (${pos.x}, ${pos.y})`,
          goal: `Gambarlah lingkaran di posisi x = ${pos.x}, y = ${pos.y} dengan jari-jari ${pos.r}.`,
          hint: `Ubah angka x, y, dan jari-jari pada blok lingkaran sesuai bayangan target.`,
          maxBlocks: 6,
          checkColor: false,
        },
        primary: {
          targetFn: () => [{ kind: 'circle', x: pos.x, y: pos.y, r: pos.r, color: '#2196f3' }],
        },
        checks: [],
      };
    }
    case 2: {
      const horiz = seed % 2 === 0;
      const fixed = [50, 35, 65][v];
      return {
        config: {
          unitId: 'movie',
          level: 2,
          title: 'Gerak Mengikuti Waktu (time)',
          goal: horiz
            ? `Gerakkan lingkaran melintasi layar dari kiri ke kanan (x = time, y = ${fixed}, radius = 10).`
            : `Gerakkan lingkaran naik dari bawah ke atas (x = ${fixed}, y = time, radius = 10).`,
          hint: 'Pasang blok "time (0→100)" ke nilai x atau y agar lingkaran bergerak dari 0 sampai 100.',
          maxBlocks: 6,
          checkColor: false,
        },
        primary: {
          targetFn: (t) => [
            horiz
              ? { kind: 'circle', x: t, y: fixed, r: 10, color: '#2196f3' }
              : { kind: 'circle', x: fixed, y: t, r: 10, color: '#2196f3' },
          ],
        },
        checks: [],
      };
    }
    case 3: {
      const fixed = [50, 40, 60][v];
      const fromRight = seed % 2 === 0;
      return {
        config: {
          unitId: 'movie',
          level: 3,
          title: 'Gerak Berbalik (100 - time)',
          goal: fromRight
            ? `Gerakkan lingkaran dari kanan ke kiri (x = 100 - time, y = ${fixed}, r = 10).`
            : `Gerakkan lingkaran turun dari atas ke bawah (x = ${fixed}, y = 100 - time, r = 10).`,
          hint: 'Gunakan blok operasi matematika pengurangan: 100 - waktu (time).',
          maxBlocks: 8,
          checkColor: false,
        },
        primary: {
          targetFn: (t) => [
            fromRight
              ? { kind: 'circle', x: 100 - t, y: fixed, r: 10, color: '#2196f3' }
              : { kind: 'circle', x: fixed, y: 100 - t, r: 10, color: '#2196f3' },
          ],
        },
        checks: [],
      };
    }
    case 4: {
      const base = [20, 25, 30][v];
      return {
        config: {
          unitId: 'movie',
          level: 4,
          title: 'Skala Jarak & Kecepatan (time ÷ 2)',
          goal: `Gerakkan kotak (lebar 16, tinggi 16) perlahan di x = ${base} + (time ÷ 2) dan y = 50.`,
          hint: 'Gabungkan blok tambah (+) dan bagi (÷) untuk menghitung posisi dari nilai time.',
          maxBlocks: 12,
          checkColor: false,
        },
        primary: {
          targetFn: (t) => [
            { kind: 'rect', x: base + t / 2, y: 50, w: 16, h: 16, color: '#10b981' },
          ],
        },
        checks: [],
      };
    }
    case 5: {
      const headX = [40, 50, 60][v];
      return {
        config: {
          unitId: 'movie',
          level: 5,
          title: 'Komposisi Kepala & Badan',
          goal: `Buat badan kotak diam di (x=${headX}, y=35, lebar=20, tinggi=30) dan kepala lingkaran naik/geser di x=${headX}, y=40+(time÷5), r=10.`,
          hint: 'Tumpuk dua blok bentuk berurutan: kotak dulu lalu lingkaran.',
          maxBlocks: 16,
          checkColor: false,
        },
        primary: {
          targetFn: (t) => [
            { kind: 'rect', x: headX, y: 35, w: 20, h: 30, color: '#2196f3' },
            { kind: 'circle', x: headX, y: 40 + t / 5, r: 10, color: '#f59e0b' },
          ],
        },
        checks: [],
      };
    }
    case 6: {
      const startY = [30, 40, 20][v];
      return {
        config: {
          unitId: 'movie',
          level: 6,
          title: 'Ayunan Lengan dengan Garis',
          goal: `Gambar badan kotak di (50, 40, 16, 28) dan garis lengan dari (58, 45) ke ujung (80, ${startY} + time ÷ 2) dengan tebal 5.`,
          hint: 'Pakai blok garis (x1, y1, x2, y2, tebal) dengan y2 memakai rumus terhadap time.',
          maxBlocks: 18,
          checkColor: false,
        },
        primary: {
          targetFn: (t) => [
            { kind: 'rect', x: 50, y: 40, w: 16, h: 28, color: '#2196f3' },
            { kind: 'line', x1: 58, y1: 45, x2: 80, y2: startY + t / 2, width: 5, color: '#1e293b' },
          ],
        },
        checks: [],
      };
    }
    case 7: {
      const splitT = [40, 50, 60][v];
      return {
        config: {
          unitId: 'movie',
          level: 7,
          title: `Perubahan Fase (time < ${splitT})`,
          goal: `Jika time < ${splitT}, gambar lingkaran di (50, 50, r=8); jika tidak, perbesar menjadi r=22 di (50, 50)!`,
          hint: 'Pakai blok "jika ... lakukan ... jika tidak" dengan perbandingan waktu < batas.',
          maxBlocks: 16,
          checkColor: false,
        },
        primary: {
          targetFn: (t) => [
            { kind: 'circle', x: 50, y: 50, r: t < splitT ? 8 : 22, color: '#8b5cf6' },
          ],
        },
        checks: [],
      };
    }
    case 8: {
      const splitT = [50, 40, 60][v];
      return {
        config: {
          unitId: 'movie',
          level: 8,
          title: 'Warna & Arah Bersyarat',
          goal: `Sebelum time = ${splitT}, lingkaran Biru bergerak x=time, y=30, r=10; setelahnya berubah Merah di x=${splitT}, y=time, r=10.`,
          hint: 'Masukkan blok "atur warna ke" (set colour to) sebelum menggambar lingkaran pada tiap cabang if/else.',
          maxBlocks: 20,
          checkColor: true,
        },
        primary: {
          targetFn: (t) =>
            t < splitT
              ? [{ kind: 'circle', x: t, y: 30, r: 10, color: '#3333ff' }]
              : [{ kind: 'circle', x: splitT, y: t, r: 10, color: '#ff0000' }],
        },
        checks: [],
      };
    }
    case 9: {
      return {
        config: {
          unitId: 'movie',
          level: 9,
          title: 'Sinkronisasi Latar & Karakter',
          goal: 'Lapis 1 (belakang): tanah kotak (x=50, y=12, lebar=100, tinggi=24); Lapis 2: matahari lingkaran di (x=time, y=75, r=10); Lapis 3: figur kotak (x=50, y=34, lebar=14, tinggi=20).',
          hint: 'Urutan menggambar menentukan lapisan depan/belakang: tanah lebih dulu, baru objek di atasnya.',
          maxBlocks: 24,
          checkColor: false,
        },
        primary: {
          targetFn: (t) => [
            { kind: 'rect', x: 50, y: 12, w: 100, h: 24, color: '#10b981' },
            { kind: 'circle', x: t, y: 75, r: 10, color: '#f59e0b' },
            { kind: 'rect', x: 50, y: 34, w: 14, h: 20, color: '#2196f3' },
          ],
        },
        checks: [],
      };
    }
    default:
      return {
        config: {
          unitId: 'movie',
          level: 10,
          title: 'Studio Animasi Bebas',
          goal: 'Bebas berkarya! Buat animasi dengan minimal 2 bentuk yang salah satunya berubah posisi/ukuran seiring waktu (time).',
          hint: 'Coba gabungkan beberapa lingkaran, kotak, garis, warna, dan rumus time yang berbeda.',
          maxBlocks: Infinity,
          isSandbox: true,
        },
        primary: { targetFn: () => [] },
        checks: [],
      };
  }
}

// ============================================================
// UNIT 6: MUSIC GENERATOR (10 Level Modularitas Function & Multi-Track)
// ============================================================
const MUSIC_MOTIF_SETS = [
  {
    name: 'Pola C-Major (Do-Re-Mi)',
    p1: ['C4', 'D4', 'E4', 'C4'],
    p2: ['E4', 'F4', 'G4'],
    p3: ['G4', 'A4', 'G4', 'F4', 'E4', 'C4'],
    p4: ['C4', 'G3', 'C4'],
  },
  {
    name: 'Pola D-Natural (Re-Mi-Fa)',
    p1: ['D4', 'E4', 'F4', 'D4'],
    p2: ['F4', 'G4', 'A4'],
    p3: ['A4', 'B4', 'A4', 'G4', 'F4', 'D4'],
    p4: ['D4', 'A3', 'D4'],
  },
  {
    name: 'Pola E-Melodi (Mi-Fa-Sol)',
    p1: ['E4', 'F4', 'G4', 'E4'],
    p2: ['G4', 'A4', 'B4'],
    p3: ['B4', 'C5', 'B4', 'A4', 'G4', 'E4'],
    p4: ['E4', 'B3', 'E4'],
  },
];

const toNoteSeq = (pitches, durs) =>
  pitches.map((p, i) => ({ pitch: p, dur: Array.isArray(durs) ? durs[i] : durs }));

export function generateMusicSuite(level = 1, seed = 1) {
  const lvl = Math.max(1, Math.min(10, level));
  const m = MUSIC_MOTIF_SETS[seed % MUSIC_MOTIF_SETS.length];

  const seq1 = toNoteSeq(m.p1, 0.25);
  const seq2 = toNoteSeq(m.p2, [0.25, 0.25, 0.5]);
  const seq3 = toNoteSeq(m.p3, [0.125, 0.125, 0.125, 0.125, 0.25, 0.25]);
  const seq4 = toNoteSeq(m.p4, [0.25, 0.25, 0.5]);

  const specs = {
    1: {
      title: `Urutan Nada Dasar — ${m.name}`,
      goal: `Susun 4 nada pembuka (${m.p1.join(' - ')}) dengan ketukan 1/4 (0.25) di dalam blok saat ▶ diklik.`,
      hint: 'Seret blok "mainkan not" dari kategori Musik lalu klik kotak huruf nada (mis. C4) untuk memilih nada di paranada.',
      targetTracks: [seq1],
      minFunctions: 0,
      minTracks: 1,
      minInstruments: 0,
      maxBlocks: 12,
    },
    2: {
      title: 'Ringkas dengan Fungsi (Bagian 1 × 2)',
      goal: `Mainkan pola "${m.p1.join('-')}" sebanyak 2 kali! Wajib bungkus ke dalam 1 Fungsi lalu panggil 2 kali.`,
      hint: 'Buat Fungsi baru di kategori Fungsi (Procedures), isi 4 nada, lalu panggil fungsi tersebut 2 kali.',
      targetTracks: [[...seq1, ...seq1]],
      minFunctions: 1,
      minTracks: 1,
      minInstruments: 0,
      maxBlocks: 14,
    },
    3: {
      title: 'Dua Fungsi Melodi',
      goal: `Lanjutkan lagu: panggil Fungsi 1 (2×) lalu Fungsi 2 berisi "${m.p2.join('-')}" (1/4, 1/4, 1/2) sebanyak 2×.`,
      hint: 'Gunakan 2 blok Fungsi terpisah agar susunan utama di "saat ▶ diklik" tetap bersih.',
      targetTracks: [[...seq1, ...seq1, ...seq2, ...seq2]],
      minFunctions: 2,
      minTracks: 1,
      minInstruments: 0,
      maxBlocks: 24,
    },
    4: {
      title: 'Variasi Ritme Cepat (1/8 Ketuk)',
      goal: `Tambahkan Fungsi 3 berisi "${m.p3.join('-')}" (4 nada pertama 1/8, 2 nada akhir 1/4) dan panggil 2×!`,
      hint: 'Pilih ikon not 1/8 pada dropdown blok mainkan untuk tempo cepat pada bagian ketiga.',
      targetTracks: [[...seq1, ...seq1, ...seq2, ...seq2, ...seq3, ...seq3]],
      minFunctions: 3,
      minTracks: 1,
      minInstruments: 0,
      maxBlocks: 40,
    },
    5: {
      title: 'Penutup Nada Rendah',
      goal: `Tambahkan Fungsi 4 penutup "${m.p4.join('-')}" (1/4, 1/4, 1/2) sebanyak 2× untuk menuntaskan satu lagu penuh.`,
      hint: 'Nada kedua memakai nada rendah (seperti G3/A3/B3 pada bagian bawah pemilih paranada).',
      targetTracks: [[...seq1, ...seq1, ...seq2, ...seq2, ...seq3, ...seq3, ...seq4, ...seq4]],
      minFunctions: 4,
      minTracks: 1,
      minInstruments: 0,
      maxBlocks: 50,
    },
    6: {
      title: 'Efisiensi Struktur Modular',
      goal: `Mainkan lagu utuh (Bagian 1 & Bagian 2 masing-masing 2×) hanya dengan paling banyak 24 blok total memakai Fungsi!`,
      hint: 'Semakin sering pola diulang lewat panggilan Fungsi, semakin sedikit blok yang terpakai.',
      targetTracks: [[...seq1, ...seq1, ...seq2, ...seq2]],
      minFunctions: 2,
      minTracks: 1,
      minInstruments: 0,
      maxBlocks: 24,
    },
    7: {
      title: 'Dua Jalur Lagu (Kanon / Jeda)',
      goal: 'Buat 2 blok "saat ▶ diklik" paralel: Jalur 1 mainkan Pola 1 (2×); Jalur 2 jeda 1/1 (1.0) dulu baru mainkan Pola 1!',
      hint: 'Tambahkan blok "saat ▶ diklik" kedua, beri jeda 1/1 sebelum memanggil fungsi melodi.',
      targetTracks: [
        [...seq1, ...seq1],
        [{ rest: true, dur: 1 }, ...seq1],
      ],
      minFunctions: 1,
      minTracks: 2,
      minInstruments: 0,
      maxBlocks: 26,
    },
    8: {
      title: 'Harmoni Dua Instrumen',
      goal: 'Pada 2 jalur kanon paralel (Pola 1 + Pola 2), atur instrumen berbeda pada tiap jalur (mis. Piano & Suling).',
      hint: 'Letakkan blok "atur instrumen ke ..." di paling atas masing-masing jalur "saat ▶ diklik".',
      targetTracks: [
        [...seq1, ...seq2],
        [{ rest: true, dur: 1 }, ...seq1],
      ],
      minFunctions: 1,
      minTracks: 2,
      minInstruments: 2,
      maxBlocks: 32,
    },
    9: {
      title: 'Ansambel Tiga Jalur',
      goal: 'Susun 3 jalur paralel bersahut-sahutan (Jalur 2 jeda 1/1, Jalur 3 jeda 2/1 atau 2× 1/1) dengan minimal 2 instrumen berbeda.',
      hint: 'Gunakan panggilan Fungsi yang sama pada ketiga jalur agar ringkas dan rapi.',
      targetTracks: [
        [...seq1, ...seq1, ...seq2],
        [{ rest: true, dur: 1 }, ...seq1, ...seq1],
        [{ rest: true, dur: 2 }, ...seq1],
      ],
      minFunctions: 1,
      minTracks: 3,
      minInstruments: 2,
      maxBlocks: 44,
    },
    10: {
      title: 'Studio Komposisi Bebas',
      goal: 'Rangkai aransemen bebasmu (minimal 6 nada dan minimal 2 instrumen/jalur)!',
      hint: 'Bereksperimenlah dengan Piano, Suling, Biola, Gitar, Marimba, serta fungsi berulang.',
      targetTracks: [],
      minFunctions: 0,
      minTracks: 1,
      minInstruments: 2,
      maxBlocks: Infinity,
      isSandbox: true,
    },
  };

  const s = specs[lvl];
  return {
    config: {
      unitId: 'music',
      level: lvl,
      ...s,
    },
    primary: {
      targetTracks: s.targetTracks,
      motifName: m.name,
      initialState: {
        blocks: {
          languageVersion: 0,
          blocks: [{ type: 'music_when_run', x: 24, y: 24 }],
        },
      },
    },
    checks: [],
  };
}

/** Titik masuk tunggal pembangkit tantangan berdasarkan unit, level, dan seed acak. */
export function buildGameChallenge(unitId, level, seed) {
  switch (unitId) {
    case 'puzzle':
      return generatePuzzleSuite(seed);
    case 'maze':
      return generateMazeSuite(level, seed);
    case 'bird':
      return generateBirdSuite(level, seed);
    case 'turtle':
      return generateTurtleSuite(level, seed);
    case 'movie':
      return generateMovieSuite(level, seed);
    case 'music':
      return generateMusicSuite(level, seed);
    default:
      return generateMazeSuite(1, seed);
  }
}
