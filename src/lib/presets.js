const block = (type, rest = {}) => ({ type, ...rest });
const val = (b) => ({ block: b });
const num = (n) => val(block('math_number', { fields: { NUM: n } }));
const str = (s) => val(block('text', { fields: { TEXT: s } }));
const get = (id) => val(block('variables_get', { fields: { VAR: { id } } }));
const set = (id, v) => block('variables_set', { fields: { VAR: { id } }, inputs: { VALUE: v } });
const chain = (list) => list.reduceRight((next, b) => (next ? { ...b, next: val(next) } : b), null);

export const PRESETS = [
  {
    id: 'empty',
    title: 'Kanvas Kosong',
    tag: 'Bebas',
    desc: 'Mulai dari ruang kerja kosong untuk membuat program kreasi sendiri.',
    state: { variables: [], blocks: { blocks: [] } },
  },
  {
    id: 'hello_while',
    title: 'Hello World (Repeat While)',
    tag: 'Dasar · Pengenalan Loop',
    desc: 'Mengulang cetak "Hello World!" 3 kali menggunakan set Count to 1 dan repeat while Count <= 3.',
    state: {
      variables: ['Count'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            ...chain([
              set('Count', num(1)),
              block('controls_whileUntil', {
                fields: { MODE: 'WHILE' },
                inputs: {
                  BOOL: val(
                    block('logic_compare', {
                      fields: { OP: 'LTE' },
                      inputs: { A: get('Count'), B: num(3) },
                    })
                  ),
                  DO: val(
                    chain([
                      block('text_print', { inputs: { TEXT: str('Hello World!') } }),
                      set(
                        'Count',
                        val(
                          block('math_arithmetic', {
                            fields: { OP: 'ADD' },
                            inputs: { A: get('Count'), B: num(1) },
                          })
                        )
                      ),
                    ])
                  ),
                },
              }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'kkm',
    title: 'Hitung Nilai di Bawah KKM',
    tag: 'Logika · Daftar & Loop',
    desc: 'Menghitung banyaknya siswa yang nilainya belum tuntas (x <= KKM) dari daftar nilaiBhs.',
    state: {
      variables: ['N', 'KKM', 'nilaiBhs', 'bawahKKM', 'i', 'x'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            ...chain([
              set('N', num(5)),
              set('KKM', num(60)),
              set(
                'nilaiBhs',
                val(
                  block('lists_create_with', {
                    extraState: { itemCount: 5 },
                    inputs: {
                      ADD0: num(50),
                      ADD1: num(66),
                      ADD2: num(78),
                      ADD3: num(54),
                      ADD4: num(82),
                    },
                  })
                )
              ),
              set('bawahKKM', num(0)),
              block('controls_for', {
                fields: { VAR: { id: 'i' } },
                inputs: {
                  FROM: num(1),
                  TO: get('N'),
                  BY: num(1),
                  DO: val(
                    chain([
                      set(
                        'x',
                        val(
                          block('lists_getIndex', {
                            fields: { MODE: 'GET', WHERE: 'FROM_START' },
                            inputs: { VALUE: get('nilaiBhs'), AT: get('i') },
                          })
                        )
                      ),
                      block('controls_if', {
                        inputs: {
                          IF0: val(block('logic_compare', { fields: { OP: 'LTE' }, inputs: { A: get('x'), B: get('KKM') } })),
                          DO0: val(block('math_change', { fields: { VAR: { id: 'bawahKKM' } }, inputs: { DELTA: num(1) } })),
                        },
                      }),
                    ])
                  ),
                },
              }),
              block('text_print', { inputs: { TEXT: get('bawahKKM') } }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'f1',
    title: 'Fungsi Kuadrat F1 & utama',
    tag: 'Fungsi · Parameter & Return',
    desc: 'Membuat modul fungsi F1(a, b, c, x) = ax² + bx + c dan memanggilnya dari modul utama.',
    state: {
      variables: ['a', 'b', 'c', 'x', 'ax2', 'bx', 'fx'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            type: 'procedures_defreturn',
            x: 24,
            y: 24,
            extraState: { params: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'x' }] },
            fields: { NAME: 'F1' },
            inputs: {
              STACK: val(
                chain([
                  set(
                    'ax2',
                    val(
                      block('math_arithmetic', {
                        fields: { OP: 'MULTIPLY' },
                        inputs: {
                          A: get('a'),
                          B: val(block('math_arithmetic', { fields: { OP: 'MULTIPLY' }, inputs: { A: get('x'), B: get('x') } })),
                        },
                      })
                    )
                  ),
                  set('bx', val(block('math_arithmetic', { fields: { OP: 'MULTIPLY' }, inputs: { A: get('b'), B: get('x') } }))),
                  set(
                    'fx',
                    val(
                      block('math_arithmetic', {
                        fields: { OP: 'ADD' },
                        inputs: {
                          A: val(block('math_arithmetic', { fields: { OP: 'ADD' }, inputs: { A: get('ax2'), B: get('bx') } })),
                          B: get('c'),
                        },
                      })
                    )
                  ),
                ])
              ),
              RETURN: get('fx'),
            },
          },
          {
            type: 'procedures_defnoreturn',
            x: 24,
            y: 290,
            fields: { NAME: 'utama' },
            inputs: {
              STACK: val(
                chain([
                  set(
                    'fx',
                    val(
                      block('procedures_callreturn', {
                        extraState: { name: 'F1', params: ['a', 'b', 'c', 'x'] },
                        inputs: { ARG0: num(2), ARG1: num(3), ARG2: num(5), ARG3: num(2) },
                      })
                    )
                  ),
                  block('text_print', { inputs: { TEXT: get('fx') } }),
                ])
              ),
            },
          },
          {
            type: 'procedures_callnoreturn',
            x: 24,
            y: 520,
            extraState: { name: 'utama', params: [] },
          },
        ],
      },
    },
  },
  {
    id: 'bakteri',
    title: 'Koloni Bakteri (Hari ke-10)',
    tag: 'Fungsi · Pemodelan & Loop',
    desc: 'Menghitung pertumbuhan bakteri hari ke-10 (hasil = 276) dengan pembulatan ke bawah.',
    state: {
      variables: ['H1', 'H2', 'N', 'rasio', 'H3', 'HN'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            type: 'procedures_defreturn',
            x: 24,
            y: 24,
            extraState: { params: [{ name: 'H1' }, { name: 'H2' }] },
            fields: { NAME: 'hitungH3' },
            inputs: {
              STACK: val(
                chain([
                  set('rasio', val(block('math_arithmetic', { fields: { OP: 'DIVIDE' }, inputs: { A: get('H2'), B: get('H1') } }))),
                  set(
                    'H3',
                    val(
                      block('math_round', {
                        fields: { OP: 'ROUNDDOWN' },
                        inputs: {
                          NUM: val(block('math_arithmetic', { fields: { OP: 'MULTIPLY' }, inputs: { A: get('H2'), B: get('rasio') } })),
                        },
                      })
                    )
                  ),
                ])
              ),
              RETURN: get('H3'),
            },
          },
          {
            type: 'procedures_defreturn',
            x: 24,
            y: 235,
            extraState: { params: [{ name: 'H1' }, { name: 'H2' }, { name: 'N' }] },
            fields: { NAME: 'hitungNHari' },
            inputs: {
              STACK: val(
                block('controls_repeat_ext', {
                  inputs: {
                    TIMES: val(block('math_arithmetic', { fields: { OP: 'MINUS' }, inputs: { A: get('N'), B: num(2) } })),
                    DO: val(
                      chain([
                        set(
                          'HN',
                          val(
                            block('procedures_callreturn', {
                              extraState: { name: 'hitungH3', params: ['H1', 'H2'] },
                              inputs: { ARG0: get('H1'), ARG1: get('H2') },
                            })
                          )
                        ),
                        set('H1', get('H2')),
                        set('H2', get('HN')),
                      ])
                    ),
                  },
                })
              ),
              RETURN: get('HN'),
            },
          },
          {
            ...chain([
              set('H1', num(8)),
              set('H2', num(12)),
              set('N', num(10)),
              set(
                'HN',
                val(
                  block('procedures_callreturn', {
                    extraState: { name: 'hitungNHari', params: ['H1', 'H2', 'N'] },
                    inputs: { ARG0: get('H1'), ARG1: get('H2'), ARG2: get('N') },
                  })
                )
              ),
              block('text_print', { inputs: { TEXT: get('HN') } }),
            ]),
            x: 24,
            y: 560,
          },
        ],
      },
    },
  },
  {
    id: 'loop_mod',
    title: 'Perulangan & Sisa Bagi (Mod)',
    tag: 'Dasar · Cocok untuk Pemula',
    desc: 'Menghitung kelipatan dan mencetak bilangan genap dari 1 sampai 10 menggunakan remainder.',
    state: {
      variables: ['i'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            ...chain([
              block('text_print', { inputs: { TEXT: str('Bilangan genap 1..10:') } }),
              block('controls_for', {
                fields: { VAR: { id: 'i' } },
                inputs: {
                  FROM: num(1),
                  TO: num(10),
                  BY: num(1),
                  DO: val(
                    block('controls_if', {
                      inputs: {
                        IF0: val(
                          block('logic_compare', {
                            fields: { OP: 'EQ' },
                            inputs: {
                              A: val(block('math_modulo', { inputs: { DIVIDEND: get('i'), DIVISOR: num(2) } })),
                              B: num(0),
                            },
                          })
                        ),
                        DO0: val(block('text_print', { inputs: { TEXT: get('i') } })),
                      },
                    })
                  ),
                },
              }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'draw_star',
    title: 'Draw: Bintang & Geometri (Turtle)',
    tag: 'Visual · Blockly Turtle',
    desc: 'Menggambar bintang 5 sudut menggunakan blok Draw (moveForward, turnRight, pen) di dalam perulangan repeat.',
    state: {
      variables: [],
      blocks: {
        blocks: [
          {
            ...chain([
              block('sprite_choose', { fields: { SPRITE: 'turtle' } }),
              block('sprite_bg', { fields: { BG: 'plain' } }),
              block('turtle_pen', { fields: { STATE: 'UP' } }),
              block('sprite_goto', { inputs: { X: num(-70), Y: num(20) } }),
              block('sprite_heading', { inputs: { DEG: num(90) } }),
              block('turtle_colour', { fields: { COLOUR: '#2196f3' } }),
              block('turtle_width', { inputs: { WIDTH: num(3) } }),
              block('turtle_pen', { fields: { STATE: 'DOWN' } }),
              block('controls_repeat_ext', {
                inputs: {
                  TIMES: num(5),
                  DO: val(
                    chain([
                      block('turtle_move', { fields: { DIR: 'FORWARD' }, inputs: { DIST: num(140) } }),
                      block('turtle_turn', { fields: { DIR: 'RIGHT' }, inputs: { DEG: num(144) } }),
                    ])
                  ),
                },
              }),
              block('sprite_say', { inputs: { TEXT: str('Bintang selesai!') } }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'sprite_robot',
    title: 'Sprite: Robot Koder di Grid X-Y',
    tag: 'Visual · Panggung & Loop',
    desc: 'Menggerakkan Robot Koder mengelilingi koordinat grid sambil menghitung sisi dan berbicara di tiap sudut.',
    state: {
      variables: ['i'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            ...chain([
              block('sprite_bg', { fields: { BG: 'grid' } }),
              block('sprite_choose', { fields: { SPRITE: 'robot' } }),
              block('turtle_pen', { fields: { STATE: 'UP' } }),
              block('sprite_goto', { inputs: { X: num(-80), Y: num(-80) } }),
              block('sprite_heading', { inputs: { DEG: num(0) } }),
              block('turtle_colour', { fields: { COLOUR: '#10b981' } }),
              block('turtle_width', { inputs: { WIDTH: num(4) } }),
              block('turtle_pen', { fields: { STATE: 'DOWN' } }),
              block('sprite_say', { inputs: { TEXT: str('Mulai keliling!') } }),
              block('controls_for', {
                fields: { VAR: { id: 'i' } },
                inputs: {
                  FROM: num(1),
                  TO: num(4),
                  BY: num(1),
                  DO: val(
                    chain([
                      block('turtle_move', { fields: { DIR: 'FORWARD' }, inputs: { DIST: num(160) } }),
                      block('turtle_turn', { fields: { DIR: 'RIGHT' }, inputs: { DEG: num(90) } }),
                      block('sprite_say', { inputs: { TEXT: get('i') } }),
                    ])
                  ),
                },
              }),
              block('turtle_pen', { fields: { STATE: 'UP' } }),
              block('sprite_goto', { inputs: { X: num(0), Y: num(0) } }),
              block('sprite_heading', { inputs: { DEG: num(0) } }),
              block('sprite_say', { inputs: { TEXT: str('Kembali ke (0, 0)!') } }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'draw_spiral',
    title: 'Draw: Spiral Roket dengan Variabel',
    tag: 'Visual · Variabel & Loop',
    desc: 'Menggambar pola spiral antariksa dengan mengubah variabel panjang di setiap putaran loop.',
    state: {
      variables: ['panjang'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            ...chain([
              block('sprite_bg', { fields: { BG: 'space' } }),
              block('sprite_choose', { fields: { SPRITE: 'rocket' } }),
              block('turtle_colour', { fields: { COLOUR: '#f59e0b' } }),
              block('turtle_width', { inputs: { WIDTH: num(2) } }),
              set('panjang', num(10)),
              block('controls_repeat_ext', {
                inputs: {
                  TIMES: num(24),
                  DO: val(
                    chain([
                      block('turtle_move', { fields: { DIR: 'FORWARD' }, inputs: { DIST: get('panjang') } }),
                      block('turtle_turn', { fields: { DIR: 'RIGHT' }, inputs: { DEG: num(68) } }),
                      block('math_change', { fields: { VAR: { id: 'panjang' } }, inputs: { DELTA: num(5) } }),
                    ])
                  ),
                },
              }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'draw_rainbow_text',
    title: 'Draw: Pelangi & Teks Kanvas (Turtle)',
    tag: 'Visual · Warna Acak & Print',
    desc: 'Memakai warna acak (pelangi) dalam perulangan untuk menggambar pola sinar lalu menulis teks di kanvas.',
    state: {
      variables: [],
      blocks: {
        blocks: [
          {
            ...chain([
              block('sprite_bg', { fields: { BG: 'plain' } }),
              block('sprite_choose', { fields: { SPRITE: 'turtle' } }),
              block('turtle_width', { inputs: { WIDTH: num(3) } }),
              block('controls_repeat_ext', {
                inputs: {
                  TIMES: num(18),
                  DO: val(
                    chain([
                      block('turtle_colour', { fields: { COLOUR: 'RANDOM' } }),
                      block('turtle_move', { fields: { DIR: 'FORWARD' }, inputs: { DIST: num(95) } }),
                      block('turtle_move', { fields: { DIR: 'BACKWARD' }, inputs: { DIST: num(95) } }),
                      block('turtle_turn', { fields: { DIR: 'RIGHT' }, inputs: { DEG: num(20) } }),
                    ])
                  ),
                },
              }),
              block('turtle_pen', { fields: { STATE: 'UP' } }),
              block('sprite_goto', { inputs: { X: num(0), Y: num(-130) } }),
              block('sprite_heading', { inputs: { DEG: num(0) } }),
              block('turtle_colour', { fields: { COLOUR: '#111827' } }),
              block('turtle_print', { fields: { SIZE: '24' }, inputs: { TEXT: str('Blockly Studio!') } }),
              block('sprite_visibility', { fields: { VIS: 'HIDE' } }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'sprite_bounce_sensor',
    title: 'Sprite: Sensor Pantul & Target (If)',
    tag: 'Visual · Logika & Sensor',
    desc: 'Menggunakan blok if dengan sensor tepi panggung (touching edge?), pantulan tepi, dan efek suara.',
    state: {
      variables: [],
      blocks: {
        blocks: [
          {
            ...chain([
              block('sprite_bg', { fields: { BG: 'target' } }),
              block('sprite_choose', { fields: { SPRITE: 'bird' } }),
              block('turtle_pen', { fields: { STATE: 'DOWN' } }),
              block('turtle_colour', { fields: { COLOUR: '#2196f3' } }),
              block('sprite_heading', { inputs: { DEG: num(52) } }),
              block('controls_repeat_ext', {
                inputs: {
                  TIMES: num(22),
                  DO: val(
                    chain([
                      block('turtle_move', { fields: { DIR: 'FORWARD' }, inputs: { DIST: num(36) } }),
                      block('controls_if', {
                        inputs: {
                          IF0: val(block('sprite_sensor', { fields: { SENSOR: 'EDGE' } })),
                          DO0: val(
                            chain([
                              block('sprite_bounce'),
                              block('sound_effect', { fields: { FX: 'bump' } }),
                            ])
                          ),
                        },
                      }),
                      block('controls_if', {
                        inputs: {
                          IF0: val(block('sprite_sensor', { fields: { SENSOR: 'TARGET' } })),
                          DO0: val(
                            chain([
                              block('sound_effect', { fields: { FX: 'win' } }),
                              block('sprite_say', { inputs: { TEXT: str('Kena target!') } }),
                            ])
                          ),
                        },
                      }),
                    ])
                  ),
                },
              }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'music_melody_fn',
    title: 'Sound: Melodi Lagu dengan Function',
    tag: 'Musik · Prosedur & Nada',
    desc: 'Mempraktikkan konsep Function/Procedure untuk mengulang pola melodi nada C4–G4 (seperti Blockly Games Music).',
    state: {
      variables: [],
      blocks: {
        blocks: [
          {
            type: 'procedures_defnoreturn',
            x: 24,
            y: 24,
            fields: { NAME: 'polaNada' },
            inputs: {
              STACK: val(
                chain([
                  block('sound_note', { fields: { NOTE: 'C4' }, inputs: { DUR: num(0.2) } }),
                  block('sound_note', { fields: { NOTE: 'D4' }, inputs: { DUR: num(0.2) } }),
                  block('sound_note', { fields: { NOTE: 'E4' }, inputs: { DUR: num(0.2) } }),
                  block('sound_note', { fields: { NOTE: 'C4' }, inputs: { DUR: num(0.25) } }),
                  block('sound_rest', { inputs: { DUR: num(0.1) } }),
                ])
              ),
            },
          },
          {
            ...chain([
              block('sprite_choose', { fields: { SPRITE: 'robot' } }),
              block('sprite_say', { inputs: { TEXT: str('Mainkan nada!') } }),
              block('controls_repeat_ext', {
                inputs: {
                  TIMES: num(2),
                  DO: val(
                    chain([
                      block('procedures_callnoreturn', { extraState: { name: 'polaNada', params: [] } }),
                      block('turtle_turn', { fields: { DIR: 'RIGHT' }, inputs: { DEG: num(45) } }),
                    ])
                  ),
                },
              }),
              block('sound_effect', { fields: { FX: 'win' } }),
              block('sprite_say', { inputs: { TEXT: str('Selesai!') } }),
            ]),
            x: 24,
            y: 240,
          },
        ],
      },
    },
  },
  {
    id: 'kkm_debug',
    title: 'Latihan Debug: Perbaiki Hitung KKM',
    tag: 'Latihan · Debug Logika',
    desc: 'Program ini masih keliru saat nilai tepat sama dengan KKM atau saat KKM berubah. Temukan dan perbaiki kesalahannya!',
    state: {
      variables: ['N', 'KKM', 'nilaiBhs', 'bawahKKM', 'i', 'x'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            ...chain([
              set('N', num(5)),
              set('KKM', num(60)),
              set(
                'nilaiBhs',
                val(
                  block('lists_create_with', {
                    extraState: { itemCount: 5 },
                    inputs: {
                      ADD0: num(50),
                      ADD1: num(60),
                      ADD2: num(78),
                      ADD3: num(54),
                      ADD4: num(82),
                    },
                  })
                )
              ),
              set('bawahKKM', num(0)),
              block('controls_for', {
                fields: { VAR: { id: 'i' } },
                inputs: {
                  FROM: num(1),
                  TO: get('N'),
                  BY: num(1),
                  DO: val(
                    chain([
                      set(
                        'x',
                        val(
                          block('lists_getIndex', {
                            fields: { MODE: 'GET', WHERE: 'FROM_START' },
                            inputs: { VALUE: get('nilaiBhs'), AT: get('i') },
                          })
                        )
                      ),
                      block('controls_if', {
                        inputs: {
                          IF0: val(block('logic_compare', { fields: { OP: 'LT' }, inputs: { A: get('x'), B: num(60) } })),
                          DO0: val(block('math_change', { fields: { VAR: { id: 'bawahKKM' } }, inputs: { DELTA: num(1) } })),
                        },
                      }),
                    ])
                  ),
                },
              }),
              block('text_print', { inputs: { TEXT: get('bawahKKM') } }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'f1_debug',
    title: 'Latihan Debug: Perbaiki Fungsi F1',
    tag: 'Latihan · Debug Fungsi',
    desc: 'Fungsi F1(a, b, c, x) = ax² + bx + c masih salah menghitung suku ax². Perbaiki rumusnya lalu cek dengan Uji Kasus!',
    state: {
      variables: ['a', 'b', 'c', 'x', 'ax2', 'bx', 'fx'].map((v) => ({ name: v, id: v })),
      blocks: {
        blocks: [
          {
            type: 'procedures_defreturn',
            x: 24,
            y: 24,
            extraState: { params: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'x' }] },
            fields: { NAME: 'F1' },
            inputs: {
              STACK: val(
                chain([
                  set(
                    'ax2',
                    val(
                      block('math_arithmetic', {
                        fields: { OP: 'MULTIPLY' },
                        inputs: { A: get('a'), B: get('x') },
                      })
                    )
                  ),
                  set('bx', val(block('math_arithmetic', { fields: { OP: 'MULTIPLY' }, inputs: { A: get('b'), B: get('x') } }))),
                  set(
                    'fx',
                    val(
                      block('math_arithmetic', {
                        fields: { OP: 'ADD' },
                        inputs: {
                          A: val(block('math_arithmetic', { fields: { OP: 'ADD' }, inputs: { A: get('ax2'), B: get('bx') } })),
                          B: get('c'),
                        },
                      })
                    )
                  ),
                ])
              ),
              RETURN: get('fx'),
            },
          },
          {
            type: 'procedures_defnoreturn',
            x: 24,
            y: 280,
            fields: { NAME: 'utama' },
            inputs: {
              STACK: val(
                chain([
                  set(
                    'fx',
                    val(
                      block('procedures_callreturn', {
                        extraState: { name: 'F1', params: ['a', 'b', 'c', 'x'] },
                        inputs: { ARG0: num(2), ARG1: num(3), ARG2: num(5), ARG3: num(2) },
                      })
                    )
                  ),
                  block('text_print', { inputs: { TEXT: get('fx') } }),
                ])
              ),
            },
          },
          {
            type: 'procedures_callnoreturn',
            x: 24,
            y: 500,
            extraState: { name: 'utama', params: [] },
          },
        ],
      },
    },
  },
  {
    id: 'draw_hexagon',
    title: 'Latihan Modifikasi: Persegi → Segi-6',
    tag: 'Latihan · Eksperimen Sudut',
    desc: 'Kode awal menggambar persegi (4 sisi, 90°). Ubah jumlah ulangan dan sudut putar (360° ÷ 6) agar membentuk segi-6 tertutup!',
    state: {
      variables: [],
      blocks: {
        blocks: [
          {
            ...chain([
              block('sprite_bg', { fields: { BG: 'plain' } }),
              block('sprite_choose', { fields: { SPRITE: 'turtle' } }),
              block('turtle_pen', { fields: { STATE: 'UP' } }),
              block('sprite_goto', { inputs: { X: num(-35), Y: num(-55) } }),
              block('sprite_heading', { inputs: { DEG: num(0) } }),
              block('turtle_colour', { fields: { COLOUR: '#10b981' } }),
              block('turtle_width', { inputs: { WIDTH: num(3) } }),
              block('turtle_pen', { fields: { STATE: 'DOWN' } }),
              block('controls_repeat_ext', {
                inputs: {
                  TIMES: num(4),
                  DO: val(
                    chain([
                      block('turtle_move', { fields: { DIR: 'FORWARD' }, inputs: { DIST: num(75) } }),
                      block('turtle_turn', { fields: { DIR: 'RIGHT' }, inputs: { DEG: num(90) } }),
                    ])
                  ),
                },
              }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
  {
    id: 'sprite_city_route',
    title: 'Sprite: Navigasi Jalan Peta Kota',
    tag: 'Visual · Gerak Sprite',
    desc: 'Menggerakkan Mobil Riset menyusuri jalan kota memakai blok gerak khusus Sprite (tanpa mencoret garis pena).',
    state: {
      variables: [],
      blocks: {
        blocks: [
          {
            ...chain([
              block('sprite_bg', { fields: { BG: 'city' } }),
              block('sprite_choose', { fields: { SPRITE: 'rover' } }),
              block('sprite_goto', { inputs: { X: num(0), Y: num(-120) } }),
              block('sprite_heading', { inputs: { DEG: num(0) } }),
              block('sprite_say', { inputs: { TEXT: str('Mulai jalan!') } }),
              block('sprite_move', { fields: { DIR: 'FORWARD' }, inputs: { DIST: num(120) } }),
              block('sprite_turn', { fields: { DIR: 'RIGHT' }, inputs: { DEG: num(90) } }),
              block('sprite_move', { fields: { DIR: 'FORWARD' }, inputs: { DIST: num(120) } }),
              block('sprite_change_xy', { fields: { AXIS: 'Y' }, inputs: { DELTA: num(80) } }),
              block('sprite_say', { inputs: { TEXT: str('Sampai di tujuan!') } }),
            ]),
            x: 24,
            y: 24,
          },
        ],
      },
    },
  },
];
