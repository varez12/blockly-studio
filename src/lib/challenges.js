import { Blockly } from './blocklyConfig';
import { runWorkspaceProgram } from './runner';

function cloneJson(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function makeNumberBlock(n) {
  return { type: 'math_number', fields: { NUM: Number(n) } };
}

function makeListBlock(arr) {
  const inputs = {};
  arr.forEach((v, idx) => {
    inputs[`ADD${idx}`] = { block: makeNumberBlock(v) };
  });
  return {
    type: 'lists_create_with',
    extraState: { itemCount: arr.length },
    inputs,
  };
}

function findVarId(baseState, name) {
  const vars = baseState?.variables || [];
  const exact = vars.find((v) => v.name === name);
  if (exact) return exact.id;
  const ci = vars.find((v) => v.name.toLowerCase() === name.toLowerCase());
  return ci?.id || null;
}

function patchVarSetInNode(node, varPatches) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'variables_set') {
    const varId = node.fields?.VAR?.id;
    if (varId && Object.prototype.hasOwnProperty.call(varPatches, varId)) {
      node.inputs = { ...(node.inputs || {}), VALUE: { block: cloneJson(varPatches[varId]) } };
    }
  }
  if (node.next?.block) patchVarSetInNode(node.next.block, varPatches);
  if (node.inputs) {
    for (const key of Object.keys(node.inputs)) {
      if (key === 'VALUE' && node.type === 'variables_set') continue;
      if (node.inputs[key]?.block) patchVarSetInNode(node.inputs[key].block, varPatches);
    }
  }
}

function buildPatchedVarState(baseState, varValueMap) {
  const copy = cloneJson(baseState);
  const varPatches = {};
  for (const [name, blockDef] of Object.entries(varValueMap)) {
    const id = findVarId(copy, name);
    if (!id) return { missingVar: name, state: null };
    varPatches[id] = blockDef;
  }
  for (const topBlock of copy?.blocks?.blocks || []) {
    patchVarSetInNode(topBlock, varPatches);
  }
  return { missingVar: null, state: copy };
}

function buildFunctionTestState(baseState, fnName, argNumbers) {
  const copy = cloneJson(baseState);
  const topBlocks = copy?.blocks?.blocks || [];
  const defs = topBlocks.filter(
    (b) => b.type === 'procedures_defreturn' || b.type === 'procedures_defnoreturn'
  );
  const targetDef = defs.find(
    (b) => b.type === 'procedures_defreturn' && String(b.fields?.NAME || '') === fnName
  );
  if (!targetDef) {
    return { missingFn: fnName, state: null };
  }
  const paramNames = (targetDef.extraState?.params || []).map((p) =>
    typeof p === 'string' ? p : p.name
  );
  const inputs = {};
  argNumbers.forEach((val, idx) => {
    inputs[`ARG${idx}`] = { block: makeNumberBlock(val) };
  });
  const callPrintBlock = {
    type: 'text_print',
    x: 24,
    y: 420,
    inputs: {
      TEXT: {
        block: {
          type: 'procedures_callreturn',
          extraState: { name: fnName, params: paramNames },
          inputs,
        },
      },
    },
  };
  copy.blocks.blocks = [...defs, callPrintBlock];
  return { missingFn: null, state: copy };
}

async function runHeadlessState(state) {
  const ws = new Blockly.Workspace();
  let out = '';
  try {
    Blockly.serialization.workspaces.load(state, ws);
    const res = await runWorkspaceProgram(ws, {
      onPrint: (txt, nl) => {
        out += nl ? `${txt}\n` : txt;
      },
      onAsk: async () => '0',
      onCanvasDraw: () => {},
      onStageMetrics: () => {},
      speedMsRef: { current: 0 },
      mutedRef: { current: true },
      signal: new AbortController().signal,
      captureTrace: false,
    });
    const lines = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 0);
    return { out: out.trim(), lines, lastLine: lines[lines.length - 1] ?? '', ...res };
  } finally {
    ws.dispose();
  }
}

function getBlockTypes(workspace) {
  return new Set((workspace?.getAllBlocks?.(false) || []).map((b) => b.type));
}

function hasAnyLoop(types) {
  return (
    types.has('controls_whileUntil') ||
    types.has('controls_repeat_ext') ||
    types.has('controls_for') ||
    types.has('controls_forEach')
  );
}

async function evaluateKkm(workspace) {
  const base = Blockly.serialization.workspaces.save(workspace);
  const scenarios = [
    { label: 'Data awal (KKM=60, [50, 66, 78, 54, 82])', N: 5, KKM: 60, list: [50, 66, 78, 54, 82], expected: '2' },
    { label: 'Kasus batas: nilai tepat = KKM (60)', N: 4, KKM: 60, list: [60, 75, 60, 90], expected: '2', isEdge: true },
    { label: 'Semua siswa lulus (di atas KKM=70)', N: 4, KKM: 70, list: [75, 80, 90, 85], expected: '0' },
    { label: 'Ubah KKM=75 & panjang daftar N=3', N: 3, KKM: 75, list: [70, 74, 80], expected: '2', isParamCheck: true },
  ];

  const cases = [];
  for (const sc of scenarios) {
    const patched = buildPatchedVarState(base, {
      N: makeNumberBlock(sc.N),
      KKM: makeNumberBlock(sc.KKM),
      nilaiBhs: makeListBlock(sc.list),
    });
    if (patched.missingVar) {
      return {
        passed: 0,
        total: scenarios.length,
        summary: `Variabel ${patched.missingVar} belum ditemukan di kanvas.`,
        cases: [
          {
            label: 'Struktur variabel latihan',
            passed: false,
            expected: 'Ada variabel N, KKM, dan nilaiBhs',
            actual: `Variabel "${patched.missingVar}" tidak ada`,
            hint: `Gunakan nama variabel N, KKM, dan nilaiBhs agar uji kasus batas bisa mengganti nilainya otomatis.`,
          },
        ],
      };
    }

    const res = await runHeadlessState(patched.state);
    const actual = res.error ? `Error: ${res.error}` : res.lastLine || '(tidak ada output)';
    const passed = !res.error && actual === sc.expected;
    let hint = '';
    if (!passed) {
      if (sc.isEdge && actual === '0') {
        hint = 'Nilai tepat sama dengan KKM (60) belum terhitung. Periksa operator perbandingan: gunakan ≤ (<=), bukan <.';
      } else if (sc.isParamCheck) {
        hint = 'Hasil keliru saat KKM atau panjang N berubah. Pastikan perbandingan memakai variabel KKM (bukan angka 60) dan loop memakai N.';
      } else {
        hint = 'Periksa nilai awal bawahKKM (= 0), indeks list (1..N), dan kondisi pengecekan x <= KKM.';
      }
    }
    cases.push({ label: sc.label, passed, expected: sc.expected, actual, hint });
  }

  const passedCount = cases.filter((c) => c.passed).length;
  return {
    passed: passedCount,
    total: cases.length,
    summary:
      passedCount === cases.length
        ? 'Semua kasus batas KKM terpenuhi!'
        : `${passedCount} dari ${cases.length} kasus uji terpenuhi.`,
    cases,
  };
}

async function evaluateF1(workspace) {
  const base = Blockly.serialization.workspaces.save(workspace);
  const scenarios = [
    { label: 'F1(2, 3, 5, 2) = 2(2)² + 3(2) + 5', args: [2, 3, 5, 2], expected: '19' },
    { label: 'Uji suku kuadrat: F1(3, 0, 0, 4) = 3(4)²', args: [3, 0, 0, 4], expected: '48', checkSq: true },
    { label: 'Uji konstanta (x = 0): F1(2, -3, 7, 0)', args: [2, -3, 7, 0], expected: '7' },
    { label: 'Uji x negatif: F1(1, 2, 3, -2)', args: [1, 2, 3, -2], expected: '3' },
  ];

  const cases = [];
  for (const sc of scenarios) {
    const built = buildFunctionTestState(base, 'F1', sc.args);
    if (built.missingFn) {
      return {
        passed: 0,
        total: scenarios.length,
        summary: 'Fungsi F1 belum ditemukan di kanvas.',
        cases: [
          {
            label: 'Definisi fungsi F1(a, b, c, x)',
            passed: false,
            expected: 'Fungsi bernama F1 dengan nilai return',
            actual: 'Fungsi F1 tidak ditemukan',
            hint: 'Pastikan ada blok fungsi (to F1 with a, b, c, x return ...) di kanvas.',
          },
        ],
      };
    }
    const res = await runHeadlessState(built.state);
    const actual = res.error ? `Error: ${res.error}` : res.lastLine || '(tidak ada output)';
    const passed = !res.error && actual === sc.expected;
    let hint = '';
    if (!passed) {
      if (sc.checkSq && actual === '12') {
        hint = 'Hasil 12 berarti ax2 baru menghitung a × x. Kalikan lagi dengan x menjadi a × (x × x)!';
      } else {
        hint = 'Periksa rumus di dalam fungsi F1: ax² + bx + c dan pastikan nilai return-nya fx.';
      }
    }
    cases.push({ label: sc.label, passed, expected: sc.expected, actual, hint });
  }

  const passedCount = cases.filter((c) => c.passed).length;
  return {
    passed: passedCount,
    total: cases.length,
    summary:
      passedCount === cases.length
        ? 'Fungsi kuadrat F1 tepat pada semua kasus uji!'
        : `${passedCount} dari ${cases.length} kasus uji fungsi F1 terpenuhi.`,
    cases,
  };
}

async function evaluateBakteri(workspace) {
  const base = Blockly.serialization.workspaces.save(workspace);
  const scenarios = [
    { label: 'Hari ke-10: hitungNHari(8, 12, 10)', args: [8, 12, 10], expected: '276' },
    { label: 'Hari ke-3: hitungNHari(8, 12, 3)', args: [8, 12, 3], expected: '18' },
    { label: 'Uji pembulatan ke bawah: hitungNHari(10, 15, 5)', args: [10, 15, 5], expected: '46', checkRound: true },
    { label: 'Uji N berbeda: hitungNHari(4, 6, 4)', args: [4, 6, 4], expected: '13', checkN: true },
  ];

  const cases = [];
  for (const sc of scenarios) {
    const built = buildFunctionTestState(base, 'hitungNHari', sc.args);
    if (built.missingFn) {
      return {
        passed: 0,
        total: scenarios.length,
        summary: 'Fungsi hitungNHari belum ditemukan di kanvas.',
        cases: [
          {
            label: 'Definisi fungsi hitungNHari(H1, H2, N)',
            passed: false,
            expected: 'Fungsi bernama hitungNHari dengan nilai return',
            actual: 'Fungsi hitungNHari tidak ditemukan',
            hint: 'Pertahankan fungsi hitungNHari(H1, H2, N) dan hitungH3(H1, H2).',
          },
        ],
      };
    }
    const res = await runHeadlessState(built.state);
    const actual = res.error ? `Error: ${res.error}` : res.lastLine || '(tidak ada output)';
    const passed = !res.error && actual === sc.expected;
    let hint = '';
    if (!passed) {
      if (sc.checkRound) {
        hint = 'Periksa pembulatan ke bawah (round down) pada hitungH3 saat rasio menghasilkan desimal.';
      } else if (sc.checkN) {
        hint = 'Pastikan perulangan di dalam hitungNHari mengulang sebanyak N - 2 kali.';
      }
    }
    cases.push({ label: sc.label, passed, expected: sc.expected, actual, hint });
  }

  const passedCount = cases.filter((c) => c.passed).length;
  return {
    passed: passedCount,
    total: cases.length,
    summary:
      passedCount === cases.length
        ? 'Semua uji pertumbuhan bakteri tepat!'
        : `${passedCount} dari ${cases.length} kasus uji terpenuhi.`,
    cases,
  };
}

export const CHALLENGES = {
  hello_while: {
    id: 'hello_while',
    title: 'Uji Konsep: Loop While 3 Kali',
    goal: 'Cetak "Hello World!" tepat 3 kali menggunakan blok perulangan.',
    explore: 'Coba ubah syarat Count <= 3 menjadi <= 5 atau pakai operator < untuk mengamati perbedaannya.',
    hints: [
      'Gunakan blok Perulangan (repeat while) bukan menyusun 3 blok print secara manual.',
      'Pastikan nilai awal Count = 1, kondisi Count <= 3, dan Count bertambah 1 di tiap putaran.',
    ],
    async evaluate(workspace) {
      const base = Blockly.serialization.workspaces.save(workspace);
      const types = getBlockTypes(workspace);
      const res = await runHeadlessState(base);
      const expectedLines = ['Hello World!', 'Hello World!', 'Hello World!'];
      const matchOutput =
        !res.error &&
        res.lines.length === 3 &&
        res.lines.every((line, idx) => line === expectedLines[idx]);
      const usedLoop = hasAnyLoop(types);

      const cases = [
        {
          label: 'Menggunakan blok perulangan (Loops)',
          passed: usedLoop,
          expected: 'Ada blok loop',
          actual: usedLoop ? 'Memakai loop' : 'Tidak memakai loop',
          hint: 'Gunakan repeat while agar perulangan dikontrol secara algoritmis.',
        },
        {
          label: 'Mencetak "Hello World!" tepat 3 baris',
          passed: matchOutput,
          expected: '3 baris "Hello World!"',
          actual: `${res.lines.length} baris (${res.lines.join(' | ') || 'kosong'})`,
          hint:
            res.lines.length === 2
              ? 'Baru tercetak 2 baris. Periksa apakah Count dimulai dari 1 dan memakai <= 3 (bukan < 3).'
              : res.lines.length > 3
              ? 'Terlalu banyak baris tercetak. Periksa syarat berhenti pada while.'
              : 'Pastikan teks yang dicetak persis "Hello World!".',
        },
      ];
      const passed = cases.filter((c) => c.passed).length;
      return {
        passed,
        total: cases.length,
        summary: passed === cases.length ? 'Logika perulangan sudah tepat!' : 'Masih ada hal yang perlu diperiksa.',
        cases,
      };
    },
  },
  kkm: {
    id: 'kkm',
    title: 'Uji Kasus Batas: Hitung Nilai ≤ KKM',
    goal: 'Pastikan program menghitung nilai ≤ KKM dengan tepat di semua skenario data.',
    explore: 'Coba ubah operator <= menjadi < lalu jalankan Cek Logika untuk melihat kasus batas mana yang gagal.',
    hints: [
      'Nilai yang tepat sama dengan KKM harus ikut dihitung jika syarat tuntasnya > KKM (atau cek batas <= KKM).',
      'Gunakan variabel KKM dan N dalam logika, bukan angka tetap 60 atau 5.',
    ],
    evaluate: evaluateKkm,
  },
  kkm_debug: {
    id: 'kkm_debug',
    title: 'Misi Debug: Perbaiki Hitung KKM',
    goal: 'Perbaiki operator perbandingan dan penggunaan variabel KKM agar lolos 4 kasus batas.',
    explore: 'Gunakan tombol Langkah + Tabel Jejak untuk melacak nilai x saat i = 2 (nilai 60).',
    hints: [
      'Lihat blok if: program membandingkan x < 60, padahal seharusnya memakai variabel KKM dan operator <=.',
      'Angka 60 pada kondisi if membuat perubahan nilai variabel KKM tidak berpengaruh.',
    ],
    evaluate: evaluateKkm,
  },
  f1: {
    id: 'f1',
    title: 'Uji Fungsi Kuadrat: F1(a, b, c, x)',
    goal: 'Validasi fungsi F1(a, b, c, x) = ax² + bx + c pada nilai positif, nol, dan negatif.',
    explore: 'Coba panggil F1 di dalam loop count with x from 1 to 5 untuk melihat grafik nilainya.',
    hints: [
      'Pastikan suku pertama menghitung a * (x * x), bukan a * x.',
      'Pastikan fungsi mengembalikan hasil akhirnya (fx) lewat slot return.',
    ],
    evaluate: evaluateF1,
  },
  f1_debug: {
    id: 'f1_debug',
    title: 'Misi Debug: Perbaiki Rumus F1',
    goal: 'Perbaiki perhitungan suku kuadrat ax² pada fungsi F1 agar lolos 4 kasus uji.',
    explore: 'Jalankan Cek Logika sebelum dan sesudah perbaikan untuk melihat bedanya kasus x=0 vs suku kuadrat.',
    hints: [
      'Periksa blok set ax2: saat ini masih a × x, belum dikalikan x sekali lagi.',
      'Ubah menjadi a × (x × x) di dalam definisi fungsi F1.',
    ],
    evaluate: evaluateF1,
  },
  bakteri: {
    id: 'bakteri',
    title: 'Uji Pertumbuhan Bakteri (Hari ke-N)',
    goal: 'Validasi fungsi hitungH3 dan hitungNHari pada hari ke-3, ke-4, ke-5, dan ke-10.',
    explore: 'Coba tampilkan jumlah bakteri setiap hari di dalam loop repeat N - 2 times menggunakan blok print.',
    hints: [
      'Gunakan pembulatan ke bawah (round down) pada H2 * (H2 / H1) di fungsi hitungH3.',
      'Di hitungNHari, ulangi perhitungan sebanyak N - 2 kali dan perbarui H1 = H2 lalu H2 = HN.',
    ],
    evaluate: evaluateBakteri,
  },
  loop_mod: {
    id: 'loop_mod',
    title: 'Uji Pola Sisa Bagi (Modulo)',
    goal: 'Cetak bilangan genap 2, 4, 6, 8, 10 menggunakan perulangan dan remainder (mod).',
    explore: 'Coba ubah kondisi = 0 menjadi = 1 untuk mencetak bilangan ganjil, atau ganti pembagi 2 menjadi 3.',
    hints: [
      'Bilangan genap memiliki sisa bagi 0 ketika dibagi 2 (i mod 2 = 0).',
      'Gunakan loop 1..10 dan blok if di dalamnya.',
    ],
    async evaluate(workspace) {
      const base = Blockly.serialization.workspaces.save(workspace);
      const types = getBlockTypes(workspace);
      const res = await runHeadlessState(base);
      const nums = res.lines.filter((l) => /^-?\d+$/.test(l));
      const expected = ['2', '4', '6', '8', '10'];
      const matchNums = nums.length === expected.length && nums.every((v, idx) => v === expected[idx]);
      const usedLoop = hasAnyLoop(types);
      const usedMod = types.has('math_modulo');

      const cases = [
        {
          label: 'Memakai blok Perulangan + Sisa Bagi (remainder)',
          passed: usedLoop && usedMod,
          expected: 'Loop + math_modulo',
          actual: `${usedLoop ? 'Ada loop' : 'Tanpa loop'}, ${usedMod ? 'ada mod' : 'tanpa mod'}`,
          hint: 'Gabungkan blok count with i dan remainder of i ÷ 2.',
        },
        {
          label: 'Mencetak tepat 2, 4, 6, 8, 10',
          passed: !res.error && matchNums,
          expected: '2, 4, 6, 8, 10',
          actual: nums.join(', ') || '(tidak ada angka)',
          hint: 'Periksa batas loop (1 sampai 10) dan kondisi sisa bagi = 0.',
        },
      ];
      const passed = cases.filter((c) => c.passed).length;
      return {
        passed,
        total: cases.length,
        summary: passed === cases.length ? 'Logika modulo & loop sudah tepat!' : 'Masih perlu penyesuaian.',
        cases,
      };
    },
  },
  draw_star: {
    id: 'draw_star',
    title: 'Uji Geometri: Bintang 5 Sudut',
    goal: 'Gambar bintang 5 sudut tertutup dengan perulangan dan kembali ke titik awal.',
    explore: 'Coba hitung total putaran bintang: 5 × 144° = 720° (2 putaran penuh). Bagaimana untuk bintang 7 sudut?',
    hints: [
      'Gunakan repeat 5 times, maju dengan jarak sama, lalu putar kanan 144°.',
    ],
    async evaluate(workspace) {
      const base = Blockly.serialization.workspaces.save(workspace);
      const types = getBlockTypes(workspace);
      const res = await runHeadlessState(base);
      const lines = res.stage?.finalState?.lines || [];
      const firstPt = lines[0];
      const lastPt = lines[lines.length - 1];
      const closed =
        firstPt && lastPt ? Math.hypot(lastPt.x2 - firstPt.x1, lastPt.y2 - firstPt.y1) <= 4 : false;
      const usedLoop = hasAnyLoop(types);
      const cases = [
        {
          label: 'Memakai blok perulangan (Loops)',
          passed: usedLoop,
          expected: 'Ada blok loop',
          actual: usedLoop ? 'Memakai loop' : 'Tanpa loop',
          hint: 'Gunakan repeat 5 times agar kode ringkas.',
        },
        {
          label: 'Menggambar minimal 5 sisi & menutup ke titik awal',
          passed: lines.length >= 5 && closed,
          expected: '≥ 5 sisi & bentuk tertutup',
          actual: `${lines.length} segmen, ${closed ? 'tertutup' : 'belum kembali ke awal'}`,
          hint: 'Untuk bintang 5 sudut, gunakan 5 ulangan dan sudut putar 144°.',
        },
      ];
      const passed = cases.filter((c) => c.passed).length;
      return {
        passed,
        total: cases.length,
        summary: passed === cases.length ? 'Bintang tertutup terbentuk sempurna!' : 'Periksa ulang jumlah sisi atau sudut putar.',
        cases,
      };
    },
  },
  draw_hexagon: {
    id: 'draw_hexagon',
    title: 'Misi Eksperimen Sudut: Segi-6 Beraturan',
    goal: 'Ubah kode persegi (4 sisi, 90°) menjadi segi-6 beraturan tertutup (6 sisi, 60°).',
    explore: 'Rumus sudut luar poligon beraturan: 360° ÷ jumlah sisi. Coba setelah segi-6, buat segi-8 (45°)!',
    hints: [
      'Segi-6 memiliki 6 sisi, jadi ubah repeat 4 menjadi repeat 6.',
      'Total sudut putar bangun datar tertutup adalah 360°. Jadi tiap sudut putar = 360° ÷ 6 = 60°.',
    ],
    async evaluate(workspace) {
      const base = Blockly.serialization.workspaces.save(workspace);
      const types = getBlockTypes(workspace);
      const res = await runHeadlessState(base);
      const lines = res.stage?.finalState?.lines || [];
      const firstPt = lines[0];
      const lastPt = lines[lines.length - 1];
      const closed =
        firstPt && lastPt ? Math.hypot(lastPt.x2 - firstPt.x1, lastPt.y2 - firstPt.y1) <= 4 : false;
      const usedLoop = hasAnyLoop(types);

      const cases = [
        {
          label: 'Memakai blok perulangan (Loops)',
          passed: usedLoop,
          expected: 'Ada blok loop',
          actual: usedLoop ? 'Memakai loop' : 'Tanpa loop',
          hint: 'Gunakan repeat 6 times.',
        },
        {
          label: 'Menggambar tepat 6 sisi (segmen garis)',
          passed: lines.length === 6,
          expected: '6 sisi',
          actual: `${lines.length} sisi`,
          hint: lines.length === 4 ? 'Masih 4 sisi (persegi). Ubah angka repeat dari 4 menjadi 6.' : 'Pastikan perulangan berjalan tepat 6 kali.',
        },
        {
          label: 'Membentuk poligon tertutup (sudut 60°)',
          passed: lines.length === 6 && closed,
          expected: 'Kembali ke titik awal',
          actual: closed ? 'Tertutup sempurna' : 'Belum kembali ke titik awal',
          hint: 'Sudut luar segi-6 = 360° ÷ 6 = 60°. Ubah sudut putar dari 90° menjadi 60°.',
        },
      ];
      const passed = cases.filter((c) => c.passed).length;
      return {
        passed,
        total: cases.length,
        summary: passed === cases.length ? 'Segi-6 beraturan berhasil dibentuk!' : 'Segi-6 belum tepat, cek petunjuk sudut.',
        cases,
      };
    },
  },
  sprite_robot: {
    id: 'sprite_robot',
    title: 'Uji Koordinat: Keliling Grid & Kembali ke (0,0)',
    goal: 'Gerakkan robot membentuk 4 sisi lalu kembali ke titik (0, 0) dengan arah 0°.',
    explore: 'Coba ubah panjang sisi 160 menjadi 120 atau ganti titik awal go to x: -60 y: -60.',
    hints: ['Pastikan 4 sisi digambar dalam loop, lalu pena diangkat sebelum kembali ke (0, 0) dengan arah 0°.'],
    async evaluate(workspace) {
      const base = Blockly.serialization.workspaces.save(workspace);
      const res = await runHeadlessState(base);
      const st = res.stage?.finalState;
      const linesCount = st?.lines?.length || 0;
      const atOrigin = st ? Math.round(st.x) === 0 && Math.round(st.y) === 0 : false;
      const headingZero = st ? Math.round(((st.heading % 360) + 360) % 360) === 0 : false;
      const cases = [
        {
          label: 'Menggambar minimal 4 sisi persegi',
          passed: linesCount >= 4,
          expected: '≥ 4 segmen',
          actual: `${linesCount} segmen`,
          hint: 'Pastikan pen down aktif sebelum loop 4 sisi.',
        },
        {
          label: 'Kembali ke koordinat (0, 0) arah 0°',
          passed: atOrigin && headingZero,
          expected: '(0, 0), 0°',
          actual: st ? `(${Math.round(st.x)}, ${Math.round(st.y)}), ${Math.round(((st.heading % 360) + 360) % 360)}°` : '-',
          hint: 'Akhiri dengan go to x: 0 y: 0 dan set heading 0°.',
        },
      ];
      const passed = cases.filter((c) => c.passed).length;
      return {
        passed,
        total: cases.length,
        summary: passed === cases.length ? 'Navigasi koordinat robot sudah tepat!' : 'Cek posisi atau arah akhir robot.',
        cases,
      };
    },
  },
  sprite_bounce_sensor: {
    id: 'sprite_bounce_sensor',
    title: 'Uji Kondisi & Sensor Panggung',
    goal: 'Gunakan percabangan if dengan sensor tepi dan sensor target secara aktif.',
    explore: 'Coba ubah arah awal (mis. 35° atau 60°) untuk mengamati lintasan pantulannya.',
    hints: ['Gunakan blok if untuk memeriksa touching edge? dan at target?.'],
    async evaluate(workspace) {
      const base = Blockly.serialization.workspaces.save(workspace);
      const types = getBlockTypes(workspace);
      const res = await runHeadlessState(base);
      const cases = [
        {
          label: 'Memakai blok if + sensor sprite',
          passed: types.has('controls_if') && types.has('sprite_sensor'),
          expected: 'controls_if + sprite_sensor',
          actual: `${types.has('controls_if') ? 'Ada if' : 'Tanpa if'}, ${types.has('sprite_sensor') ? 'ada sensor' : 'tanpa sensor'}`,
          hint: 'Pasangkan sensor touching edge? dan at target? di dalam blok if.',
        },
        {
          label: 'Memantul di tepi & mendeteksi target',
          passed: Boolean(res.stage?.bounced && res.stage?.hitTarget),
          expected: 'Pantul tepi & kena target',
          actual: `Pantul: ${res.stage?.bounced ? 'Ya' : 'Belum'}, Target: ${res.stage?.hitTarget ? 'Ya' : 'Belum'}`,
          hint: 'Pastikan jumlah langkah/ulangannya cukup agar burung sempat menyentuh tepi dan sasaran merah.',
        },
      ];
      const passed = cases.filter((c) => c.passed).length;
      return {
        passed,
        total: cases.length,
        summary: passed === cases.length ? 'Logika sensor & pantulan berhasil!' : 'Uji ulang arah atau jumlah pengulangan.',
        cases,
      };
    },
  },
  music_melody_fn: {
    id: 'music_melody_fn',
    title: 'Uji Abstraksi Prosedur: Melodi Berulang',
    goal: 'Rangkum pola nada dalam prosedur tanpa return lalu panggil berulang kali di loop.',
    explore: 'Tambahkan nada G4 atau C5 di dalam prosedur polaNada lalu dengar perubahannya.',
    hints: ['Letakkan blok play note di dalam prosedur (to polaNada) dan panggil di dalam repeat.'],
    async evaluate(workspace) {
      const base = Blockly.serialization.workspaces.save(workspace);
      const types = getBlockTypes(workspace);
      const res = await runHeadlessState(base);
      const notes = res.stage?.notesPlayed || [];
      const hasProc = types.has('procedures_defnoreturn') || types.has('procedures_defreturn');
      const cases = [
        {
          label: 'Memakai prosedur (Function) + perulangan',
          passed: hasProc && hasAnyLoop(types),
          expected: 'Prosedur + Loop',
          actual: `${hasProc ? 'Ada prosedur' : 'Tanpa prosedur'}, ${hasAnyLoop(types) ? 'ada loop' : 'tanpa loop'}`,
          hint: 'Buat prosedur untuk pola nada, lalu panggil di dalam repeat.',
        },
        {
          label: 'Memainkan minimal 8 nada',
          passed: notes.length >= 8,
          expected: '≥ 8 nada',
          actual: `${notes.length} nada (${notes.slice(0, 8).join(', ')})`,
          hint: 'Pastikan prosedur dipanggil minimal 2 kali dengan 4 nada di dalamnya.',
        },
      ];
      const passed = cases.filter((c) => c.passed).length;
      return {
        passed,
        total: cases.length,
        summary: passed === cases.length ? 'Pola prosedur melodi tersusun rapi!' : 'Periksa pemanggilan prosedur nada.',
        cases,
      };
    },
  },
  sprite_city_route: {
    id: 'sprite_city_route',
    title: 'Uji Gerak Sprite: Navigasi Peta Kota',
    goal: 'Gerakkan sprite menyusuri jalan kota ke titik (120, 80) memakai blok gerak khusus Sprite.',
    explore: 'Coba ganti latar menjadi Bawah Laut dengan Kapal Selam, atau pakai Loop untuk berputar mengelilingi blok taman!',
    hints: [
      'Gunakan blok gerak maju, putar kanan, dan ubah posisi x/y dari kategori Sprite.',
      'Dari (0, -120) menghadap 0°: maju 120 sampai ke (0, 0), putar kanan 90° lalu maju 120 ke (120, 0), lalu ubah y sebesar 80.',
    ],
    async evaluate(workspace) {
      const base = Blockly.serialization.workspaces.save(workspace);
      const types = getBlockTypes(workspace);
      const res = await runHeadlessState(base);
      const st = res.stage?.finalState;
      const usedSpriteMotion =
        types.has('sprite_move') || types.has('sprite_turn') || types.has('sprite_change_xy');
      const atTarget = st ? Math.hypot(st.x - 120, st.y - 80) <= 12 : false;
      const cases = [
        {
          label: 'Memakai blok gerak khusus Sprite',
          passed: usedSpriteMotion,
          expected: 'Ada blok sprite move / turn / change x|y',
          actual: usedSpriteMotion ? 'Memakai blok gerak Sprite' : 'Belum memakai blok gerak Sprite',
          hint: 'Ambil blok gerak maju, putar, atau ubah posisi dari kategori Sprite.',
        },
        {
          label: 'Mencapai titik tujuan (120, 80) tanpa garis pena',
          passed: atTarget && (st?.lines?.length || 0) === 0,
          expected: '(120, 80), 0 garis',
          actual: st ? `(${Math.round(st.x)}, ${Math.round(st.y)}), ${st.lines.length} garis` : '-',
          hint: 'Pastikan sprite sampai dekat (120, 80) dan tidak mengaktifkan pen down.',
        },
      ];
      const passed = cases.filter((c) => c.passed).length;
      return {
        passed,
        total: cases.length,
        summary: passed === cases.length ? 'Navigasi sprite kota tepat tujuan!' : 'Periksa rute gerak atau koordinat tujuan.',
        cases,
      };
    },
  },
};

export function getChallengeForPreset(presetId) {
  return presetId ? CHALLENGES[presetId] || null : null;
}

export async function runChallengeCheck(challengeId, workspace) {
  const ch = CHALLENGES[challengeId];
  if (!ch || !workspace) return null;
  return ch.evaluate(workspace);
}
