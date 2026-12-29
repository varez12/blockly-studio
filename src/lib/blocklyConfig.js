import * as Blockly from 'blockly/core';
import * as En from 'blockly/msg/en';
import * as Id from 'blockly/msg/id';
import 'blockly/blocks';
import { javascriptGenerator, Order as JsOrder } from 'blockly/javascript';
import { pythonGenerator, Order as PyOrder } from 'blockly/python';
import { BACKDROP_CATALOG, SPRITE_CATALOG } from './stageCatalog';
import { registerGameBlocksAndGenerators } from './gameBlocks';

let blocksRegistered = false;
let activeLocale = 'en';

export const FONT_SIZES = {
  sm: { label: 'Kecil', blockSize: 9.5, treeSize: 13, scale: 0.88, codeSize: '0.86rem' },
  md: { label: 'Sedang', blockSize: 11, treeSize: 14, scale: 0.95, codeSize: '0.94rem' },
  lg: { label: 'Besar', blockSize: 13, treeSize: 16, scale: 1.08, codeSize: '1.08rem' },
};

export const FONT_FAMILIES = {
  lexend: { label: 'Lexend (Ramah Baca)', css: "'Lexend', 'Segoe UI', system-ui, sans-serif" },
  system: { label: 'Sans Standar', css: "system-ui, 'Segoe UI', sans-serif" },
};

export const THEME_COLOURS = {
  segar: {
    variable: '#ef9a9a',
    list: '#4db6ac',
    loop: '#a5d6a7',
    logic: '#d1c4e9',
    math: '#64b5f6',
    text: '#ffca28',
    procedure: '#d7ccc8',
    draw: '#26c6da',
    sprite: '#ff8a65',
    sound: '#f48fb1',
    game_motion: '#b39ddb',
    game_loop: '#81c784',
    game_cond: '#4fc3f7',
    game_action: '#ffb74d',
    game_sensor: '#6ee7b7',
    game_value: '#64b5f6',
    game_logic: '#ce93d8',
    game_movie: '#b39ddb',
    game_movie_time: '#64b5f6',
    game_colour: '#ffab91',
    game_music_hat: '#e57373',
    game_music_note: '#4db6ac',
    game_music_pitch: '#9fa8da',
    game_inst: '#4db6ac',
    game_puzzle_org: '#81c784',
    game_puzzle_pic: '#4dd0e1',
    game_puzzle_trait: '#d1c4e9',
  },
  soft: {
    variable: '#f8bbd0',
    list: '#80cbc4',
    loop: '#c8e6c9',
    logic: '#e1bee7',
    math: '#90caf9',
    text: '#ffe082',
    procedure: '#e0d6d2',
    draw: '#4dd0e1',
    sprite: '#ffab91',
    sound: '#f8bbd0',
    game_motion: '#d1c4e9',
    game_loop: '#a5d6a7',
    game_cond: '#81d4fa',
    game_action: '#ffcc80',
    game_sensor: '#a7f3d0',
    game_value: '#90caf9',
    game_logic: '#e1bee7',
    game_movie: '#d1c4e9',
    game_movie_time: '#90caf9',
    game_colour: '#ffccbc',
    game_music_hat: '#ef9a9a',
    game_music_note: '#80cbc4',
    game_music_pitch: '#c5cae9',
    game_inst: '#80cbc4',
    game_puzzle_org: '#a5d6a7',
    game_puzzle_pic: '#80deea',
    game_puzzle_trait: '#e1bee7',
  },
  games: {
    variable: '#c62828',
    list: '#00796b',
    loop: '#2e7d32',
    logic: '#5e35b1',
    math: '#1565c0',
    text: '#00796b',
    procedure: '#7b1fa2',
    draw: '#00838f',
    sprite: '#d84315',
    sound: '#c2185b',
    game_motion: '#7b4ce2',
    game_loop: '#2e7d32',
    game_cond: '#0277bd',
    game_action: '#d84315',
    game_sensor: '#00796b',
    game_value: '#1d4ed8',
    game_logic: '#5e35b1',
    game_movie: '#17826c',
    game_movie_time: '#9c366b',
    game_colour: '#a15c38',
    game_music_hat: '#a14949',
    game_music_note: '#1b7f68',
    game_music_pitch: '#5b67a8',
    game_inst: '#1b7f68',
    game_puzzle_org: '#2e7d32',
    game_puzzle_pic: '#0277bd',
    game_puzzle_trait: '#6d28d9',
  },
};

const isIdLocale = () => activeLocale === 'id';

function defineStatementBlock(type, style, buildFn) {
  Blockly.Blocks[type] = {
    init() {
      buildFn.call(this);
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setStyle(style);
      this.setInputsInline(true);
    },
  };
}

function defineOutputBlock(type, style, outputType, buildFn) {
  Blockly.Blocks[type] = {
    init() {
      buildFn.call(this);
      this.setOutput(true, outputType);
      this.setStyle(style);
      this.setInputsInline(true);
    },
  };
}

function registerDrawAndSpriteBlocks() {
  // ---- Kategori Draw (gaya Blockly Games Turtle) ----
  defineStatementBlock('turtle_move', 'draw_blocks', function () {
    this.appendValueInput('DIST')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'gerak' : 'move')
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [['maju', 'FORWARD'], ['mundur', 'BACKWARD']]
            : [['forward', 'FORWARD'], ['backward', 'BACKWARD']]
        ),
        'DIR'
      )
      .appendField(isIdLocale() ? 'sejauh' : 'by');
  });

  defineStatementBlock('turtle_turn', 'draw_blocks', function () {
    this.appendValueInput('DEG')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'putar' : 'turn')
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [['kanan ↻', 'RIGHT'], ['kiri ↺', 'LEFT']]
            : [['right ↻', 'RIGHT'], ['left ↺', 'LEFT']]
        ),
        'DIR'
      )
      .appendField(isIdLocale() ? 'sejauh' : 'by');
    this.appendDummyInput().appendField('°');
  });

  defineStatementBlock('turtle_pen', 'draw_blocks', function () {
    this.appendDummyInput()
      .appendField(isIdLocale() ? 'pena' : 'pen')
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [['turun (gambar)', 'DOWN'], ['angkat', 'UP']]
            : [['up', 'UP'], ['down', 'DOWN']]
        ),
        'STATE'
      );
  });

  defineStatementBlock('turtle_colour', 'draw_blocks', function () {
    this.appendDummyInput()
      .appendField(isIdLocale() ? 'atur warna ke' : 'set colour to')
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [
                ['Biru', '#2196f3'],
                ['Merah', '#ef4444'],
                ['Hijau', '#10b981'],
                ['Oranye', '#f59e0b'],
                ['Ungu', '#8b5cf6'],
                ['Hitam', '#111827'],
                ['Putih', '#ffffff'],
                ['Warna Acak ✨', 'RANDOM'],
              ]
            : [
                ['Blue', '#2196f3'],
                ['Red', '#ef4444'],
                ['Green', '#10b981'],
                ['Amber', '#f59e0b'],
                ['Purple', '#8b5cf6'],
                ['Black', '#111827'],
                ['White', '#ffffff'],
                ['Random Color ✨', 'RANDOM'],
              ]
        ),
        'COLOUR'
      );
  });

  defineStatementBlock('turtle_colour_rgb', 'draw_blocks', function () {
    this.appendValueInput('R')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'pena RGB r:' : 'pen RGB r:');
    this.appendValueInput('G').setCheck('Number').appendField('g:');
    this.appendValueInput('B').setCheck('Number').appendField('b:');
  });

  defineStatementBlock('turtle_width', 'draw_blocks', function () {
    this.appendValueInput('WIDTH')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'tebal pena' : 'set width to');
  });

  defineStatementBlock('turtle_print', 'draw_blocks', function () {
    this.appendValueInput('TEXT').appendField(isIdLocale() ? 'tulis di kanvas' : 'draw text');
    this.appendDummyInput()
      .appendField(isIdLocale() ? 'ukuran' : 'size')
      .appendField(
        new Blockly.FieldDropdown([
          ['14', '14'],
          ['18', '18'],
          ['24', '24'],
        ]),
        'SIZE'
      );
  });

  defineStatementBlock('turtle_clear', 'draw_blocks', function () {
    this.appendDummyInput().appendField(isIdLocale() ? 'bersihkan gambar' : 'clear drawing');
  });

  // ---- Kategori Sprite (khusus Blockly Sprite, terpisah dari blok Draw/Turtle) ----
  defineStatementBlock('sprite_move', 'sprite_blocks', function () {
    this.appendValueInput('DIST')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'gerak' : 'move')
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [['maju', 'FORWARD'], ['mundur', 'BACKWARD']]
            : [['forward', 'FORWARD'], ['backward', 'BACKWARD']]
        ),
        'DIR'
      )
      .appendField(isIdLocale() ? 'sejauh' : 'by');
  });

  defineStatementBlock('sprite_turn', 'sprite_blocks', function () {
    this.appendValueInput('DEG')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'putar' : 'turn')
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [['kanan ↻', 'RIGHT'], ['kiri ↺', 'LEFT']]
            : [['right ↻', 'RIGHT'], ['left ↺', 'LEFT']]
        ),
        'DIR'
      )
      .appendField(isIdLocale() ? 'sejauh' : 'by');
    this.appendDummyInput().appendField('°');
  });

  defineStatementBlock('sprite_change_xy', 'sprite_blocks', function () {
    this.appendValueInput('DELTA')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'ubah posisi' : 'change')
      .appendField(
        new Blockly.FieldDropdown([
          ['x', 'X'],
          ['y', 'Y'],
        ]),
        'AXIS'
      )
      .appendField(isIdLocale() ? 'sebesar' : 'by');
  });

  defineStatementBlock('sprite_choose', 'sprite_blocks', function () {
    this.appendDummyInput()
      .appendField(isIdLocale() ? 'atur sprite' : 'set sprite')
      .appendField(
        new Blockly.FieldDropdown(() =>
          SPRITE_CATALOG.map((s) => [isIdLocale() ? s.labelId : s.labelEn, s.id])
        ),
        'SPRITE'
      );
  });

  defineStatementBlock('sprite_bg', 'sprite_blocks', function () {
    this.appendDummyInput()
      .appendField(isIdLocale() ? 'atur panggung' : 'set stage')
      .appendField(
        new Blockly.FieldDropdown(() =>
          BACKDROP_CATALOG.map((b) => [isIdLocale() ? b.labelId : b.labelEn, b.id])
        ),
        'BG'
      );
  });

  defineStatementBlock('sprite_goto', 'sprite_blocks', function () {
    this.appendValueInput('X')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'pindah ke x:' : 'go to x:');
    this.appendValueInput('Y').setCheck('Number').appendField('y:');
  });

  defineStatementBlock('sprite_heading', 'sprite_blocks', function () {
    this.appendValueInput('DEG')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'atur arah' : 'set heading');
    this.appendDummyInput().appendField('°');
  });

  defineStatementBlock('sprite_say', 'sprite_blocks', function () {
    this.appendValueInput('TEXT').appendField(isIdLocale() ? 'sprite katakan' : 'sprite say');
  });

  defineStatementBlock('sprite_bounce', 'sprite_blocks', function () {
    this.appendDummyInput().appendField(
      isIdLocale() ? 'pantulkan jika menyentuh tepi' : 'bounce if on edge'
    );
  });

  defineOutputBlock('sprite_get', 'sprite_blocks', 'Number', function () {
    this.appendDummyInput()
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [
                ['posisi x sprite', 'X'],
                ['posisi y sprite', 'Y'],
                ['arah (°) sprite', 'HEADING'],
              ]
            : [
                ['sprite x', 'X'],
                ['sprite y', 'Y'],
                ['sprite heading', 'HEADING'],
              ]
        ),
        'PROP'
      );
  });

  defineOutputBlock('sprite_sensor', 'sprite_blocks', 'Boolean', function () {
    this.appendDummyInput()
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [
                ['menyentuh tepi?', 'EDGE'],
                ['di titik target?', 'TARGET'],
              ]
            : [
                ['touching edge?', 'EDGE'],
                ['at target?', 'TARGET'],
              ]
        ),
        'SENSOR'
      );
  });

  defineStatementBlock('sprite_scale', 'sprite_blocks', function () {
    this.appendValueInput('SIZE')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'ukuran sprite' : 'sprite size');
    this.appendDummyInput().appendField('%');
  });

  defineStatementBlock('sprite_wait', 'sprite_blocks', function () {
    this.appendValueInput('SEC')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'tunggu' : 'wait');
    this.appendDummyInput().appendField(isIdLocale() ? 'detik' : 's');
  });

  defineStatementBlock('sprite_visibility', 'sprite_blocks', function () {
    this.appendDummyInput()
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [['tampilkan', 'SHOW'], ['sembunyikan', 'HIDE']]
            : [['show', 'SHOW'], ['hide', 'HIDE']]
        ),
        'VIS'
      )
      .appendField('sprite');
  });

  // ---- Kategori Sound (gaya Blockly Games Music, offline WebAudio) ----
  defineStatementBlock('sound_note', 'sound_blocks', function () {
    this.appendValueInput('DUR')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'mainkan nada' : 'play note')
      .appendField(
        new Blockly.FieldDropdown([
          ['C4 (Do)', 'C4'],
          ['D4 (Re)', 'D4'],
          ['E4 (Mi)', 'E4'],
          ['F4 (Fa)', 'F4'],
          ['G4 (Sol)', 'G4'],
          ['A4 (La)', 'A4'],
          ['B4 (Si)', 'B4'],
          ['C5 (Do tinggi)', 'C5'],
          ['D5 (Re tinggi)', 'D5'],
          ['E5 (Mi tinggi)', 'E5'],
        ]),
        'NOTE'
      )
      .appendField(isIdLocale() ? 'selama' : 'for');
    this.appendDummyInput().appendField(isIdLocale() ? 'detik' : 's');
  });

  defineStatementBlock('sound_effect', 'sound_blocks', function () {
    this.appendDummyInput()
      .appendField(isIdLocale() ? 'efek suara' : 'play sound')
      .appendField(
        new Blockly.FieldDropdown(() =>
          isIdLocale()
            ? [
                ['Pop', 'pop'],
                ['Koin', 'coin'],
                ['Menang!', 'win'],
                ['Pantul', 'bump'],
              ]
            : [
                ['Pop', 'pop'],
                ['Coin', 'coin'],
                ['Win!', 'win'],
                ['Bump', 'bump'],
              ]
        ),
        'FX'
      );
  });

  defineStatementBlock('sound_rest', 'sound_blocks', function () {
    this.appendValueInput('DUR')
      .setCheck('Number')
      .appendField(isIdLocale() ? 'jeda nada' : 'rest');
    this.appendDummyInput().appendField(isIdLocale() ? 'detik' : 's');
  });
}

export function registerCustomBlocksAndGenerators() {
  if (blocksRegistered) return;
  blocksRegistered = true;

  Blockly.common.defineBlocksWithJsonArray([
    {
      type: 'text_write',
      message0: 'write %1',
      args0: [{ type: 'input_value', name: 'TEXT' }],
      previousStatement: null,
      nextStatement: null,
      style: 'text_blocks',
      tooltip: 'Menampilkan teks tanpa berpindah baris baru',
    },
  ]);

  registerDrawAndSpriteBlocks();
  registerGameBlocksAndGenerators(isIdLocale);

  // JavaScript Generator
  javascriptGenerator.INFINITE_LOOP_TRAP =
    'if (--__guard < 0) throw new Error("INFINITE_LOOP");\n';

  javascriptGenerator.forBlock.text_print = (b, g) =>
    `__show(${g.valueToCode(b, 'TEXT', JsOrder.NONE) || "''"}, true);\n`;

  javascriptGenerator.forBlock.text_write = (b, g) =>
    `__show(${g.valueToCode(b, 'TEXT', JsOrder.NONE) || "''"}, false);\n`;

  javascriptGenerator.forBlock.text_prompt_ext = (b, g) => {
    const msg = b.getField('TEXT')
      ? g.quote_(b.getFieldValue('TEXT'))
      : g.valueToCode(b, 'TEXT', JsOrder.NONE) || "''";
    const isNum = b.getFieldValue('TYPE') === 'NUMBER';
    return [`(await __ask(${msg}, ${isNum}))`, JsOrder.AWAIT];
  };

  // JS Generator untuk Draw / Turtle
  javascriptGenerator.forBlock.turtle_move = (b, g) => {
    const dir = b.getFieldValue('DIR') === 'BACKWARD' ? -1 : 1;
    const dist = g.valueToCode(b, 'DIST', JsOrder.MULTIPLICATION) || '0';
    return dir === -1
      ? `await __stage.moveBackward(${dist});\n`
      : `await __stage.moveForward(${dist});\n`;
  };

  javascriptGenerator.forBlock.turtle_turn = (b, g) => {
    const dir = b.getFieldValue('DIR') === 'LEFT' ? 'LEFT' : 'RIGHT';
    const deg = g.valueToCode(b, 'DEG', JsOrder.NONE) || '0';
    return dir === 'LEFT'
      ? `await __stage.turnLeft(${deg});\n`
      : `await __stage.turnRight(${deg});\n`;
  };

  javascriptGenerator.forBlock.turtle_pen = (b) =>
    b.getFieldValue('STATE') === 'UP'
      ? 'await __stage.penUp();\n'
      : 'await __stage.penDown();\n';

  javascriptGenerator.forBlock.turtle_colour = (b) =>
    `await __stage.penColour(${JSON.stringify(b.getFieldValue('COLOUR') || '#2196f3')});\n`;

  javascriptGenerator.forBlock.turtle_colour_rgb = (b, g) => {
    const r = g.valueToCode(b, 'R', JsOrder.COMMA) || '0';
    const gr = g.valueToCode(b, 'G', JsOrder.COMMA) || '0';
    const bl = g.valueToCode(b, 'B', JsOrder.COMMA) || '0';
    return `await __stage.penRGB(${r}, ${gr}, ${bl});\n`;
  };

  javascriptGenerator.forBlock.turtle_width = (b, g) =>
    `await __stage.penWidth(${g.valueToCode(b, 'WIDTH', JsOrder.NONE) || '2'});\n`;

  javascriptGenerator.forBlock.turtle_print = (b, g) => {
    const txt = g.valueToCode(b, 'TEXT', JsOrder.COMMA) || "''";
    const size = Number(b.getFieldValue('SIZE') || 18);
    return `await __stage.drawPrint(${txt}, ${size});\n`;
  };

  javascriptGenerator.forBlock.turtle_clear = () => 'await __stage.clearCanvas();\n';

  // JS Generator untuk Sprite & Sensor
  javascriptGenerator.forBlock.sprite_move = (b, g) => {
    const dir = b.getFieldValue('DIR') === 'BACKWARD' ? -1 : 1;
    const dist = g.valueToCode(b, 'DIST', JsOrder.MULTIPLICATION) || '0';
    return dir === -1
      ? `await __stage.moveBackward(${dist});\n`
      : `await __stage.moveForward(${dist});\n`;
  };

  javascriptGenerator.forBlock.sprite_turn = (b, g) => {
    const dir = b.getFieldValue('DIR') === 'LEFT' ? 'LEFT' : 'RIGHT';
    const deg = g.valueToCode(b, 'DEG', JsOrder.NONE) || '0';
    return dir === 'LEFT'
      ? `await __stage.turnLeft(${deg});\n`
      : `await __stage.turnRight(${deg});\n`;
  };

  javascriptGenerator.forBlock.sprite_change_xy = (b, g) => {
    const axis = b.getFieldValue('AXIS') === 'Y' ? 'Y' : 'X';
    const delta = g.valueToCode(b, 'DELTA', JsOrder.NONE) || '0';
    return axis === 'Y'
      ? `await __stage.changeY(${delta});\n`
      : `await __stage.changeX(${delta});\n`;
  };

  javascriptGenerator.forBlock.sprite_choose = (b) =>
    `await __stage.setSprite(${JSON.stringify(b.getFieldValue('SPRITE') || 'robot')});\n`;

  javascriptGenerator.forBlock.sprite_bg = (b) =>
    `await __stage.setBackground(${JSON.stringify(b.getFieldValue('BG') || 'grid')});\n`;

  javascriptGenerator.forBlock.sprite_goto = (b, g) => {
    const x = g.valueToCode(b, 'X', JsOrder.COMMA) || '0';
    const y = g.valueToCode(b, 'Y', JsOrder.COMMA) || '0';
    return `await __stage.goTo(${x}, ${y});\n`;
  };

  javascriptGenerator.forBlock.sprite_heading = (b, g) =>
    `await __stage.setHeading(${g.valueToCode(b, 'DEG', JsOrder.NONE) || '0'});\n`;

  javascriptGenerator.forBlock.sprite_say = (b, g) =>
    `await __stage.say(${g.valueToCode(b, 'TEXT', JsOrder.NONE) || "''"});\n`;

  javascriptGenerator.forBlock.sprite_bounce = () => 'await __stage.bounceIfEdge();\n';

  javascriptGenerator.forBlock.sprite_get = (b) => {
    const prop = b.getFieldValue('PROP');
    const fn = prop === 'Y' ? 'getY' : prop === 'HEADING' ? 'getHeading' : 'getX';
    return [`__stage.${fn}()`, JsOrder.FUNCTION_CALL];
  };

  javascriptGenerator.forBlock.sprite_sensor = (b) => {
    const fn = b.getFieldValue('SENSOR') === 'TARGET' ? 'isAtTarget' : 'isTouchingEdge';
    return [`__stage.${fn}()`, JsOrder.FUNCTION_CALL];
  };

  javascriptGenerator.forBlock.sprite_scale = (b, g) =>
    `await __stage.setSpriteSize(${g.valueToCode(b, 'SIZE', JsOrder.NONE) || '100'});\n`;

  javascriptGenerator.forBlock.sprite_wait = (b, g) =>
    `await __stage.wait(${g.valueToCode(b, 'SEC', JsOrder.NONE) || '0.25'});\n`;

  javascriptGenerator.forBlock.sprite_visibility = (b) =>
    b.getFieldValue('VIS') === 'HIDE'
      ? 'await __stage.hideSprite();\n'
      : 'await __stage.showSprite();\n';

  // JS Generator untuk Sound
  javascriptGenerator.forBlock.sound_note = (b, g) => {
    const note = JSON.stringify(b.getFieldValue('NOTE') || 'C4');
    const dur = g.valueToCode(b, 'DUR', JsOrder.COMMA) || '0.25';
    return `await __stage.playNote(${note}, ${dur});\n`;
  };

  javascriptGenerator.forBlock.sound_effect = (b) =>
    `await __stage.playSound(${JSON.stringify(b.getFieldValue('FX') || 'pop')});\n`;

  javascriptGenerator.forBlock.sound_rest = (b, g) =>
    `await __stage.rest(${g.valueToCode(b, 'DUR', JsOrder.NONE) || '0.25'});\n`;

  // Python Generator
  pythonGenerator.forBlock.text_print = (b, g) =>
    `print(${g.valueToCode(b, 'TEXT', PyOrder.NONE) || "''"})\n`;

  pythonGenerator.forBlock.text_write = (b, g) =>
    `print(${g.valueToCode(b, 'TEXT', PyOrder.NONE) || "''"}, end='')\n`;

  pythonGenerator.forBlock.turtle_move = (b, g) => {
    const fn = b.getFieldValue('DIR') === 'BACKWARD' ? 'backward' : 'forward';
    return `turtle.${fn}(${g.valueToCode(b, 'DIST', PyOrder.NONE) || '0'})\n`;
  };

  pythonGenerator.forBlock.turtle_turn = (b, g) => {
    const fn = b.getFieldValue('DIR') === 'LEFT' ? 'left' : 'right';
    return `turtle.${fn}(${g.valueToCode(b, 'DEG', PyOrder.NONE) || '0'})\n`;
  };

  pythonGenerator.forBlock.turtle_pen = (b) =>
    b.getFieldValue('STATE') === 'UP' ? 'turtle.penup()\n' : 'turtle.pendown()\n';

  pythonGenerator.forBlock.turtle_colour = (b) => {
    const val = b.getFieldValue('COLOUR') || '#2196f3';
    return val === 'RANDOM'
      ? 'turtle.pencolor(random_color())\n'
      : `turtle.pencolor(${JSON.stringify(val)})\n`;
  };

  pythonGenerator.forBlock.turtle_colour_rgb = (b, g) => {
    const r = g.valueToCode(b, 'R', PyOrder.NONE) || '0';
    const gr = g.valueToCode(b, 'G', PyOrder.NONE) || '0';
    const bl = g.valueToCode(b, 'B', PyOrder.NONE) || '0';
    return `turtle.pencolor((${r}, ${gr}, ${bl}))\n`;
  };

  pythonGenerator.forBlock.turtle_width = (b, g) =>
    `turtle.pensize(${g.valueToCode(b, 'WIDTH', PyOrder.NONE) || '2'})\n`;

  pythonGenerator.forBlock.turtle_print = (b, g) => {
    const txt = g.valueToCode(b, 'TEXT', PyOrder.NONE) || "''";
    const size = Number(b.getFieldValue('SIZE') || 18);
    return `turtle.write(${txt}, font=('Lexend', ${size}))\n`;
  };

  pythonGenerator.forBlock.turtle_clear = () => 'turtle.clear()\n';

  pythonGenerator.forBlock.sprite_move = (b, g) => {
    const fn = b.getFieldValue('DIR') === 'BACKWARD' ? 'backward' : 'forward';
    return `sprite.${fn}(${g.valueToCode(b, 'DIST', PyOrder.NONE) || '0'})\n`;
  };

  pythonGenerator.forBlock.sprite_turn = (b, g) => {
    const fn = b.getFieldValue('DIR') === 'LEFT' ? 'left' : 'right';
    return `sprite.${fn}(${g.valueToCode(b, 'DEG', PyOrder.NONE) || '0'})\n`;
  };

  pythonGenerator.forBlock.sprite_change_xy = (b, g) => {
    const fn = b.getFieldValue('AXIS') === 'Y' ? 'change_y' : 'change_x';
    return `sprite.${fn}(${g.valueToCode(b, 'DELTA', PyOrder.NONE) || '0'})\n`;
  };

  pythonGenerator.forBlock.sprite_choose = (b) =>
    `sprite.set_costume(${JSON.stringify(b.getFieldValue('SPRITE') || 'robot')})\n`;

  pythonGenerator.forBlock.sprite_bg = (b) =>
    `stage.set_background(${JSON.stringify(b.getFieldValue('BG') || 'grid')})\n`;

  pythonGenerator.forBlock.sprite_goto = (b, g) =>
    `sprite.goto(${g.valueToCode(b, 'X', PyOrder.NONE) || '0'}, ${g.valueToCode(b, 'Y', PyOrder.NONE) || '0'})\n`;

  pythonGenerator.forBlock.sprite_heading = (b, g) =>
    `sprite.setheading(${g.valueToCode(b, 'DEG', PyOrder.NONE) || '0'})\n`;

  pythonGenerator.forBlock.sprite_say = (b, g) =>
    `sprite.say(${g.valueToCode(b, 'TEXT', PyOrder.NONE) || "''"})\n`;

  pythonGenerator.forBlock.sprite_bounce = () => 'sprite.bounce_if_edge()\n';

  pythonGenerator.forBlock.sprite_get = (b) => {
    const prop = b.getFieldValue('PROP');
    const fn = prop === 'Y' ? 'ycor' : prop === 'HEADING' ? 'heading' : 'xcor';
    return [`sprite.${fn}()`, PyOrder.FUNCTION_CALL];
  };

  pythonGenerator.forBlock.sprite_sensor = (b) => {
    const fn = b.getFieldValue('SENSOR') === 'TARGET' ? 'at_target' : 'touching_edge';
    return [`sprite.${fn}()`, PyOrder.FUNCTION_CALL];
  };

  pythonGenerator.forBlock.sprite_scale = (b, g) =>
    `sprite.set_size(${g.valueToCode(b, 'SIZE', PyOrder.NONE) || '100'})\n`;

  pythonGenerator.forBlock.sprite_wait = (b, g) =>
    `time.sleep(${g.valueToCode(b, 'SEC', PyOrder.NONE) || '0.25'})\n`;

  pythonGenerator.forBlock.sprite_visibility = (b) =>
    b.getFieldValue('VIS') === 'HIDE' ? 'sprite.hide()\n' : 'sprite.show()\n';

  pythonGenerator.forBlock.sound_note = (b, g) => {
    const note = JSON.stringify(b.getFieldValue('NOTE') || 'C4');
    const dur = g.valueToCode(b, 'DUR', PyOrder.NONE) || '0.25';
    return `sound.play_note(${note}, ${dur})\n`;
  };

  pythonGenerator.forBlock.sound_effect = (b) =>
    `sound.play_effect(${JSON.stringify(b.getFieldValue('FX') || 'pop')})\n`;

  pythonGenerator.forBlock.sound_rest = (b, g) =>
    `sound.rest(${g.valueToCode(b, 'DUR', PyOrder.NONE) || '0.25'})\n`;
}

export function applyBlocklyLocale(lang = 'en') {
  activeLocale = lang === 'id' ? 'id' : 'en';
  Blockly.setLocale(lang === 'id' ? Id : En);
}

const shadowNum = (n) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });
const shadowStr = (s) => ({ shadow: { type: 'text', fields: { TEXT: s } } });

export function buildToolbox(lang = 'en') {
  const isId = lang === 'id';
  const cats = [
    [
      isId ? 'Logika' : 'Logic',
      '#d1c4e9',
      ['controls_if', 'logic_compare', 'logic_operation', 'logic_negate', 'logic_boolean', 'logic_ternary'].map(
        (type) => ({ kind: 'block', type })
      ),
    ],
    [
      isId ? 'Perulangan' : 'Loops',
      '#a5d6a7',
      ['controls_repeat_ext', 'controls_whileUntil', 'controls_for', 'controls_forEach', 'controls_flow_statements'].map(
        (type) => ({ kind: 'block', type })
      ),
    ],
    [
      isId ? 'Matematika' : 'Math',
      '#64b5f6',
      ['math_number', 'math_arithmetic', 'math_single', 'math_round', 'math_modulo', 'math_random_int', 'math_number_property', 'math_constrain'].map(
        (type) => ({ kind: 'block', type })
      ),
    ],
    [
      isId ? 'Teks' : 'Text',
      '#ffca28',
      ['text', 'text_print', 'text_write', 'text_join', 'text_append', 'text_length', 'text_isEmpty', 'text_changeCase', 'text_prompt_ext'].map(
        (type) => ({ kind: 'block', type })
      ),
    ],
    [
      isId ? 'Daftar' : 'Lists',
      '#4db6ac',
      ['lists_create_empty', 'lists_create_with', 'lists_repeat', 'lists_length', 'lists_isEmpty', 'lists_indexOf', 'lists_getIndex', 'lists_setIndex', 'lists_sort'].map(
        (type) => ({ kind: 'block', type })
      ),
    ],
  ];

  const drawBlocks = [
    { kind: 'block', type: 'turtle_move', inputs: { DIST: shadowNum(100) } },
    { kind: 'block', type: 'turtle_turn', inputs: { DEG: shadowNum(90) } },
    { kind: 'block', type: 'turtle_pen' },
    { kind: 'block', type: 'turtle_colour' },
    { kind: 'block', type: 'turtle_colour_rgb', inputs: { R: shadowNum(255), G: shadowNum(120), B: shadowNum(0) } },
    { kind: 'block', type: 'turtle_width', inputs: { WIDTH: shadowNum(3) } },
    { kind: 'block', type: 'turtle_print', inputs: { TEXT: shadowStr('Blockly!') } },
    { kind: 'block', type: 'turtle_clear' },
  ];

  const spriteBlocks = [
    { kind: 'label', text: isId ? 'Gerak & Posisi' : 'Motion & Position' },
    { kind: 'block', type: 'sprite_move', inputs: { DIST: shadowNum(80) } },
    { kind: 'block', type: 'sprite_turn', inputs: { DEG: shadowNum(90) } },
    { kind: 'block', type: 'sprite_change_xy', inputs: { DELTA: shadowNum(40) } },
    { kind: 'block', type: 'sprite_goto', inputs: { X: shadowNum(0), Y: shadowNum(0) } },
    { kind: 'block', type: 'sprite_heading', inputs: { DEG: shadowNum(0) } },
    { kind: 'block', type: 'sprite_bounce' },
    { kind: 'sep', gap: '10' },
    { kind: 'label', text: isId ? 'Aksi & Sensor' : 'Action & Sensing' },
    { kind: 'block', type: 'sprite_say', inputs: { TEXT: shadowStr(isId ? 'Halo!' : 'Hello!') } },
    { kind: 'block', type: 'sprite_wait', inputs: { SEC: shadowNum(0.25) } },
    { kind: 'block', type: 'sprite_get' },
    { kind: 'block', type: 'sprite_sensor' },
    { kind: 'sep', gap: '10' },
    { kind: 'label', text: isId ? 'Tampilan' : 'Appearance' },
    { kind: 'block', type: 'sprite_choose' },
    { kind: 'block', type: 'sprite_bg' },
    { kind: 'block', type: 'sprite_scale', inputs: { SIZE: shadowNum(100) } },
    { kind: 'block', type: 'sprite_visibility' },
  ];

  const soundBlocks = [
    { kind: 'block', type: 'sound_note', inputs: { DUR: shadowNum(0.25) } },
    { kind: 'block', type: 'sound_effect' },
    { kind: 'block', type: 'sound_rest', inputs: { DUR: shadowNum(0.25) } },
  ];

  return {
    kind: 'categoryToolbox',
    contents: [
      ...cats.map(([name, colour, contents]) => ({
        kind: 'category',
        name,
        colour,
        contents,
      })),
      { kind: 'sep' },
      { kind: 'category', name: isId ? 'Variabel' : 'Variables', colour: '#ef9a9a', custom: 'VARIABLE' },
      { kind: 'category', name: isId ? 'Fungsi' : 'Functions', colour: '#d7ccc8', custom: 'PROCEDURE' },
      { kind: 'sep' },
      { kind: 'category', name: isId ? 'Gambar' : 'Draw', colour: '#26c6da', contents: drawBlocks },
      { kind: 'category', name: 'Sprite', colour: '#ff8a65', contents: spriteBlocks },
      { kind: 'category', name: isId ? 'Suara' : 'Sound', colour: '#f48fb1', contents: soundBlocks },
    ],
  };
}

let themeCounter = 0;
export function createReadableTheme(paletteKey = 'segar', fontKey = 'lexend', sizeKey = 'md') {
  const colours = THEME_COLOURS[paletteKey] || THEME_COLOURS.segar;
  const font = FONT_FAMILIES[fontKey] || FONT_FAMILIES.lexend;
  const sz = FONT_SIZES[sizeKey] || FONT_SIZES.md;

  themeCounter += 1;
  return Blockly.Theme.defineTheme(`studio_${paletteKey}_${fontKey}_${sizeKey}_${themeCounter}`, {
    base: Blockly.Themes.Classic,
    blockStyles: Object.fromEntries(
      Object.entries(colours).map(([name, c]) => [name + '_blocks', { colourPrimary: c }])
    ),
    componentStyles: {
      workspaceBackgroundColour: '#ffffff',
      toolboxBackgroundColour: '#ffffff',
      toolboxForegroundColour: '#5c5c5c',
      flyoutBackgroundColour: '#f8f9fa',
      flyoutForegroundColour: '#1f2937',
      flyoutOpacity: 0.96,
      scrollbarColour: '#cccccc',
      scrollbarOpacity: 0.85,
      insertionMarkerColour: '#4285f4',
      insertionMarkerOpacity: 0.35,
      cursorColour: '#4285f4',
    },
    fontStyle: {
      family: font.css,
      weight: '400',
      size: sz.blockSize,
    },
  });
}

const STAGE_BLOCK_PREFIXES = ['turtle_', 'sprite_', 'sound_'];

const isStageBlockType = (type) =>
  typeof type === 'string' && STAGE_BLOCK_PREFIXES.some((prefix) => type.startsWith(prefix));

function hasStageBlockInNode(node) {
  if (!node || typeof node !== 'object') return false;
  if (isStageBlockType(node.type)) return true;
  if (node.next && hasStageBlockInNode(node.next.block || node.next.shadow)) return true;
  if (node.inputs) {
    for (const input of Object.values(node.inputs)) {
      if (hasStageBlockInNode(input?.block || input?.shadow)) return true;
    }
  }
  return false;
}

export function hasVisualStageState(state) {
  const list = state?.blocks?.blocks;
  return Array.isArray(list) && list.some(hasStageBlockInNode);
}

export function hasVisualStageBlocks(workspace) {
  if (!workspace) return false;
  return workspace.getAllBlocks(false).some((b) => isStageBlockType(b.type));
}

export function hasDrawPenBlocks(workspace) {
  if (!workspace) return false;
  return workspace.getAllBlocks(false).some((b) => b.type.startsWith('turtle_'));
}

export function generateCodes(workspace) {
  if (!workspace) return { js: '', python: '' };
  const prevPrefix = javascriptGenerator.STATEMENT_PREFIX;
  javascriptGenerator.STATEMENT_PREFIX = null;
  const rawJs = javascriptGenerator.workspaceToCode(workspace);
  javascriptGenerator.STATEMENT_PREFIX = prevPrefix;

  const cleanJs = rawJs
    .replace(/.*__guard.*\n/g, '')
    .replace(/__show\((.*), true\);/g, 'console.log($1);')
    .replace(/__show\((.*), false\);/g, 'write($1);')
    .replace(/\(await __ask\((.*), (true|false)\)\)/g, 'promptInput($1)')
    .replace(/await __stage\./g, '')
    .replace(/__stage\./g, '')
    .replace(/await __maze\./g, '')
    .replace(/__maze\./g, '')
    .replace(/__bird\./g, '')
    .replace(/__movie\.colour\(/g, 'penColour(')
    .replace(/__movie\./g, '')
    .replace(/await __music\./g, '')
    .replace(/__music\./g, '');

  const python = pythonGenerator.workspaceToCode(workspace);
  return { js: cleanJs.trim(), python: python.trim() };
}

export { Blockly, javascriptGenerator };
