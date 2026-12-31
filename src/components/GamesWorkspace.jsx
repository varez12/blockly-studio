import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Blocks,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Code2,
  Compass,
  HelpCircle,
  Lock,
  Maximize2,
  Music,
  RotateCcw,
  Shuffle,
  Trash2,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import { Blockly } from '../lib/blocklyConfig';
import BlocklyEditor from './BlocklyEditor';
import CodePanel from './CodePanel';
import MusicStaffBoard from './MusicStaffBoard';
import { buildGameToolbox, migrateLegacyMusicState } from '../lib/gameBlocks';
import { buildGameChallenge, GAMES_UNITS } from '../lib/gamesCatalog';
import {
  evaluateMovieFrame,
  evaluatePuzzleWorkspace,
  runBirdChallenge,
  runMazeChallenge,
  runMovieChallenge,
  runMusicChallenge,
  runTurtleChallenge,
} from '../lib/gameEvaluators';
import { createStepController } from '../lib/runner';
import { unlockAudio } from '../lib/soundEngine';
import {
  createInitialStageState,
  preloadStageAssets,
  renderGameStage,
  renderStage,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from '../lib/stageEngine';

const SPEED_MS = { slow: 180, normal: 60, fast: 12 };
const SPEEDS = [
  { id: 'slow', label: 'Pelan' },
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Cepat' },
];
const GAMES_TABS = [
  { id: 'visual', label: 'Visual', Icon: Compass },
  { id: 'code', label: 'Kode', Icon: Code2 },
  { id: 'guide', label: 'Panduan', Icon: BookOpen },
];

const INST_LABELS = {
  piano: 'Piano',
  flute: 'Suling',
  violin: 'Biola',
  guitar: 'Gitar',
  marimba: 'Marimba',
  trumpet: 'Terompet',
  banjo: 'Banjo',
  choir: 'Paduan Suara',
};

function createInitialPreview(unitId, suite) {
  if (unitId === 'maze') {
    return {
      kind: 'game',
      state: {
        mode: 'maze',
        maze: suite.primary,
        r: suite.primary.start.r,
        c: suite.primary.start.c,
        dir: suite.primary.start.dir,
        trail: [{ r: suite.primary.start.r, c: suite.primary.start.c }],
        crashed: false,
        goalReached: false,
        sprite: 'robot',
      },
    };
  }
  if (unitId === 'bird') {
    return {
      kind: 'game',
      state: {
        mode: 'bird',
        arena: suite.primary,
        x: suite.primary.bird.x,
        y: suite.primary.bird.y,
        heading: 0,
        hasWorm: Boolean(suite.primary.startHasWorm),
        trail: [{ x: suite.primary.bird.x, y: suite.primary.bird.y }],
        crashed: false,
        sprite: 'bird',
      },
    };
  }
  if (unitId === 'turtle') {
    return {
      kind: 'stage',
      state: createInitialStageState({
        sprite: 'turtle',
        background: 'plain',
        penDown: true,
        turtleTarget: suite.primary.targetSegments,
      }),
    };
  }
  if (unitId === 'movie') {
    return {
      kind: 'game',
      state: {
        mode: 'movie',
        t: 0,
        shapes: [],
        targetShapes: suite.primary.targetFn ? suite.primary.targetFn(0) : [],
      },
    };
  }
  return { kind: unitId, state: null };
}

export default function GamesWorkspace({
  lang,
  fontSize,
  renderer,
  palette,
  speed,
  sessionRef,
  onSpeedChange,
  muted,
  onToggleMute,
  running,
  stepping,
  stepInfo,
  onRunStateChange,
  actionsRef,
  onUnitHeaderMeta,
  onSessionChange,
  onGoStudio,
}) {
  const [unitId, setUnitId] = useState(() => sessionRef?.current?.unitId || 'maze');
  const [level, setLevel] = useState(() => sessionRef?.current?.level || 1);
  const [seedsMap, setSeedsMap] = useState(() => sessionRef?.current?.seeds || {});
  const [resetTick, setResetTick] = useState(0);
  const [solvedKeys, setSolvedKeys] = useState(
    () => new Set(sessionRef?.current?.solvedKeys || [])
  );
  const localWorkspacesRef = useRef({});
  const seed = seedsMap[`${unitId}-${level}`] ?? 1;
  const [rightTab, setRightTab] = useState(() => sessionRef?.current?.rightTab || 'visual'); // 'visual' | 'code' | 'guide'
  const [mobileTab, setMobileTab] = useState('blocks'); // 'blocks' | 'visual' | 'code' | 'guide'
  const [showPickerModal, setShowPickerModal] = useState(false);
  const [showZoomStage, setShowZoomStage] = useState(false);
  const [showHintBox, setShowHintBox] = useState(false);
  const [codes, setCodes] = useState({ js: '', python: '' });
  const [quota, setQuota] = useState({ used: 0, max: Infinity, remaining: Infinity });
  const [evalResult, setEvalResult] = useState(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [hoverCoord, setHoverCoord] = useState(null);
  const [movieTime, setMovieTime] = useState(0);
  const [playedTracks, setPlayedTracks] = useState([]);

  const wsRef = useRef(null);
  const canvasRef = useRef(null);
  const zoomCanvasRef = useRef(null);
  const abortCtrlRef = useRef(null);
  const stepCtrlRef = useRef(null);
  const speedMsRef = useRef(SPEED_MS[speed] ?? SPEED_MS.normal);
  const mutedRef = useRef(Boolean(muted));

  speedMsRef.current = SPEED_MS[speed] ?? SPEED_MS.normal;
  mutedRef.current = Boolean(muted);

  const unitMeta = useMemo(
    () => GAMES_UNITS.find((u) => u.id === unitId) || GAMES_UNITS[1],
    [unitId]
  );
  const suite = useMemo(() => buildGameChallenge(unitId, level, seed), [unitId, level, seed]);
  const toolboxDef = useMemo(
    () => buildGameToolbox(unitId, suite.config, lang),
    [unitId, suite.config, lang]
  );

  const [visualData, setVisualData] = useState(() => createInitialPreview(unitId, suite));
  const visualRef = useRef(visualData);

  const paintVisual = useCallback((nextVisual) => {
    const data = nextVisual || visualRef.current;
    visualRef.current = data;
    if (!data || data.kind === 'puzzle' || data.kind === 'music') return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const canvas of [canvasRef.current, zoomCanvasRef.current]) {
      if (!canvas) continue;
      if (canvas.width !== STAGE_WIDTH * dpr || canvas.height !== STAGE_HEIGHT * dpr) {
        canvas.width = STAGE_WIDTH * dpr;
        canvas.height = STAGE_HEIGHT * dpr;
      }
      const ctx = canvas.getContext('2d');
      ctx.save();
      ctx.scale(dpr, dpr);
      if (data.kind === 'stage') {
        renderStage(ctx, STAGE_WIDTH, STAGE_HEIGHT, data.state);
      } else if (data.kind === 'game') {
        renderGameStage(ctx, STAGE_WIDTH, STAGE_HEIGHT, data.state);
      }
      ctx.restore();
    }
  }, []);

  useEffect(() => {
    const unsub = preloadStageAssets(() => paintVisual());
    return unsub;
  }, [paintVisual]);

  useEffect(() => {
    const next = createInitialPreview(unitId, suite);
    visualRef.current = next;
    setVisualData(next);
    setEvalResult(null);
    setShowHintBox(false);
    setMovieTime(0);
    setPlayedTracks([]);
    setQuota({
      used: 0,
      max: suite.config.maxBlocks ?? Infinity,
      remaining: suite.config.maxBlocks ?? Infinity,
    });
    requestAnimationFrame(() => paintVisual(next));
  }, [unitId, level, seed, resetTick, suite, paintVisual]);

  useEffect(() => {
    requestAnimationFrame(() => paintVisual());
  }, [rightTab, mobileTab, visualData, showZoomStage, paintVisual]);

  const getWorkspacesStore = useCallback(() => {
    if (sessionRef?.current) {
      if (!sessionRef.current.workspaces) sessionRef.current.workspaces = {};
      return sessionRef.current.workspaces;
    }
    return localWorkspacesRef.current;
  }, [sessionRef]);

  const persistWorkspaceForKey = useCallback(
    (targetKey, serializedState) => {
      if (!targetKey || !serializedState) return;
      getWorkspacesStore()[targetKey] = serializedState;
      onSessionChange?.(sessionRef?.current);
    },
    [getWorkspacesStore, sessionRef, onSessionChange]
  );

  const persistCurrentWorkspace = useCallback(() => {
    if (!wsRef.current) return;
    try {
      const json = Blockly.serialization.workspaces.save(wsRef.current);
      persistWorkspaceForKey(`${unitId}-${level}`, json);
    } catch {
      /* abaikan */
    }
  }, [unitId, level, persistWorkspaceForKey]);

  useEffect(() => {
    if (!sessionRef?.current) return;
    sessionRef.current.unitId = unitId;
    sessionRef.current.level = level;
    sessionRef.current.seeds = seedsMap;
    sessionRef.current.solvedKeys = Array.from(solvedKeys);
    sessionRef.current.rightTab = rightTab;
    onSessionChange?.(sessionRef.current);
  }, [sessionRef, unitId, level, seedsMap, solvedKeys, rightTab, onSessionChange]);

  const stopExecution = useCallback(() => {
    abortCtrlRef.current?.abort();
  }, []);

  useEffect(() => () => abortCtrlRef.current?.abort(), []);

  useEffect(() => {
    const flush = () => persistCurrentWorkspace();
    window.addEventListener('pagehide', flush);
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      window.removeEventListener('beforeunload', flush);
    };
  }, [persistCurrentWorkspace]);

  const selectUnitAndLevel = (nextUnitId, nextLevel = 1) => {
    const targetUnit = GAMES_UNITS.find((u) => u.id === nextUnitId);
    if (!targetUnit) return;
    persistCurrentWorkspace();
    abortCtrlRef.current?.abort();
    const clampedLv = Math.max(1, Math.min(targetUnit.levels, nextLevel));
    setUnitId(nextUnitId);
    setLevel(clampedLv);
    setShowPickerModal(false);
  };

  const handleShuffleVariant = () => {
    abortCtrlRef.current?.abort();
    const lvKey = `${unitId}-${level}`;
    delete getWorkspacesStore()[lvKey];
    setSeedsMap((prev) => ({ ...prev, [lvKey]: (prev[lvKey] ?? 1) + 1 }));
  };

  const handleResetWorkspace = () => {
    abortCtrlRef.current?.abort();
    delete getWorkspacesStore()[`${unitId}-${level}`];
    onSessionChange?.(sessionRef?.current);
    setConfirmClearAll(false);
    setEvalResult(null);
    setResetTick((t) => t + 1);
  };

  const handleResetAllAnswers = () => {
    if (!confirmClearAll) {
      setConfirmClearAll(true);
      return;
    }
    abortCtrlRef.current?.abort();
    const store = getWorkspacesStore();
    for (const k of Object.keys(store)) delete store[k];
    if (sessionRef?.current) {
      sessionRef.current.seeds = {};
      sessionRef.current.solvedKeys = [];
      onSessionChange?.(sessionRef.current);
    }
    setSeedsMap({});
    setSolvedKeys(new Set());
    setConfirmClearAll(false);
    setEvalResult(null);
    setPlayedTracks([]);
    setResetTick((t) => t + 1);
  };

  useEffect(() => {
    if (!confirmClearAll) return undefined;
    const t = setTimeout(() => setConfirmClearAll(false), 5000);
    return () => clearTimeout(t);
  }, [confirmClearAll]);

  const handleMovieScrub = (nextT) => {
    setMovieTime(nextT);
    const frame = wsRef.current ? evaluateMovieFrame(wsRef.current, nextT) : { shapes: [] };
    const next = {
      kind: 'game',
      state: {
        mode: 'movie',
        t: nextT,
        shapes: frame.shapes || [],
        targetShapes: suite.primary.targetFn ? suite.primary.targetFn(nextT) : [],
      },
    };
    visualRef.current = next;
    paintVisual(next);
  };

  const executeChallenge = useCallback(
    async (inStepMode) => {
      if (running || !wsRef.current) return;
      unlockAudio();

      setRightTab('visual');
      if (!inStepMode && typeof window !== 'undefined' && window.innerWidth <= 960) {
        setMobileTab('visual');
      }

      if (unitId === 'puzzle') {
        const res = evaluatePuzzleWorkspace(wsRef.current, suite);
        setEvalResult(res);
        if (res.passed) {
          setSolvedKeys((prev) => new Set(prev).add(`puzzle-1`));
        }
        return;
      }

      abortCtrlRef.current?.abort();
      const ctrl = new AbortController();
      abortCtrlRef.current = ctrl;
      const stepCtrl = createStepController(inStepMode);
      stepCtrlRef.current = stepCtrl;

      const freshPreview = createInitialPreview(unitId, suite);
      visualRef.current = freshPreview;
      setVisualData(freshPreview);
      paintVisual(freshPreview);

      setEvalResult(null);
      if (unitId === 'music') setPlayedTracks([]);
      onRunStateChange({ running: true, stepping: inStepMode, stepInfo: null });

      let outcome;
      const commonOpts = {
        speedMsRef,
        mutedRef,
        signal: ctrl.signal,
        stepController: stepCtrl,
        onStepPause: (info) =>
          onRunStateChange({ running: true, stepping: true, stepInfo: info }),
        onHighlight: (id) => {
          try {
            wsRef.current?.highlightBlock?.(id);
          } catch {
            /* abaikan */
          }
        },
      };

      if (unitId === 'maze') {
        outcome = await runMazeChallenge(wsRef.current, suite, {
          ...commonOpts,
          onStageUpdate: (st) => {
            const next = { kind: 'game', state: st };
            visualRef.current = next;
            paintVisual(next);
          },
        });
      } else if (unitId === 'bird') {
        outcome = await runBirdChallenge(wsRef.current, suite, {
          ...commonOpts,
          onStageUpdate: (st) => {
            const next = { kind: 'game', state: st };
            visualRef.current = next;
            paintVisual(next);
          },
        });
      } else if (unitId === 'turtle') {
        outcome = await runTurtleChallenge(wsRef.current, suite, {
          ...commonOpts,
          onCanvasDraw: (st) => {
            const next = { kind: 'stage', state: st };
            visualRef.current = next;
            paintVisual(next);
          },
        });
      } else if (unitId === 'movie') {
        outcome = await runMovieChallenge(wsRef.current, suite, {
          ...commonOpts,
          onStageUpdate: (st) => {
            setMovieTime(st.t);
            const next = { kind: 'game', state: st };
            visualRef.current = next;
            paintVisual(next);
          },
        });
      } else {
        outcome = await runMusicChallenge(wsRef.current, suite, {
          ...commonOpts,
          onTracksProgress: (tracks) => setPlayedTracks(tracks),
        });
        if (outcome?.playedTracks) setPlayedTracks(outcome.playedTracks);
      }

      stepCtrlRef.current = null;
      onRunStateChange({ running: false, stepping: false, stepInfo: null });
      setEvalResult(outcome);
      if (outcome?.passed) {
        setSolvedKeys((prev) => new Set(prev).add(`${unitId}-${level}`));
      }
    },
    [unitId, level, suite, running, onRunStateChange, paintVisual]
  );

  const handleStep = useCallback(() => {
    if (running && stepping) {
      stepCtrlRef.current?.step();
      return;
    }
    executeChallenge(true);
  }, [running, stepping, executeChallenge]);

  const handleContinue = useCallback(() => {
    if (!running || !stepping) return;
    onRunStateChange({ running: true, stepping: false, stepInfo: null });
    if (typeof window !== 'undefined' && window.innerWidth <= 960) {
      setMobileTab('visual');
    }
    stepCtrlRef.current?.continueRun();
  }, [running, stepping, onRunStateChange]);

  if (actionsRef) {
    actionsRef.current = {
      run: () => executeChallenge(false),
      step: handleStep,
      continueRun: handleContinue,
      stop: stopExecution,
      save: persistCurrentWorkspace,
    };
  }

  const canStepNow =
    unitId === 'maze' || unitId === 'bird' || unitId === 'turtle';

  const runLabelNow =
    unitId === 'puzzle' ? 'Periksa' : unitId === 'music' ? 'Putar' : 'Jalankan';

  useEffect(() => {
    onUnitHeaderMeta?.({ canStep: canStepNow, runLabel: runLabelNow });
  }, [canStepNow, runLabelNow, onUnitHeaderMeta]);

  const handleNextStep = () => {
    if (level < unitMeta.levels) {
      selectUnitAndLevel(unitId, level + 1);
      if (typeof window !== 'undefined' && window.innerWidth <= 960) {
        setMobileTab('blocks');
      }
      return;
    }
    const idx = GAMES_UNITS.findIndex((u) => u.id === unitId);
    const nextUnit = GAMES_UNITS[idx + 1];
    if (nextUnit) {
      selectUnitAndLevel(nextUnit.id, 1);
      if (typeof window !== 'undefined' && window.innerWidth <= 960) {
        setMobileTab('blocks');
      }
    } else {
      onGoStudio?.();
    }
  };

  const isLastReadyUnit = unitId === 'music' && level === 10;
  const maxQuota = suite.config.maxBlocks;
  const hasQuota = Number.isFinite(maxQuota);
  const quotaOver = hasQuota && quota.used > maxQuota;

  const handleStageMouseMove = (e) => {
    if (unitId !== 'bird' && unitId !== 'movie') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const pad = unitId === 'movie' ? 26 : 28;
    const px = ((e.clientX - rect.left) / rect.width) * STAGE_WIDTH;
    const py = ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT;
    const gx = Math.round(((px - pad) / (STAGE_WIDTH - pad * 2)) * 100);
    const gy = Math.round(((STAGE_HEIGHT - pad - py) / (STAGE_HEIGHT - pad * 2)) * 100);
    if (gx >= 0 && gx <= 100 && gy >= 0 && gy <= 100) {
      setHoverCoord({ x: gx, y: gy });
    } else {
      setHoverCoord(null);
    }
  };

  const selectMobileGameTab = (t) => {
    setMobileTab(t);
    if (t !== 'blocks') setRightTab(t);
  };

  const renderLevelPickerBody = () => (
    <div className="bs-games-units-grid">
      {GAMES_UNITS.map((u) => {
        const activeUnit = u.id === unitId;
        const unitSolvedCount = Array.from({ length: u.levels }, (_, i) =>
          solvedKeys.has(`${u.id}-${i + 1}`)
        ).filter(Boolean).length;
        return (
          <div key={u.id} className={`bs-gunit-card ${activeUnit ? 'on' : ''}`}>
            <div className="bs-gunit-head">
              <div className="bs-gunit-title">
                <span className="bs-gunit-num" style={{ background: u.accent }}>
                  {u.number}
                </span>
                <div>
                  <b>{u.title}</b>
                  <small>{u.subtitle}</small>
                </div>
              </div>
              <span className="bs-gunit-prog">
                {unitSolvedCount}/{u.levels}
              </span>
            </div>
            <div className="bs-gunit-levels">
              {Array.from({ length: u.levels }, (_, i) => i + 1).map((lv) => {
                const isCurr = activeUnit && level === lv;
                const isSolved = solvedKeys.has(`${u.id}-${lv}`);
                return (
                  <button
                    key={lv}
                    type="button"
                    className={`bs-glv-btn ${isCurr ? 'on' : ''} ${isSolved ? 'done' : ''}`}
                    onClick={() => selectUnitAndLevel(u.id, lv)}
                  >
                    {lv}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  const hasCanvasStage = unitId !== 'puzzle' && unitId !== 'music';

  const activeLevelKey = `${unitId}-${level}`;
  const savedWorkspaceState = getWorkspacesStore()[activeLevelKey];
  const rawInitialState = savedWorkspaceState || suite.primary.initialState || { blocks: { blocks: [] } };
  const initialStateForEditor = unitId === 'music' ? migrateLegacyMusicState(rawInitialState) : rawInitialState;

  return (
    <div className="bs-games-wrap" data-games-mobile-view={mobileTab}>
      {/* Bar Unit & Level untuk Desktop */}
      <div className="bs-games-bar bs-desktop-only">
        <div className="bs-games-units-row">
          {GAMES_UNITS.map((u) => {
            const active = u.id === unitId;
            return (
              <button
                key={u.id}
                type="button"
                className={`bs-gunit-pill ${active ? 'on' : ''}`}
                style={active ? { borderColor: u.accent, color: u.accent } : undefined}
                onClick={() => selectUnitAndLevel(u.id, u.id === unitId ? level : 1)}
              >
                <span className="bs-gunit-dot" style={{ background: u.accent }} />
                <span>
                  {u.number}. {u.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="bs-games-lv-row">
          <div className="bs-games-lvs">
            {Array.from({ length: unitMeta.levels }, (_, i) => i + 1).map((lv) => {
              const isSolved = solvedKeys.has(`${unitId}-${lv}`);
              return (
                <button
                  key={lv}
                  type="button"
                  className={`bs-glv-btn ${level === lv ? 'on' : ''} ${isSolved ? 'done' : ''}`}
                  onClick={() => selectUnitAndLevel(unitId, lv)}
                  title={`Level ${lv}`}
                >
                  {lv}
                </button>
              );
            })}
          </div>

          <div className="bs-games-tools">
            {hasQuota && (
              <span className={`bs-quota-pill ${quotaOver ? 'over' : ''}`}>
                Blok: {quota.used} / {maxQuota}
              </span>
            )}
            <button
              type="button"
              className="bs-btn bs-btn-sm"
              onClick={handleShuffleVariant}
              disabled={running}
              title="Acak posisi / variasi soal baru"
            >
              <Shuffle size={14} />
              <span>Acak Soal</span>
            </button>
            <button
              type="button"
              className="bs-btn bs-btn-sm"
              onClick={handleResetWorkspace}
              disabled={running}
              title="Ulangi level ini dari awal"
            >
              <RotateCcw size={14} />
              <span>Reset</span>
            </button>
            <button
              type="button"
              className={`bs-btn bs-btn-sm ${confirmClearAll ? 'danger-solid' : 'danger-soft'}`}
              onClick={handleResetAllAnswers}
              disabled={running}
              title="Bersihkan seluruh jawaban & progres semua level sebelumnya"
            >
              <Trash2 size={14} />
              <span>{confirmClearAll ? 'Yakin Hapus?' : 'Hapus Semua'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bar Ringkas untuk Mobile */}
      <div className="bs-games-mobile-bar bs-mobile-only">
        <button
          type="button"
          className="bs-btn indigo bs-gm-pick-btn"
          onClick={() => setShowPickerModal(true)}
        >
          <span>
            {unitMeta.number}. {unitMeta.title} · Lv {level}
          </span>
          <ChevronDown size={15} />
        </button>

        <div className="bs-gm-right">
          {hasQuota && (
            <span className={`bs-quota-pill ${quotaOver ? 'over' : ''}`}>
              {quota.used}/{maxQuota}
            </span>
          )}
          <button
            type="button"
            className="bs-btn bs-btn-sm"
            onClick={handleShuffleVariant}
            disabled={running}
            aria-label="Acak variasi soal"
            title="Acak Soal"
          >
            <Shuffle size={14} />
          </button>
          <button
            type="button"
            className="bs-btn bs-btn-sm"
            onClick={handleResetWorkspace}
            disabled={running}
            aria-label="Reset level"
            title="Reset Level"
          >
            <RotateCcw size={14} />
          </button>
          <button
            type="button"
            className={`bs-btn bs-btn-sm ${confirmClearAll ? 'danger-solid' : 'danger-soft'}`}
            onClick={handleResetAllAnswers}
            disabled={running}
            aria-label="Bersihkan semua jawaban sebelumnya"
            title="Bersihkan Semua Jawaban"
          >
            {confirmClearAll ? <span>Yakin?</span> : <Trash2 size={14} />}
          </button>
        </div>
      </div>

      <main className="bs-main bs-games-main">
        <section className="bs-editor-card">
          <BlocklyEditor
            key={`${unitId}-${level}-${seed}-${resetTick}`}
            lang={lang}
            fontSize={fontSize}
            fontFamily="lexend"
            renderer={renderer}
            palette="games"
            initialState={initialStateForEditor}
            toolboxOverride={toolboxDef}
            toolboxKey={`game-${unitId}-${level}`}
            maxBlocks={maxQuota}
            fitOnLoad={unitId === 'puzzle'}
            onWorkspaceReady={(ws) => {
              wsRef.current = ws;
            }}
            onCodeChange={setCodes}
            onStateChange={(json) => persistWorkspaceForKey(activeLevelKey, json)}
            onQuotaChange={setQuota}
          />
        </section>

        <aside className="bs-side-card">
          <div className="bs-tabs bs-tabs-3">
            {GAMES_TABS.map((t) => {
              const TabIcon = t.Icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`bs-tab ${rightTab === t.id ? 'on' : ''}`}
                  onClick={() => setRightTab(t.id)}
                >
                  <TabIcon size={16} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {rightTab === 'visual' && (
            <div className="bs-tab-body" data-has-result={evalResult ? 'true' : 'false'}>
              <div className="bs-game-mission-card">
                <div className="bs-game-mission-head">
                  <div>
                    <div className="bs-game-mission-kicker">
                      {unitMeta.title} · Level {level} dari {unitMeta.levels}
                      {suite.checks?.length > 0 && ' · Anti-Contek Aktif'}
                    </div>
                    <h3 className="bs-game-mission-title">{suite.config.title}</h3>
                  </div>
                  <button
                    type="button"
                    className={`bs-btn bs-btn-sm ${showHintBox ? 'indigo' : ''}`}
                    onClick={() => setShowHintBox((v) => !v)}
                  >
                    <HelpCircle size={14} />
                    <span>Petunjuk</span>
                  </button>
                </div>
                <p className="bs-game-mission-goal">{suite.config.goal}</p>
                {showHintBox && <div className="bs-game-hint-box">💡 {suite.config.hint}</div>}
              </div>

              {unitId !== 'puzzle' && (
                <div className="bs-console-head">
                  <div className="bs-seg" title="Kecepatan simulasi">
                    {SPEEDS.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        className={speed === sp.id ? 'on' : ''}
                        onClick={() => onSpeedChange(sp.id)}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '0.32rem' }}>
                    {hasCanvasStage && (
                      <button
                        type="button"
                        className="bs-btn"
                        onClick={() => setShowZoomStage(true)}
                        title="Perbesar area gambar"
                        aria-label="Perbesar area gambar"
                      >
                        <Maximize2 size={15} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="bs-btn"
                      onClick={onToggleMute}
                      title={muted ? 'Nyalakan suara' : 'Bisukan suara'}
                    >
                      {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
                    </button>
                    <button
                      type="button"
                      className="bs-btn"
                      onClick={() => {
                        const fresh = createInitialPreview(unitId, suite);
                        visualRef.current = fresh;
                        setVisualData(fresh);
                        setEvalResult(null);
                        setMovieTime(0);
                        setPlayedTracks([]);
                        paintVisual(fresh);
                      }}
                      disabled={running}
                      title="Kembalikan tampilan awal"
                    >
                      <RotateCcw size={15} />
                    </button>
                  </div>
                </div>
              )}

              {stepping && stepInfo && (
                <div className="bs-step-pill" title={stepInfo.label}>
                  Langkah #{stepInfo.stepIndex} · Siap: {stepInfo.label}
                </div>
              )}

              {hasCanvasStage && (
                <div className="bs-stage-wrap">
                  <canvas
                    ref={canvasRef}
                    className="bs-stage-canvas"
                    style={{ aspectRatio: `${STAGE_WIDTH} / ${STAGE_HEIGHT}` }}
                    onMouseMove={handleStageMouseMove}
                    onMouseLeave={() => setHoverCoord(null)}
                  />
                  {hoverCoord && (
                    <div className="bs-stage-cursor-badge">
                      x: {hoverCoord.x}, y: {hoverCoord.y}
                    </div>
                  )}
                </div>
              )}

              {unitId === 'movie' && (
                <div className="bs-movie-scrubber">
                  <label htmlFor="movie-time-range">
                    <span>Waktu</span>
                    <b>t = {movieTime} / 100</b>
                  </label>
                  <input
                    id="movie-time-range"
                    type="range"
                    min={0}
                    max={100}
                    value={movieTime}
                    disabled={running}
                    onChange={(e) => handleMovieScrub(Number(e.target.value))}
                  />
                </div>
              )}

              {unitId === 'music' && (
                <MusicStaffBoard
                  targetTracks={suite.primary.targetTracks}
                  playedTracks={playedTracks}
                  motifName={suite.primary.motifName}
                  running={running}
                  isSandbox={Boolean(suite.config.isSandbox)}
                  instLabels={INST_LABELS}
                />
              )}

              {unitId === 'puzzle' && (
                <div className="bs-puzzle-board">
                  <div className="bs-puzzle-board-title">
                    Hewan Sesi Ini (Acak 4 dari 8):
                  </div>
                  <div className="bs-puzzle-grid">
                    {(suite.primary.items || []).map((item) => {
                      const itemRes = evalResult?.items?.find((it) => it.id === item.id);
                      return (
                        <div
                          key={item.id}
                          className={`bs-puzzle-card ${
                            itemRes ? (itemRes.ok ? 'ok' : 'warn') : ''
                          }`}
                        >
                          <img src={item.img} alt={item.nameId} />
                          <div>
                            <b>{item.nameId}</b>
                            {itemRes ? (
                              <div className="bs-puz-checks">
                                <span className={itemRes.picOk ? 'ok' : 'warn'}>
                                  {itemRes.picOk ? '✓' : '•'} Gambar
                                </span>
                                <span className={itemRes.legsOk ? 'ok' : 'warn'}>
                                  {itemRes.legsOk ? '✓' : '•'} Kaki
                                </span>
                                <span className={itemRes.traitsOk ? 'ok' : 'warn'}>
                                  {itemRes.traitsOk ? '✓' : `${itemRes.traitsCount}/2`} Ciri
                                </span>
                              </div>
                            ) : (
                              <small>Pasangkan gambar, jumlah kaki &amp; 2 ciri</small>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {evalResult && (
                <div className={`bs-game-result ${evalResult.passed ? 'ok' : 'warn'}`}>
                  <div className="bs-game-res-head">
                    {evalResult.passed ? (
                      <CheckCircle2 size={18} color="#059669" />
                    ) : (
                      <XCircle size={18} color="#d97706" />
                    )}
                    <span>{evalResult.summary}</span>
                  </div>

                  {evalResult.variantResults?.length > 0 && (
                    <div className="bs-variant-badges">
                      {evalResult.variantResults.map((vr, i) => (
                        <span key={i} className={`bs-var-badge ${vr.passed ? 'ok' : 'fail'}`}>
                          {vr.passed ? '✓' : '✗'} {vr.label}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="bs-result-actions">
                    <button
                      type="button"
                      className="bs-btn bs-btn-sm"
                      onClick={() => {
                        setEvalResult(null);
                        setMobileTab('blocks');
                      }}
                    >
                      <ArrowLeft size={14} />
                      <span>Kembali ke Blok</span>
                    </button>
                    <button
                      type="button"
                      className="bs-btn bs-btn-sm danger-soft"
                      onClick={() => {
                        handleResetWorkspace();
                        setMobileTab('blocks');
                      }}
                    >
                      <RotateCcw size={14} />
                      <span>Reset Level</span>
                    </button>
                    {evalResult.passed && (
                      <button
                        type="button"
                        className="bs-btn primary bs-next-lv-btn"
                        onClick={handleNextStep}
                      >
                        <span>
                          {isLastReadyUnit ? 'Lanjut ke Blockly Studio' : 'Lanjut Level Berikutnya'}
                        </span>
                        <ArrowRight size={15} />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {rightTab === 'code' && <CodePanel codes={codes} />}

          {rightTab === 'guide' && (
            <div className="bs-tab-body">
              <div className="bs-guide-item" style={{ borderLeftColor: unitMeta.accent }}>
                <b>
                  Tujuan Level {level}: {suite.config.title}
                </b>
                <span>{suite.config.goal}</span>
              </div>
              <div className="bs-guide-item" style={{ borderLeftColor: '#0284c7' }}>
                <b>Petunjuk Penyelesaian</b>
                <span>{suite.config.hint}</span>
              </div>
              <div className="bs-guide-item" style={{ borderLeftColor: '#059669' }}>
                <b>Sistem Latihan Anti-Contek</b>
                <span>
                  Posisi atau variasi lintasan dapat diacak ulang dengan tombol Acak Soal. Pada
                  level perulangan & kondisi, program otomatis diuji di beberapa variasi posisi/peta
                  tersembunyi agar solusi tidak sekadar menghafal angka.
                </span>
              </div>
            </div>
          )}
        </aside>
      </main>

      {/* Navigasi Bawah Mobile Mode Games */}
      <nav className="bs-mobile-nav bs-mobile-nav-4 bs-mobile-only" aria-label="Navigasi Games">
        <button
          type="button"
          className={`bs-mnav-btn ${mobileTab === 'blocks' ? 'on' : ''}`}
          onClick={() => selectMobileGameTab('blocks')}
        >
          <span className="bs-mnav-ic">
            <Blocks size={19} />
          </span>
          <span>Blok</span>
        </button>
        {GAMES_TABS.map((t) => {
          const TabIcon = t.Icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`bs-mnav-btn ${mobileTab === t.id ? 'on' : ''}`}
              onClick={() => selectMobileGameTab(t.id)}
            >
              <span className="bs-mnav-ic">
                <TabIcon size={19} />
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Modal Pemilih Unit & Level di Mobile */}
      {showPickerModal && (
        <div className="bs-backdrop" onClick={() => setShowPickerModal(false)}>
          <div className="bs-modal bs-modal-wide" onClick={(e) => e.stopPropagation()}>
            <div className="bs-modal-head">
              <h2>Pilih Unit & Level Blockly Games</h2>
              <button
                type="button"
                className="bs-btn"
                onClick={() => setShowPickerModal(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            {renderLevelPickerBody()}
          </div>
        </div>
      )}

      {/* Modal Perbesar Area Gambar Stage */}
      {showZoomStage && hasCanvasStage && (
        <div className="bs-backdrop" onClick={() => setShowZoomStage(false)}>
          <div className="bs-modal bs-stage-zoom-modal" onClick={(e) => e.stopPropagation()}>
            <div className="bs-modal-head">
              <h2>
                {unitMeta.title} · Level {level} (Diperbesar)
              </h2>
              <button
                type="button"
                className="bs-btn"
                onClick={() => setShowZoomStage(false)}
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>
            <div className="bs-stage-wrap">
              <canvas
                ref={zoomCanvasRef}
                className="bs-stage-canvas"
                style={{ aspectRatio: `${STAGE_WIDTH} / ${STAGE_HEIGHT}` }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
