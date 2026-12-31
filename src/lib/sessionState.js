import { GAMES_UNITS } from './gamesCatalog';
import { PRESETS } from './presets';

const SESSION_KEY = 'bs_tab_session_v1';

const VALID_MODES = new Set(['studio', 'games']);
const VALID_LANGS = new Set(['en', 'id']);
const VALID_FONT_SIZES = new Set(['sm', 'md', 'lg']);
const VALID_RENDERERS = new Set(['thrasos', 'geras']);
const VALID_PALETTES = new Set(['segar', 'soft']);
const VALID_SPEEDS = new Set(['slow', 'normal', 'fast']);
const VALID_STUDIO_TABS = new Set(['stage', 'output', 'code', 'guide']);
const VALID_GAMES_TABS = new Set(['visual', 'code', 'guide']);

function readRawSession() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage?.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export function writeTabSession(snapshot) {
  if (typeof window === 'undefined' || !snapshot || typeof snapshot !== 'object') return;
  try {
    window.sessionStorage?.setItem(SESSION_KEY, JSON.stringify(snapshot));
  } catch {
    /* abaikan jika storage penuh atau diblokir */
  }
}

export function patchTabSession(patch) {
  const prev = readRawSession() || {};
  writeTabSession({ ...prev, ...patch });
}

export function clearLegacyLocalStorage() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage?.removeItem('bs_workspace_autosave_v1');
    window.localStorage?.removeItem('bs_active_preset_v1');
    window.localStorage?.removeItem('bs_stage_defaults_v1');
  } catch {
    /* abaikan */
  }
}

export function loadInitialSession(defaultStage, hasVisualStageStateFn) {
  clearLegacyLocalStorage();
  const sess = readRawSession() || {};
  const params =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : new URLSearchParams();

  const urlMode = params.get('mode');
  const appMode = VALID_MODES.has(urlMode)
    ? urlMode
    : VALID_MODES.has(sess.appMode)
      ? sess.appMode
      : 'studio';

  const urlLang = params.get('lang');
  const lang = VALID_LANGS.has(urlLang)
    ? urlLang
    : VALID_LANGS.has(sess.lang)
      ? sess.lang
      : 'en';

  const fontSize = VALID_FONT_SIZES.has(sess.fontSize) ? sess.fontSize : 'md';
  const renderer = VALID_RENDERERS.has(sess.renderer) ? sess.renderer : 'thrasos';
  const palette = VALID_PALETTES.has(sess.palette) ? sess.palette : 'segar';
  const speed = VALID_SPEEDS.has(sess.speed) ? sess.speed : 'normal';
  const muted = Boolean(sess.muted);

  const stageDefaults =
    sess.stageDefaults && typeof sess.stageDefaults === 'object'
      ? {
          sprite: sess.stageDefaults.sprite || defaultStage.sprite,
          background: sess.stageDefaults.background || defaultStage.background,
          softBackdrop: Boolean(sess.stageDefaults.softBackdrop),
        }
      : { ...defaultStage };

  // Muat state Blockly Studio untuk refresh di tab yang sama (tab baru tetap kosong)
  const urlPreset = params.get('preset');
  let activePresetId = null;
  let studioState = PRESETS[0].state;

  if (sess.studioState && Array.isArray(sess.studioState?.blocks?.blocks)) {
    studioState = sess.studioState;
    activePresetId =
      typeof sess.activePresetId === 'string' &&
      sess.activePresetId !== 'empty' &&
      PRESETS.some((p) => p.id === sess.activePresetId)
        ? sess.activePresetId
        : null;
  } else if (urlPreset && urlPreset !== 'empty') {
    const foundPreset = PRESETS.find((p) => p.id === urlPreset);
    if (foundPreset) {
      studioState = foundPreset.state;
      activePresetId = foundPreset.id;
    }
  }

  const sideTab = VALID_STUDIO_TABS.has(sess.sideTab)
    ? sess.sideTab
    : hasVisualStageStateFn(studioState)
      ? 'stage'
      : 'output';

  // Muat sesi Blockly Games
  const sessGames = sess.games && typeof sess.games === 'object' ? sess.games : {};
  const urlUnit = params.get('unit');
  const rawUnitId =
    GAMES_UNITS.some((u) => u.id === urlUnit)
      ? urlUnit
      : GAMES_UNITS.some((u) => u.id === sessGames.unitId)
        ? sessGames.unitId
        : 'maze';
  const unitMeta = GAMES_UNITS.find((u) => u.id === rawUnitId) || GAMES_UNITS[1];
  const parsedUrlLv = Number(params.get('level'));
  const rawLv = Number.isFinite(parsedUrlLv) && parsedUrlLv >= 1
    ? parsedUrlLv
    : Number(sessGames.level) || 1;
  const level = Math.max(1, Math.min(unitMeta.levels, Math.round(rawLv)));

  const gamesSession = {
    unitId: unitMeta.id,
    level,
    seeds: sessGames.seeds && typeof sessGames.seeds === 'object' ? sessGames.seeds : {},
    workspaces:
      sessGames.workspaces && typeof sessGames.workspaces === 'object' ? sessGames.workspaces : {},
    solvedKeys: Array.isArray(sessGames.solvedKeys) ? sessGames.solvedKeys : [],
    rightTab: VALID_GAMES_TABS.has(sessGames.rightTab) ? sessGames.rightTab : 'visual',
  };

  return {
    appMode,
    lang,
    fontSize,
    renderer,
    palette,
    speed,
    muted,
    stageDefaults,
    activePresetId,
    studioState,
    sideTab,
    gamesSession,
  };
}

export function syncBrowserUrl({ appMode, unitId, level, lang, activePresetId }) {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const params = new URLSearchParams();
    if (appMode === 'games') {
      params.set('mode', 'games');
      if (unitId) params.set('unit', unitId);
      if (level) params.set('level', String(level));
      if (lang === 'id') params.set('lang', 'id');
    } else {
      if (activePresetId) params.set('preset', activePresetId);
      if (lang === 'id') params.set('lang', 'id');
    }
    const qs = params.toString();
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}${window.location.hash || ''}`;
    const currentUrl = `${window.location.pathname}${window.location.search}${window.location.hash || ''}`;
    if (nextUrl !== currentUrl) {
      window.history.replaceState(null, '', nextUrl);
    }
  } catch {
    /* abaikan */
  }
}
