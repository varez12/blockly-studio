import * as Blockly from 'blockly/core';
import { javascriptGenerator, Order as JsOrder } from 'blockly/javascript';
import { pythonGenerator, Order as PyOrder } from 'blockly/python';
import { playInstrumentNote } from './soundEngine';

/** Katalog 8 hewan untuk modul Puzzle (termasuk Cat, Duck, Bee, Snail seperti Blockly Games asli + 4 tambahan; dipilih 4 acak tiap sesi). */
export const PUZZLE_ANIMALS = [
  {
    id: 'cat',
    nameId: 'Kucing',
    nameEn: 'Cat',
    legs: '4',
    colour: '#b45309',
    traits: [
      { id: 'cat_fur', idLabel: 'Berbulu halus', enLabel: 'Fur' },
      { id: 'cat_whiskers', idLabel: 'Berkumis panjang', enLabel: 'Whiskers' },
    ],
    img: './stage-assets/organisms/cat.png',
  },
  {
    id: 'duck',
    nameId: 'Bebek',
    nameEn: 'Duck',
    legs: '2',
    colour: '#0277bd',
    traits: [
      { id: 'duck_feathers', idLabel: 'Berbulu unggas', enLabel: 'Feathers' },
      { id: 'duck_beak', idLabel: 'Berparuh pipih', enLabel: 'Beak' },
    ],
    img: './stage-assets/organisms/duck.png',
  },
  {
    id: 'bee',
    nameId: 'Lebah',
    nameEn: 'Bee',
    legs: '6',
    colour: '#c2410c',
    traits: [
      { id: 'bee_honey', idLabel: 'Penghasil madu', enLabel: 'Honey' },
      { id: 'bee_stinger', idLabel: 'Bersengat', enLabel: 'Stinger' },
    ],
    img: './stage-assets/organisms/bee.png',
  },
  {
    id: 'snail',
    nameId: 'Siput',
    nameEn: 'Snail',
    legs: '0',
    colour: '#047857',
    traits: [
      { id: 'snail_shell', idLabel: 'Bercangkang spiral', enLabel: 'Shell' },
      { id: 'snail_slime', idLabel: 'Berlendir', enLabel: 'Slime' },
    ],
    img: './stage-assets/organisms/snail.png',
  },
  {
    id: 'spider',
    nameId: 'Laba-laba',
    nameEn: 'Spider',
    legs: '8',
    colour: '#6d28d9',
    traits: [
      { id: 'spider_web', idLabel: 'Membuat jaring', enLabel: 'Spins webs' },
      { id: 'spider_eyes', idLabel: 'Delapan mata', enLabel: 'Eight eyes' },
    ],
    img: './stage-assets/organisms/spider.png',
  },
  {
    id: 'fish',
    nameId: 'Ikan',
    nameEn: 'Fish',
    legs: '0',
    colour: '#00838f',
    traits: [
      { id: 'fish_gills', idLabel: 'Bernapas insang', enLabel: 'Has gills' },
      { id: 'fish_fins', idLabel: 'Memiliki sirip', enLabel: 'Has fins' },
    ],
    img: './stage-assets/organisms/fish.png',
  },
  {
    id: 'turtle',
    nameId: 'Kura-kura',
    nameEn: 'Turtle',
    legs: '4',
    colour: '#2e7d32',
    traits: [
      { id: 'turtle_shell', idLabel: 'Tempurung keras', enLabel: 'Hard shell' },
      { id: 'turtle_amphib', idLabel: 'Darat & air', enLabel: 'Land & water' },
    ],
    img: './stage-assets/sprites/turtle.png',
  },
  {
    id: 'bird',
    nameId: 'Burung',
    nameEn: 'Bird',
    legs: '2',
    colour: '#c2185b',
    traits: [
      { id: 'bird_wings', idLabel: 'Bersayap terbang', enLabel: 'Wings' },
      { id: 'bird_egg', idLabel: 'Bertelur di sarang', enLabel: 'Lays eggs' },
    ],
    img: './stage-assets/sprites/bird.png',
  },
];

export const BIRD_ANGLES = [
  ['0° →', '0'],
  ['15° ↗', '15'],
  ['30° ↗', '30'],
  ['45° ↗', '45'],
  ['60° ↗', '60'],
  ['75° ↗', '75'],
  ['90° ↑', '90'],
  ['105° ↖', '105'],
  ['120° ↖', '120'],
  ['135° ↖', '135'],
  ['150° ↖', '150'],
  ['165° ↖', '165'],
  ['180° ←', '180'],
  ['195° ↙', '195'],
  ['210° ↙', '210'],
  ['225° ↙', '225'],
  ['240° ↙', '240'],
  ['255° ↙', '255'],
  ['270° ↓', '270'],
  ['285° ↘', '285'],
  ['300° ↘', '300'],
  ['315° ↘', '315'],
  ['330° ↘', '330'],
  ['345° ↘', '345'],
];

const MOVIE_COLOUR_GRID = [
  '#ff0000',
  '#ffcc33',
  '#ffff00',
  '#009900',
  '#3333ff',
  '#cc33cc',
  '#ffffff',
  '#999999',
  '#000000',
];

class FieldSwatchColour extends Blockly.Field {
  constructor(value = '#ff0000') {
    super(value);
    this.SERIALIZABLE = true;
    this.swatchEl_ = null;
  }

  initView() {
    this.size_ = new Blockly.utils.Size(28, 18);
    const colour = this.getValue() || '#ff0000';
    this.swatchEl_ = Blockly.utils.dom.createSvgElement(
      Blockly.utils.Svg.RECT,
      {
        class: 'blocklyColourSwatch',
        width: 28,
        height: 18,
        rx: 4,
        ry: 4,
        x: 0,
        y: 0,
        fill: colour,
        stroke: 'rgba(15, 23, 42, 0.32)',
        'stroke-width': 1,
      },
      this.getSvgRoot()
    );
    this.swatchEl_.style.fill = colour;
    this.swatchEl_.style.fillOpacity = '1';
  }

  doClassValidation_(newValue) {
    if (typeof newValue === 'string' && /^#[0-9a-f]{6}$/i.test(newValue.trim())) {
      return newValue.trim().toLowerCase();
    }
    return null;
  }

  doValueUpdate_(newValue) {
    super.doValueUpdate_(newValue);
    if (this.swatchEl_) {
      const colour = this.value_ || '#ff0000';
      this.swatchEl_.setAttribute('fill', colour);
      this.swatchEl_.style.fill = colour;
      this.swatchEl_.style.fillOpacity = '1';
    }
  }

  render_() {
    this.size_.width = 28;
    this.size_.height = 18;
    if (this.swatchEl_) {
      const colour = this.getValue() || '#ff0000';
      this.swatchEl_.setAttribute('fill', colour);
      this.swatchEl_.style.fill = colour;
      this.swatchEl_.style.fillOpacity = '1';
    }
  }

  updateSize_() {
    this.size_.width = 28;
    this.size_.height = 18;
  }

  showEditor_() {
    Blockly.DropDownDiv.hideIfOwner(this, true);
    const content = Blockly.DropDownDiv.getContentDiv();
    content.innerHTML = '';
    const grid = document.createElement('div');
    grid.className = 'bs-colour-grid';
    for (const hex of MOVIE_COLOUR_GRID) {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = `bs-colour-cell ${this.getValue() === hex ? 'on' : ''}`;
      cell.style.backgroundColor = hex;
      cell.title = hex;
      cell.setAttribute('aria-label', `Pilih warna ${hex}`);
      cell.addEventListener('click', (e) => {
        e.preventDefault();
        this.setValue(hex);
        Blockly.DropDownDiv.hideIfOwner(this);
      });
      grid.appendChild(cell);
    }
    content.appendChild(grid);
    Blockly.DropDownDiv.setColour('#ffffff', '#cbd5e1');
    Blockly.DropDownDiv.showPositionedByField(this, () => {
      content.innerHTML = '';
    });
  }
}

const ALL_TRAITS = PUZZLE_ANIMALS.flatMap((item) =>
  item.traits.map((t) => ({ ...t, itemId: item.id, colour: item.colour }))
);

// Diatonic notes ordered from top of staff picker down to bottom (covers Blockly Games C3-A4 & motifs G3-C5)
const MUSIC_PICKER_NOTES = [
  { pitch: 'C5', sol: "Do'" },
  { pitch: 'B4', sol: 'Si' },
  { pitch: 'A4', sol: 'La' },
  { pitch: 'G4', sol: 'Sol' },
  { pitch: 'F4', sol: 'Fa' },
  { pitch: 'E4', sol: 'Mi' },
  { pitch: 'D4', sol: 'Re' },
  { pitch: 'C4', sol: 'Do' },
  { pitch: 'B3', sol: 'Si₃' },
  { pitch: 'A3', sol: 'La₃' },
  { pitch: 'G3', sol: 'Sol₃' },
  { pitch: 'F3', sol: 'Fa₃' },
  { pitch: 'E3', sol: 'Mi₃' },
  { pitch: 'D3', sol: 'Re₃' },
  { pitch: 'C3', sol: 'Do₃' },
];
const MUSIC_PICKER_SET = new Set(MUSIC_PICKER_NOTES.map((n) => n.pitch));

function svgToDataUri(svgMarkup) {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgMarkup)}`;
}

function makeNoteDurationOption(durStr, fracLabel) {
  const stem =
    durStr === '1'
      ? ''
      : '<line x1="12" y1="13" x2="12" y2="2.5" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round"/>';
  const flags =
    durStr === '0.125'
      ? '<path d="M12 2.5 C15.2 4.3 15.8 7 14.3 9.2" fill="none" stroke="#0f172a" stroke-width="1.45" stroke-linecap="round"/>'
      : durStr === '0.0625'
        ? '<path d="M12 2.5 C15.2 4.1 15.8 6.4 14.3 8.4 M12 5.6 C15.2 7.2 15.8 9.5 14.3 11.4" fill="none" stroke="#0f172a" stroke-width="1.35" stroke-linecap="round"/>'
        : '';
  const hollow = durStr === '1' || durStr === '0.5';
  const head = hollow
    ? '<ellipse cx="8" cy="13.5" rx="4.2" ry="2.9" transform="rotate(-20 8 13.5)" fill="none" stroke="#0f172a" stroke-width="1.55"/>'
    : '<ellipse cx="8" cy="13.5" rx="4.2" ry="2.9" transform="rotate(-20 8 13.5)" fill="#0f172a"/>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="18" viewBox="0 0 40 18">${head}${stem}${flags}<text x="17" y="13" font-family="system-ui,Segoe UI,sans-serif" font-size="9.5" font-weight="700" fill="#334155">${fracLabel}</text></svg>`;
  return [{ src: svgToDataUri(svg), width: 40, height: 18, alt: fracLabel }, durStr];
}

function makeRestDurationOption(durStr, fracLabel) {
  let glyph = '';
  if (durStr === '1' || durStr === '2') {
    glyph =
      '<line x1="2" y1="6.5" x2="15" y2="6.5" stroke="#64748b" stroke-width="1"/><rect x="4" y="6.5" width="9" height="4" fill="#0f172a"/>';
  } else if (durStr === '0.5') {
    glyph =
      '<line x1="2" y1="11.5" x2="15" y2="11.5" stroke="#64748b" stroke-width="1"/><rect x="4" y="7.5" width="9" height="4" fill="#0f172a"/>';
  } else if (durStr === '0.25') {
    glyph =
      '<path d="M7.5 3 L10.5 6.8 L7 9.8 L10.5 13 C8.5 13.2 7 14.5 8.5 16" fill="none" stroke="#0f172a" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>';
  } else if (durStr === '0.125') {
    glyph =
      '<circle cx="6.5" cy="5.5" r="1.5" fill="#0f172a"/><path d="M6.8 6 C9 6.8 11 5.2 12 3.8 L8.5 15" fill="none" stroke="#0f172a" stroke-width="1.45" stroke-linecap="round"/>';
  } else {
    glyph =
      '<circle cx="6.2" cy="4.6" r="1.3" fill="#0f172a"/><circle cx="5.2" cy="8.8" r="1.3" fill="#0f172a"/><path d="M6.6 5.2 C8.8 5.8 10.6 4.4 11.6 3.2 L7.8 15.5 M5.6 9.3 C7.8 9.9 9.5 8.8 10.4 7.6" fill="none" stroke="#0f172a" stroke-width="1.35" stroke-linecap="round"/>';
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="18" viewBox="0 0 40 18">${glyph}<text x="17" y="13" font-family="system-ui,Segoe UI,sans-serif" font-size="9.5" font-weight="700" fill="#334155">${fracLabel}</text></svg>`;
  return [{ src: svgToDataUri(svg), width: 40, height: 18, alt: fracLabel }, durStr];
}

class FieldMusicNote extends Blockly.Field {
  constructor(value = 'C4') {
    super(value);
    this.SERIALIZABLE = true;
  }

  doClassValidation_(newValue) {
    if (typeof newValue !== 'string') return null;
    const up = newValue.trim().toUpperCase();
    return MUSIC_PICKER_SET.has(up) ? up : null;
  }

  showEditor_() {
    Blockly.DropDownDiv.hideIfOwner(this, true);
    const content = Blockly.DropDownDiv.getContentDiv();
    content.innerHTML = '';

    const wrap = document.createElement('div');
    wrap.className = 'bs-note-picker';
    const currentPitch = String(this.getValue() || 'C4').toUpperCase();

    const rowH = 14;
    const topPad = 12;
    const totalH = topPad * 2 + MUSIC_PICKER_NOTES.length * rowH;

    // SVG 5-line musical staff matching Blockly Games Music vertical positions:
    // F4 (index 4) sits on line 5 (top line), E3 (index 12) sits on line 1 (bottom line)
    const staffLinesIdx = [4, 6, 8, 10, 12]; // F4, D4, B3, G3, E3
    const staffLinesSvg = staffLinesIdx
      .map((idx) => {
        const y = topPad + idx * rowH + rowH / 2;
        return `<line x1="8" y1="${y}" x2="66" y2="${y}" stroke="#64748b" stroke-width="1.2"/>`;
      })
      .join('');
    // Extra ledger lines for C5 (idx 0), A4 (idx 2), C3 (idx 14)
    const ledgerSvg = [0, 2, 14]
      .map((idx) => {
        const y = topPad + idx * rowH + rowH / 2;
        return `<line x1="25" y1="${y}" x2="49" y2="${y}" stroke="#cbd5e1" stroke-width="1" stroke-dasharray="2 2"/>`;
      })
      .join('');

    const staffBg = document.createElement('div');
    staffBg.className = 'bs-note-picker-staff';
    staffBg.innerHTML = `<svg width="100%" height="${totalH}" viewBox="0 0 132 ${totalH}" aria-hidden="true">${ledgerSvg}${staffLinesSvg}</svg>`;
    wrap.appendChild(staffBg);

    const rowsEl = document.createElement('div');
    rowsEl.className = 'bs-note-picker-rows';
    rowsEl.style.paddingTop = `${topPad}px`;
    rowsEl.style.paddingBottom = `${topPad}px`;

    for (const item of MUSIC_PICKER_NOTES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      const isSelected = currentPitch === item.pitch;
      btn.className = `bs-note-picker-row ${isSelected ? 'on' : ''}`;
      btn.style.height = `${rowH}px`;
      btn.setAttribute('aria-label', `Pilih nada ${item.pitch}`);
      btn.innerHTML = `
        <span class="bs-np-staff-col">
          ${item.pitch === 'C5' || item.pitch === 'A4' || item.pitch === 'C3' ? '<span class="bs-np-ledger"></span>' : ''}
          <span class="bs-np-dot"></span>
        </span>
        <span class="bs-np-label"><b>${item.pitch}</b> <small>${item.sol}</small></span>
      `;
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        playInstrumentNote(item.pitch, 0.24, 'piano', false);
        this.setValue(item.pitch);
        Blockly.DropDownDiv.hideIfOwner(this);
      });
      rowsEl.appendChild(btn);
    }

    wrap.appendChild(rowsEl);
    content.appendChild(wrap);
    Blockly.DropDownDiv.setColour('#ffffff', '#cbd5e1');
    Blockly.DropDownDiv.showPositionedByField(this, () => {
      content.innerHTML = '';
    });
  }
}

export function migrateLegacyMusicState(node) {
  if (!node || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map(migrateLegacyMusicState);

  const out = { ...node };
  if (out.blocks && Array.isArray(out.blocks.blocks)) {
    out.blocks = { ...out.blocks, blocks: out.blocks.blocks.map(migrateLegacyMusicState) };
    return out;
  }
  if (out.type === 'music_note' && out.fields?.PITCH && !out.inputs?.PITCH) {
    const nextFields = { ...out.fields };
    const legacyPitch = String(nextFields.PITCH || 'C4');
    delete nextFields.PITCH;
    out.fields = nextFields;
    out.inputs = {
      ...(out.inputs || {}),
      PITCH: { shadow: { type: 'music_pitch', fields: { PITCH: legacyPitch } } },
    };
  }
  if (out.next) {
    out.next = {
      ...out.next,
      ...(out.next.block ? { block: migrateLegacyMusicState(out.next.block) } : {}),
      ...(out.next.shadow ? { shadow: migrateLegacyMusicState(out.next.shadow) } : {}),
    };
  }
  if (out.inputs) {
    const nextInputs = {};
    for (const [k, v] of Object.entries(out.inputs)) {
      if (!v || typeof v !== 'object') {
        nextInputs[k] = v;
        continue;
      }
      nextInputs[k] = {
        ...v,
        ...(v.block ? { block: migrateLegacyMusicState(v.block) } : {}),
        ...(v.shadow ? { shadow: migrateLegacyMusicState(v.shadow) } : {}),
      };
    }
    out.inputs = nextInputs;
  }
  return out;
}

let gameBlocksRegistered = false;

/** Daftarkan seluruh blok & generator khusus untuk Blockly Games (Puzzle, Maze, Bird). */
export function registerGameBlocksAndGenerators(isIdLocale) {
  if (gameBlocksRegistered) return;
  gameBlocksRegistered = true;

  // ========== UNIT 1: PUZZLE HEWAN (SELARAS BLOCKLY GAMES) ==========
  Blockly.Blocks.puzzle_organism = {
    init() {
      this.orgId_ = 'cat';
      this.appendDummyInput('HEADER').appendField(
        new Blockly.FieldLabel(isIdLocale() ? 'Kucing' : 'Cat'),
        'NAME'
      );
      this.appendValueInput('PICTURE')
        .setCheck('PuzzlePicture')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'gambar :' : 'picture :');
      this.appendDummyInput()
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'jumlah kaki :' : 'legs :')
        .appendField(
          new Blockly.FieldDropdown(() => [
            [isIdLocale() ? 'pilih...' : 'choose...', '?'],
            ['0', '0'],
            ['2', '2'],
            ['4', '4'],
            ['6', '6'],
            ['8', '8'],
          ]),
          'LEGS'
        );
      this.appendStatementInput('TRAITS')
        .setCheck('PuzzleTrait')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'ciri :' : 'traits :');
      this.setInputsInline(false);
      this.setStyle('game_puzzle_org_blocks');
      this.setDeletable(false);
    },
    saveExtraState() {
      return { orgId: this.orgId_ };
    },
    loadExtraState(state) {
      this.orgId_ = state?.orgId || 'cat';
      const meta = PUZZLE_ANIMALS.find((o) => o.id === this.orgId_);
      if (meta) {
        this.setFieldValue(isIdLocale() ? meta.nameId : meta.nameEn, 'NAME');
        this.setColour(meta.colour);
      }
    },
  };

  Blockly.Blocks.puzzle_picture = {
    init() {
      this.picOrgId_ = 'cat';
      this.appendDummyInput().appendField(
        new Blockly.FieldImage(PUZZLE_ANIMALS[0].img, 54, 54, 'gambar'),
        'IMG'
      );
      this.setOutput(true, 'PuzzlePicture');
      this.setStyle('game_puzzle_pic_blocks');
      this.setDeletable(false);
    },
    saveExtraState() {
      return { orgId: this.picOrgId_ };
    },
    loadExtraState(state) {
      this.picOrgId_ = state?.orgId || 'cat';
      const meta = PUZZLE_ANIMALS.find((o) => o.id === this.picOrgId_);
      if (meta) {
        const field = this.getField('IMG');
        field?.setValue?.(meta.img);
      }
    },
  };

  Blockly.Blocks.puzzle_trait = {
    init() {
      this.traitId_ = ALL_TRAITS[0].id;
      this.appendDummyInput().appendField(
        new Blockly.FieldLabel(ALL_TRAITS[0].idLabel),
        'LABEL'
      );
      this.setPreviousStatement(true, 'PuzzleTrait');
      this.setNextStatement(true, 'PuzzleTrait');
      this.setStyle('game_puzzle_trait_blocks');
      this.setDeletable(false);
    },
    saveExtraState() {
      return { traitId: this.traitId_ };
    },
    loadExtraState(state) {
      this.traitId_ = state?.traitId || ALL_TRAITS[0].id;
      const tr = ALL_TRAITS.find((t) => t.id === this.traitId_);
      if (tr) {
        this.setFieldValue(isIdLocale() ? tr.idLabel : tr.enLabel, 'LABEL');
      }
    },
  };

  javascriptGenerator.forBlock.puzzle_organism = () => '';
  javascriptGenerator.forBlock.puzzle_picture = () => ['', JsOrder.ATOMIC];
  javascriptGenerator.forBlock.puzzle_trait = () => '';
  pythonGenerator.forBlock.puzzle_organism = () => '';
  pythonGenerator.forBlock.puzzle_picture = () => ['', PyOrder.ATOMIC];
  pythonGenerator.forBlock.puzzle_trait = () => '';

  // ========== UNIT 2: MAZE ==========
  Blockly.Blocks.maze_moveForward = {
    init() {
      this.appendDummyInput().appendField(isIdLocale() ? 'gerak maju' : 'move forward');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_motion_blocks');
    },
  };

  Blockly.Blocks.maze_turn = {
    init() {
      this.appendDummyInput()
        .appendField(isIdLocale() ? 'belok' : 'turn')
        .appendField(
          new Blockly.FieldDropdown(() =>
            isIdLocale()
              ? [
                  ['kiri ↺', 'turnLeft'],
                  ['kanan ↻', 'turnRight'],
                ]
              : [
                  ['left ↺', 'turnLeft'],
                  ['right ↻', 'turnRight'],
                ]
          ),
          'DIR'
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_motion_blocks');
    },
  };

  Blockly.Blocks.maze_forever = {
    init() {
      this.appendDummyInput().appendField(isIdLocale() ? 'ulangi sampai 🎯' : 'repeat until 🎯');
      this.appendStatementInput('DO').appendField(isIdLocale() ? 'lakukan' : 'do');
      this.setPreviousStatement(true, null);
      this.setStyle('game_loop_blocks');
    },
  };

  const makePathDropdown = () =>
    new Blockly.FieldDropdown(() =>
      isIdLocale()
        ? [
            ['jalan di depan', 'isPathForward'],
            ['jalan ke kiri ↺', 'isPathLeft'],
            ['jalan ke kanan ↻', 'isPathRight'],
          ]
        : [
            ['path ahead', 'isPathForward'],
            ['path to the left ↺', 'isPathLeft'],
            ['path to the right ↻', 'isPathRight'],
          ]
    );

  Blockly.Blocks.maze_if = {
    init() {
      this.appendDummyInput()
        .appendField(isIdLocale() ? 'jika ada' : 'if')
        .appendField(makePathDropdown(), 'DIR');
      this.appendStatementInput('DO').appendField(isIdLocale() ? 'lakukan' : 'do');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_cond_blocks');
    },
  };

  Blockly.Blocks.maze_ifElse = {
    init() {
      this.appendDummyInput()
        .appendField(isIdLocale() ? 'jika ada' : 'if')
        .appendField(makePathDropdown(), 'DIR');
      this.appendStatementInput('DO').appendField(isIdLocale() ? 'lakukan' : 'do');
      this.appendStatementInput('ELSE').appendField(isIdLocale() ? 'jika tidak' : 'else');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_cond_blocks');
    },
  };

  javascriptGenerator.forBlock.maze_moveForward = () => 'await __maze.moveForward();\n';
  javascriptGenerator.forBlock.maze_turn = (b) =>
    b.getFieldValue('DIR') === 'turnRight'
      ? 'await __maze.turnRight();\n'
      : 'await __maze.turnLeft();\n';
  javascriptGenerator.forBlock.maze_forever = (b, g) => {
    const body = g.statementToCode(b, 'DO');
    return `while (__maze.notDone()) {\n  if (--__guard < 0) throw new Error("INFINITE_LOOP");\n${body}}\n`;
  };
  javascriptGenerator.forBlock.maze_if = (b, g) => {
    const fn = b.getFieldValue('DIR') || 'isPathForward';
    const body = g.statementToCode(b, 'DO');
    return `if (__maze.${fn}()) {\n${body}}\n`;
  };
  javascriptGenerator.forBlock.maze_ifElse = (b, g) => {
    const fn = b.getFieldValue('DIR') || 'isPathForward';
    const body = g.statementToCode(b, 'DO');
    const elseBody = g.statementToCode(b, 'ELSE');
    return `if (__maze.${fn}()) {\n${body}} else {\n${elseBody}}\n`;
  };

  const pyDir = {
    isPathForward: 'path_ahead',
    isPathLeft: 'path_left',
    isPathRight: 'path_right',
  };
  pythonGenerator.forBlock.maze_moveForward = () => 'maze.move_forward()\n';
  pythonGenerator.forBlock.maze_turn = (b) =>
    b.getFieldValue('DIR') === 'turnRight' ? 'maze.turn_right()\n' : 'maze.turn_left()\n';
  pythonGenerator.forBlock.maze_forever = (b, g) =>
    `while not maze.at_goal():\n${g.statementToCode(b, 'DO') || '  pass\n'}`;
  pythonGenerator.forBlock.maze_if = (b, g) =>
    `if maze.${pyDir[b.getFieldValue('DIR')] || 'path_ahead'}():\n${g.statementToCode(b, 'DO') || '  pass\n'}`;
  pythonGenerator.forBlock.maze_ifElse = (b, g) =>
    `if maze.${pyDir[b.getFieldValue('DIR')] || 'path_ahead'}():\n${g.statementToCode(b, 'DO') || '  pass\n'}else:\n${g.statementToCode(b, 'ELSE') || '  pass\n'}`;

  // ========== UNIT 3: BIRD ==========
  Blockly.Blocks.bird_heading = {
    init() {
      this.appendDummyInput()
        .appendField(isIdLocale() ? 'arah' : 'heading')
        .appendField(new Blockly.FieldDropdown(BIRD_ANGLES), 'ANGLE');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_action_blocks');
    },
  };

  Blockly.Blocks.bird_noWorm = {
    init() {
      this.appendDummyInput().appendField(
        isIdLocale() ? 'tidak punya cacing' : 'does not have worm'
      );
      this.setOutput(true, 'Boolean');
      this.setStyle('game_sensor_blocks');
    },
  };

  Blockly.Blocks.bird_position = {
    init() {
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([
          ['x', 'getX'],
          ['y', 'getY'],
        ]),
        'PROP'
      );
      this.setOutput(true, 'Number');
      this.setStyle('game_value_blocks');
    },
  };

  Blockly.Blocks.bird_compare = {
    init() {
      this.appendValueInput('A').setCheck('Number');
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown([
          ['<', 'LT'],
          ['>', 'GT'],
        ]),
        'OP'
      );
      this.appendValueInput('B').setCheck('Number');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setStyle('game_logic_blocks');
    },
  };

  Blockly.Blocks.bird_and_or = {
    init() {
      this.appendValueInput('A').setCheck('Boolean');
      this.appendDummyInput().appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [
                ['dan', 'AND'],
                ['atau', 'OR'],
              ]
            : [
                ['and', 'AND'],
                ['or', 'OR'],
              ]
        ),
        'OP'
      );
      this.appendValueInput('B').setCheck('Boolean');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setStyle('game_logic_blocks');
    },
  };

  Blockly.Blocks.bird_if_else = {
    init() {
      this.appendValueInput('IF0').setCheck('Boolean').appendField(isIdLocale() ? 'jika' : 'if');
      this.appendStatementInput('DO0').appendField(isIdLocale() ? 'lakukan' : 'do');
      this.appendStatementInput('ELSE').appendField(isIdLocale() ? 'jika tidak' : 'else');
      this.setPreviousStatement(true, null);
      this.setStyle('game_cond_blocks');
    },
  };

  Blockly.Blocks.bird_if_elif_else = {
    init() {
      this.appendValueInput('IF0').setCheck('Boolean').appendField(isIdLocale() ? 'jika' : 'if');
      this.appendStatementInput('DO0').appendField(isIdLocale() ? 'lakukan' : 'do');
      this.appendValueInput('IF1')
        .setCheck('Boolean')
        .appendField(isIdLocale() ? 'atau jika' : 'else if');
      this.appendStatementInput('DO1').appendField(isIdLocale() ? 'lakukan' : 'do');
      this.appendStatementInput('ELSE').appendField(isIdLocale() ? 'jika tidak' : 'else');
      this.setPreviousStatement(true, null);
      this.setStyle('game_cond_blocks');
    },
  };

  javascriptGenerator.forBlock.bird_heading = (b) =>
    `__bird.heading(${Number(b.getFieldValue('ANGLE') || 0)});\n`;
  javascriptGenerator.forBlock.bird_noWorm = () => ['__bird.noWorm()', JsOrder.FUNCTION_CALL];
  javascriptGenerator.forBlock.bird_position = (b) => [
    `__bird.${b.getFieldValue('PROP') === 'getY' ? 'getY' : 'getX'}()`,
    JsOrder.FUNCTION_CALL,
  ];
  javascriptGenerator.forBlock.bird_compare = (b, g) => {
    const a = g.valueToCode(b, 'A', JsOrder.RELATIONAL) || '0';
    const valB = g.valueToCode(b, 'B', JsOrder.RELATIONAL) || '0';
    const op = b.getFieldValue('OP') === 'GT' ? '>' : '<';
    return [`(${a} ${op} ${valB})`, JsOrder.RELATIONAL];
  };
  javascriptGenerator.forBlock.bird_and_or = (b, g) => {
    const op = b.getFieldValue('OP') === 'OR' ? '||' : '&&';
    const ord = op === '||' ? JsOrder.LOGICAL_OR : JsOrder.LOGICAL_AND;
    const a = g.valueToCode(b, 'A', ord) || 'false';
    const valB = g.valueToCode(b, 'B', ord) || 'false';
    return [`(${a} ${op} ${valB})`, ord];
  };
  javascriptGenerator.forBlock.bird_if_else = (b, g) => {
    const c = g.valueToCode(b, 'IF0', JsOrder.NONE) || 'false';
    const d0 = g.statementToCode(b, 'DO0');
    const el = g.statementToCode(b, 'ELSE');
    return `if (${c}) {\n${d0}} else {\n${el}}\n`;
  };
  javascriptGenerator.forBlock.bird_if_elif_else = (b, g) => {
    const c0 = g.valueToCode(b, 'IF0', JsOrder.NONE) || 'false';
    const d0 = g.statementToCode(b, 'DO0');
    const c1 = g.valueToCode(b, 'IF1', JsOrder.NONE) || 'false';
    const d1 = g.statementToCode(b, 'DO1');
    const el = g.statementToCode(b, 'ELSE');
    return `if (${c0}) {\n${d0}} else if (${c1}) {\n${d1}} else {\n${el}}\n`;
  };

  pythonGenerator.forBlock.bird_heading = (b) =>
    `bird.heading(${Number(b.getFieldValue('ANGLE') || 0)})\n`;
  pythonGenerator.forBlock.bird_noWorm = () => ['bird.no_worm()', PyOrder.FUNCTION_CALL];
  pythonGenerator.forBlock.bird_position = (b) => [
    `bird.${b.getFieldValue('PROP') === 'getY' ? 'y' : 'x'}()`,
    PyOrder.FUNCTION_CALL,
  ];
  pythonGenerator.forBlock.bird_compare = (b, g) => {
    const a = g.valueToCode(b, 'A', PyOrder.RELATIONAL) || '0';
    const valB = g.valueToCode(b, 'B', PyOrder.RELATIONAL) || '0';
    const op = b.getFieldValue('OP') === 'GT' ? '>' : '<';
    return [`${a} ${op} ${valB}`, PyOrder.RELATIONAL];
  };
  pythonGenerator.forBlock.bird_and_or = (b, g) => {
    const op = b.getFieldValue('OP') === 'OR' ? 'or' : 'and';
    const ord = op === 'or' ? PyOrder.LOGICAL_OR : PyOrder.LOGICAL_AND;
    const a = g.valueToCode(b, 'A', ord) || 'False';
    const valB = g.valueToCode(b, 'B', ord) || 'False';
    return [`${a} ${op} ${valB}`, ord];
  };
  pythonGenerator.forBlock.bird_if_else = (b, g) => {
    const c = g.valueToCode(b, 'IF0', PyOrder.NONE) || 'False';
    return `if ${c}:\n${g.statementToCode(b, 'DO0') || '  pass\n'}else:\n${g.statementToCode(b, 'ELSE') || '  pass\n'}`;
  };
  pythonGenerator.forBlock.bird_if_elif_else = (b, g) => {
    const c0 = g.valueToCode(b, 'IF0', PyOrder.NONE) || 'False';
    const c1 = g.valueToCode(b, 'IF1', PyOrder.NONE) || 'False';
    return `if ${c0}:\n${g.statementToCode(b, 'DO0') || '  pass\n'}elif ${c1}:\n${g.statementToCode(b, 'DO1') || '  pass\n'}else:\n${g.statementToCode(b, 'ELSE') || '  pass\n'}`;
  };

  // ========== UNIT 5: MOVIE (Animasi Matematika time 0..100, selaras Blockly Games) ==========
  Blockly.Blocks.movie_circle = {
    init() {
      this.appendValueInput('X')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'lingkaran x' : 'circle x');
      this.appendValueInput('Y')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField('y');
      this.appendValueInput('R')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'jari-jari' : 'radius');
      this.setInputsInline(false);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_movie_blocks');
    },
  };

  Blockly.Blocks.movie_rect = {
    init() {
      this.appendValueInput('X')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'persegi panjang x' : 'rectangle x');
      this.appendValueInput('Y')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField('y');
      this.appendValueInput('W')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'lebar' : 'width');
      this.appendValueInput('H')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'tinggi' : 'height');
      this.setInputsInline(false);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_movie_blocks');
    },
  };

  Blockly.Blocks.movie_line = {
    init() {
      this.appendValueInput('X1')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'garis awal x' : 'line start x');
      this.appendValueInput('Y1')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'awal y' : 'start y');
      this.appendValueInput('X2')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'akhir x' : 'end x');
      this.appendValueInput('Y2')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'akhir y' : 'end y');
      this.appendValueInput('W')
        .setCheck('Number')
        .setAlign(Blockly.inputs.Align.RIGHT)
        .appendField(isIdLocale() ? 'tebal' : 'width');
      this.setInputsInline(false);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_movie_blocks');
    },
  };

  Blockly.Blocks.movie_colour = {
    init() {
      this.appendValueInput('COLOUR')
        .setCheck('Colour')
        .appendField(isIdLocale() ? 'atur warna ke' : 'set colour to');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_colour_blocks');
    },
  };

  Blockly.Blocks.movie_colour_picker = {
    init() {
      this.appendDummyInput().appendField(new FieldSwatchColour('#ff0000'), 'COLOUR');
      this.setOutput(true, 'Colour');
      this.setStyle('game_colour_blocks');
    },
  };

  Blockly.Blocks.movie_time = {
    init() {
      this.appendDummyInput().appendField(isIdLocale() ? 'waktu (0→100)' : 'time (0→100)');
      this.setOutput(true, 'Number');
      this.setStyle('game_movie_time_blocks');
    },
  };

  javascriptGenerator.forBlock.movie_circle = (b, g) => {
    const x = g.valueToCode(b, 'X', JsOrder.COMMA) || '50';
    const y = g.valueToCode(b, 'Y', JsOrder.COMMA) || '50';
    const r = g.valueToCode(b, 'R', JsOrder.COMMA) || '10';
    return `__movie.circle(${x}, ${y}, ${r});\n`;
  };
  javascriptGenerator.forBlock.movie_rect = (b, g) => {
    const x = g.valueToCode(b, 'X', JsOrder.COMMA) || '50';
    const y = g.valueToCode(b, 'Y', JsOrder.COMMA) || '50';
    const w = g.valueToCode(b, 'W', JsOrder.COMMA) || '10';
    const h = g.valueToCode(b, 'H', JsOrder.COMMA) || '10';
    return `__movie.rect(${x}, ${y}, ${w}, ${h});\n`;
  };
  javascriptGenerator.forBlock.movie_line = (b, g) => {
    const x1 = g.valueToCode(b, 'X1', JsOrder.COMMA) || '40';
    const y1 = g.valueToCode(b, 'Y1', JsOrder.COMMA) || '40';
    const x2 = g.valueToCode(b, 'X2', JsOrder.COMMA) || '60';
    const y2 = g.valueToCode(b, 'Y2', JsOrder.COMMA) || '60';
    const w = g.valueToCode(b, 'W', JsOrder.COMMA) || '1';
    return `__movie.line(${x1}, ${y1}, ${x2}, ${y2}, ${w});\n`;
  };
  javascriptGenerator.forBlock.movie_colour_picker = (b) => [
    JSON.stringify(b.getFieldValue('COLOUR') || '#ff0000'),
    JsOrder.ATOMIC,
  ];
  javascriptGenerator.forBlock.movie_colour = (b, g) => {
    const c =
      g.valueToCode(b, 'COLOUR', JsOrder.NONE) ||
      JSON.stringify(b.getFieldValue('COLOUR') || '#ff0000');
    return `__movie.colour(${c});\n`;
  };
  javascriptGenerator.forBlock.movie_time = () => ['__movie.time()', JsOrder.FUNCTION_CALL];

  pythonGenerator.forBlock.movie_circle = (b, g) =>
    `movie.circle(${g.valueToCode(b, 'X', PyOrder.NONE) || '50'}, ${g.valueToCode(b, 'Y', PyOrder.NONE) || '50'}, ${g.valueToCode(b, 'R', PyOrder.NONE) || '10'})\n`;
  pythonGenerator.forBlock.movie_rect = (b, g) =>
    `movie.rect(${g.valueToCode(b, 'X', PyOrder.NONE) || '50'}, ${g.valueToCode(b, 'Y', PyOrder.NONE) || '50'}, ${g.valueToCode(b, 'W', PyOrder.NONE) || '10'}, ${g.valueToCode(b, 'H', PyOrder.NONE) || '10'})\n`;
  pythonGenerator.forBlock.movie_line = (b, g) =>
    `movie.line(${g.valueToCode(b, 'X1', PyOrder.NONE) || '40'}, ${g.valueToCode(b, 'Y1', PyOrder.NONE) || '40'}, ${g.valueToCode(b, 'X2', PyOrder.NONE) || '60'}, ${g.valueToCode(b, 'Y2', PyOrder.NONE) || '60'}, ${g.valueToCode(b, 'W', PyOrder.NONE) || '1'})\n`;
  pythonGenerator.forBlock.movie_colour_picker = (b) => [
    JSON.stringify(b.getFieldValue('COLOUR') || '#ff0000'),
    PyOrder.ATOMIC,
  ];
  pythonGenerator.forBlock.movie_colour = (b, g) => {
    const c =
      g.valueToCode(b, 'COLOUR', PyOrder.NONE) ||
      JSON.stringify(b.getFieldValue('COLOUR') || '#ff0000');
    return `movie.colour(${c})\n`;
  };
  pythonGenerator.forBlock.movie_time = () => ['movie.time()', PyOrder.FUNCTION_CALL];

  // ========== UNIT 6: MUSIC (Selaras Blockly Games: When Clicked, Note & Pitch Picker, Rest, Instrument) ==========
  Blockly.Blocks.music_when_run = {
    init() {
      this.appendDummyInput().appendField(
        isIdLocale() ? 'saat ▶ diklik' : 'when ▶ clicked'
      );
      this.appendStatementInput('DO');
      this.setStyle('game_music_hat_blocks');
    },
  };

  Blockly.Blocks.music_pitch = {
    init() {
      this.appendDummyInput().appendField(new FieldMusicNote('C4'), 'PITCH');
      this.setOutput(true, 'MusicPitch');
      this.setStyle('game_music_pitch_blocks');
    },
  };

  Blockly.Blocks.music_note = {
    init() {
      const durDropdown = new Blockly.FieldDropdown([
        makeNoteDurationOption('1', '1/1'),
        makeNoteDurationOption('0.5', '1/2'),
        makeNoteDurationOption('0.25', '1/4'),
        makeNoteDurationOption('0.125', '1/8'),
        makeNoteDurationOption('0.0625', '1/16'),
      ]);
      durDropdown.setValue('0.25');
      this.appendDummyInput()
        .appendField(isIdLocale() ? 'mainkan' : 'play')
        .appendField(durDropdown, 'DUR');
      this.appendValueInput('PITCH')
        .setCheck('MusicPitch')
        .appendField(isIdLocale() ? 'not' : 'note');
      this.setInputsInline(true);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_music_note_blocks');
    },
  };

  Blockly.Blocks.music_rest = {
    init() {
      const restDropdown = new Blockly.FieldDropdown([
        makeRestDurationOption('1', '1/1'),
        makeRestDurationOption('0.5', '1/2'),
        makeRestDurationOption('0.25', '1/4'),
        makeRestDurationOption('0.125', '1/8'),
        makeRestDurationOption('0.0625', '1/16'),
        makeRestDurationOption('2', '2/1'),
      ]);
      restDropdown.setValue('1');
      this.appendDummyInput()
        .appendField(isIdLocale() ? 'jeda' : 'rest')
        .appendField(restDropdown, 'DUR');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_music_note_blocks');
    },
  };

  Blockly.Blocks.music_instrument = {
    init() {
      this.appendDummyInput()
        .appendField(isIdLocale() ? 'atur instrumen ke' : 'set instrument to')
        .appendField(
          new Blockly.FieldDropdown(() =>
            isIdLocale()
              ? [
                  ['Piano', 'piano'],
                  ['Suling', 'flute'],
                  ['Biola', 'violin'],
                  ['Gitar', 'guitar'],
                  ['Marimba', 'marimba'],
                  ['Terompet', 'trumpet'],
                  ['Banjo', 'banjo'],
                  ['Paduan Suara', 'choir'],
                ]
              : [
                  ['piano', 'piano'],
                  ['flute', 'flute'],
                  ['violin', 'violin'],
                  ['guitar', 'guitar'],
                  ['marimba', 'marimba'],
                  ['trumpet', 'trumpet'],
                  ['banjo', 'banjo'],
                  ['choir', 'choir'],
                ]
          ),
          'INST'
        );
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle('game_inst_blocks');
    },
  };

  javascriptGenerator.forBlock.music_when_run = (b, g) => {
    const body = g.statementToCode(b, 'DO');
    return `__music.addTrack(async (__tIdx) => {\n${body}});\n`;
  };
  javascriptGenerator.forBlock.music_pitch = (b) => [
    JSON.stringify(b.getFieldValue('PITCH') || 'C4'),
    JsOrder.ATOMIC,
  ];
  javascriptGenerator.forBlock.music_note = (b, g) => {
    const pitch = g.valueToCode(b, 'PITCH', JsOrder.NONE) || JSON.stringify(b.getFieldValue('PITCH') || 'C4');
    const dur = Number(b.getFieldValue('DUR') || 0.25);
    return `await __music.play(__tIdx, ${pitch}, ${dur});\n`;
  };
  javascriptGenerator.forBlock.music_rest = (b) => {
    const dur = Number(b.getFieldValue('DUR') || 0.25);
    return `await __music.rest(__tIdx, ${dur});\n`;
  };
  javascriptGenerator.forBlock.music_instrument = (b) =>
    `__music.instrument(__tIdx, ${JSON.stringify(b.getFieldValue('INST') || 'piano')});\n`;

  pythonGenerator.forBlock.music_when_run = (b, g) =>
    `def on_track():\n${g.statementToCode(b, 'DO') || '  pass\n'}`;
  pythonGenerator.forBlock.music_pitch = (b) => [
    JSON.stringify(b.getFieldValue('PITCH') || 'C4'),
    PyOrder.ATOMIC,
  ];
  pythonGenerator.forBlock.music_note = (b, g) => {
    const pitch = g.valueToCode(b, 'PITCH', PyOrder.NONE) || JSON.stringify(b.getFieldValue('PITCH') || 'C4');
    return `music.play(${pitch}, ${Number(b.getFieldValue('DUR') || 0.25)})\n`;
  };
  pythonGenerator.forBlock.music_rest = (b) =>
    `music.rest(${Number(b.getFieldValue('DUR') || 0.25)})\n`;
  pythonGenerator.forBlock.music_instrument = (b) =>
    `music.instrument(${JSON.stringify(b.getFieldValue('INST') || 'piano')})\n`;
}

const shadowNum = (n) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });

/** Membangun definisi toolbox terbatasi (scaffolding) sesuai unit & level aktif. */
export function buildGameToolbox(unitId, levelConfig, lang = 'id') {
  const isId = lang === 'id';

  if (unitId === 'puzzle') {
    return { kind: 'flyoutToolbox', contents: [] };
  }

  if (unitId === 'maze') {
    const blocks = (levelConfig?.allowedBlocks || []).map((type) => ({ kind: 'block', type }));
    return { kind: 'flyoutToolbox', contents: blocks };
  }

  if (unitId === 'bird') {
    const allowed = levelConfig?.allowedBlocks || [];
    const contents = [];
    for (const type of allowed) {
      if (type === 'bird_compare') {
        contents.push({
          kind: 'block',
          type: 'bird_compare',
          inputs: { B: shadowNum(50) },
        });
      } else {
        contents.push({ kind: 'block', type });
      }
    }
    return { kind: 'flyoutToolbox', contents };
  }

  if (unitId === 'turtle') {
    const lvl = levelConfig?.level || 1;
    if (lvl < 10) {
      const contents = [
        { kind: 'block', type: 'turtle_move', inputs: { DIST: shadowNum(levelConfig?.defaultDist || 80) } },
        { kind: 'block', type: 'turtle_turn', inputs: { DEG: shadowNum(levelConfig?.defaultDeg || 90) } },
      ];
      if (lvl >= 3) contents.push({ kind: 'block', type: 'turtle_colour' });
      if (lvl >= 4) contents.push({ kind: 'block', type: 'turtle_pen' });
      contents.push({
        kind: 'block',
        type: 'controls_repeat_ext',
        inputs: { TIMES: shadowNum(4) },
      });
      if (lvl >= 6) {
        contents.push({ kind: 'block', type: 'math_number', fields: { NUM: 60 } });
      }
      return { kind: 'flyoutToolbox', contents };
    }

    // Turtle Level 10: kategori penuh (Persiapan menuju Blockly Studio)
    return {
      kind: 'categoryToolbox',
      contents: [
        {
          kind: 'category',
          name: isId ? 'Gambar' : 'Draw',
          colour: '#00838f',
          contents: [
            { kind: 'block', type: 'turtle_move', inputs: { DIST: shadowNum(80) } },
            { kind: 'block', type: 'turtle_turn', inputs: { DEG: shadowNum(90) } },
            { kind: 'block', type: 'turtle_pen' },
            { kind: 'block', type: 'turtle_colour' },
            { kind: 'block', type: 'turtle_width', inputs: { WIDTH: shadowNum(3) } },
          ],
        },
        {
          kind: 'category',
          name: isId ? 'Perulangan' : 'Loops',
          colour: '#2e7d32',
          contents: [
            { kind: 'block', type: 'controls_repeat_ext', inputs: { TIMES: shadowNum(4) } },
            { kind: 'block', type: 'controls_for' },
          ],
        },
        {
          kind: 'category',
          name: isId ? 'Matematika' : 'Math',
          colour: '#1565c0',
          contents: [
            { kind: 'block', type: 'math_number' },
            { kind: 'block', type: 'math_arithmetic' },
            { kind: 'block', type: 'math_random_int' },
          ],
        },
        {
          kind: 'category',
          name: isId ? 'Logika' : 'Logic',
          colour: '#5e35b1',
          contents: [
            { kind: 'block', type: 'controls_if' },
            { kind: 'block', type: 'logic_compare' },
          ],
        },
        { kind: 'category', name: isId ? 'Variabel' : 'Variables', colour: '#c62828', custom: 'VARIABLE' },
        { kind: 'category', name: isId ? 'Fungsi' : 'Functions', colour: '#7b1fa2', custom: 'PROCEDURE' },
      ],
    };
  }

  if (unitId === 'movie') {
    const lvl = levelConfig?.level || 1;
    const movieBlocks = [
      {
        kind: 'block',
        type: 'movie_circle',
        inputs: { X: shadowNum(50), Y: shadowNum(50), R: shadowNum(10) },
      },
      {
        kind: 'block',
        type: 'movie_rect',
        inputs: { X: shadowNum(50), Y: shadowNum(50), W: shadowNum(10), H: shadowNum(10) },
      },
      {
        kind: 'block',
        type: 'movie_line',
        inputs: {
          X1: shadowNum(40),
          Y1: shadowNum(40),
          X2: shadowNum(60),
          Y2: shadowNum(60),
          W: shadowNum(1),
        },
      },
    ];
    if (lvl >= 2) {
      movieBlocks.push({ kind: 'block', type: 'movie_time' });
    }

    const categories = [
      {
        kind: 'category',
        name: 'Movie',
        colour: '#17826c',
        contents: movieBlocks,
      },
      {
        kind: 'category',
        name: isId ? 'Warna' : 'Colour',
        colour: '#a15c38',
        contents: [
          {
            kind: 'block',
            type: 'movie_colour',
            inputs: {
              COLOUR: { shadow: { type: 'movie_colour_picker', fields: { COLOUR: '#ff0000' } } },
            },
          },
        ],
      },
    ];
    if (lvl >= 3) {
      categories.push({
        kind: 'category',
        name: isId ? 'Matematika' : 'Math',
        colour: '#1565c0',
        contents: [
          { kind: 'block', type: 'math_number', fields: { NUM: 0 } },
          {
            kind: 'block',
            type: 'math_arithmetic',
            inputs: { A: shadowNum(1), B: shadowNum(1) },
          },
        ],
      });
    }
    if (lvl >= 7) {
      categories.push({
        kind: 'category',
        name: isId ? 'Logika' : 'Logic',
        colour: '#5e35b1',
        contents: [
          { kind: 'block', type: 'controls_if', extraState: { hasElse: true } },
          { kind: 'block', type: 'logic_compare' },
        ],
      });
    }
    return { kind: 'categoryToolbox', contents: categories };
  }

  if (unitId === 'music') {
    const lvl = levelConfig?.level || 1;
    const pitchShadow = { shadow: { type: 'music_pitch', fields: { PITCH: 'C4' } } };
    const noteBlock = { kind: 'block', type: 'music_note', inputs: { PITCH: pitchShadow } };
    if (lvl < 2) {
      return {
        kind: 'flyoutToolbox',
        contents: [noteBlock, { kind: 'block', type: 'music_when_run' }],
      };
    }
    const musicContents = [
      ...(lvl >= 10 ? [{ kind: 'block', type: 'music_pitch' }] : []),
      noteBlock,
      ...(lvl >= 7 ? [{ kind: 'block', type: 'music_rest' }] : []),
      ...(lvl >= 8 ? [{ kind: 'block', type: 'music_instrument' }] : []),
      { kind: 'block', type: 'music_when_run' },
    ];
    const categories = [
      {
        kind: 'category',
        name: isId ? 'Musik' : 'Music',
        colour: '#1b7f68',
        contents: musicContents,
      },
    ];
    if (lvl >= 10) {
      categories.push(
        {
          kind: 'category',
          name: isId ? 'Logika' : 'Logic',
          colour: '#5e35b1',
          contents: [
            { kind: 'block', type: 'controls_if' },
            { kind: 'block', type: 'logic_compare' },
            { kind: 'block', type: 'logic_operation' },
            { kind: 'block', type: 'logic_negate' },
            { kind: 'block', type: 'logic_boolean' },
          ],
        },
        {
          kind: 'category',
          name: isId ? 'Perulangan' : 'Loops',
          colour: '#2e7d32',
          contents: [
            { kind: 'block', type: 'controls_repeat_ext', inputs: { TIMES: shadowNum(4) } },
            { kind: 'block', type: 'controls_whileUntil' },
            { kind: 'block', type: 'controls_for', inputs: { FROM: shadowNum(1), TO: shadowNum(4), BY: shadowNum(1) } },
          ],
        },
        {
          kind: 'category',
          name: isId ? 'Matematika' : 'Math',
          colour: '#1565c0',
          contents: [
            { kind: 'block', type: 'math_number' },
            { kind: 'block', type: 'math_arithmetic' },
            { kind: 'block', type: 'math_random_int', inputs: { FROM: shadowNum(1), TO: shadowNum(4) } },
          ],
        },
        { kind: 'category', name: isId ? 'Variabel' : 'Variables', colour: '#c62828', custom: 'VARIABLE' }
      );
    }
    categories.push({ kind: 'category', name: isId ? 'Fungsi' : 'Functions', colour: '#7b1fa2', custom: 'PROCEDURE' });
    return { kind: 'categoryToolbox', contents: categories };
  }

  return { kind: 'flyoutToolbox', contents: [] };
}
