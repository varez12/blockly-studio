import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Blocks,
  BookOpen,
  Code2,
  Compass,
  FolderOpen,
  Play,
  StepForward,
  Terminal,
} from 'lucide-react';
import TopBar from './components/TopBar';
import BlocklyEditor from './components/BlocklyEditor';
import GamesWorkspace from './components/GamesWorkspace';
import OutputPanel from './components/OutputPanel';
import StagePanel from './components/StagePanel';
import CodePanel from './components/CodePanel';
import GuidePanel from './components/GuidePanel';
import PresetModal from './components/PresetModal';
import PromptModal from './components/PromptModal';
import ChallengeBox from './components/ChallengeBox';
import StagePickerModal from './components/StagePickerModal';
import { Blockly, FONT_SIZES, hasDrawPenBlocks, hasVisualStageBlocks, hasVisualStageState } from './lib/blocklyConfig';
import { PRESETS } from './lib/presets';
import { createStepController, runWorkspaceProgram } from './lib/runner';
import { createInitialStageState } from './lib/stageEngine';
import { unlockAudio } from './lib/soundEngine';
import { getChallengeForPreset, runChallengeCheck } from './lib/challenges';

const SPEED_MS = { slow: 200, normal: 60, fast: 8 };
const DEFAULT_STAGE = { sprite: 'robot', background: 'grid', softBackdrop: false };
const SIDE_TABS = [
  { id: 'stage', label: 'Panggung', Icon: Compass },
  { id: 'output', label: 'Output', Icon: Terminal },
  { id: 'code', label: 'Kode', Icon: Code2 },
  { id: 'guide', label: 'Panduan', Icon: BookOpen },
];

function clearLegacyStorage() {
  try {
    localStorage.removeItem('bs_workspace_autosave_v1');
    localStorage.removeItem('bs_active_preset_v1');
    localStorage.removeItem('bs_stage_defaults_v1');
  } catch {
    /* abaikan */
  }
}

export default function App() {
  const initialBoot = useMemo(() => {
    clearLegacyStorage();
    return { state: PRESETS[0].state, presetId: null };
  }, []);
  const initialStage = DEFAULT_STAGE;

  const [lang, setLang] = useState('en');
  const [fontSize, setFontSize] = useState('md');
  const [renderer, setRenderer] = useState('thrasos');
  const [palette, setPalette] = useState('segar');
  const [sideTab, setSideTab] = useState(() =>
    hasVisualStageState(initialBoot.state) ? 'stage' : 'output'
  );
  const [codes, setCodes] = useState({ js: '', python: '' });
  const [outputText, setOutputText] = useState('');
  const [vars, setVars] = useState([]);
  const [traceRows, setTraceRows] = useState([]);
  const [traceVars, setTraceVars] = useState([]);
  const [traceTruncated, setTraceTruncated] = useState(false);
  const [runError, setRunError] = useState(null);
  const [running, setRunning] = useState(false);
  const [stepping, setStepping] = useState(false);
  const [stepInfo, setStepInfo] = useState(null);
  const [showPresets, setShowPresets] = useState(false);
  const [stagePickerTab, setStagePickerTab] = useState(null);
  const [loadSignal, setLoadSignal] = useState(null);
  const [promptState, setPromptState] = useState(null);
  const [stageDefaults, setStageDefaults] = useState(initialStage);
  const [stageState, setStageState] = useState(() =>
    createInitialStageState({
      ...initialStage,
      penDown: JSON.stringify(initialBoot.state).includes('"turtle_'),
    })
  );
  const [speed, setSpeed] = useState('normal');
  const [muted, setMuted] = useState(false);
  const [activePresetId, setActivePresetId] = useState(initialBoot.presetId);
  const [challengeResult, setChallengeResult] = useState(null);
  const [checkingChallenge, setCheckingChallenge] = useState(false);
  const [appMode, setAppMode] = useState('studio');
  const [gamesRun, setGamesRun] = useState({ running: false, stepping: false, stepInfo: null });
  const [gamesHeaderMeta, setGamesHeaderMeta] = useState({ canStep: true, runLabel: 'Jalankan' });
  const [mobileTab, setMobileTab] = useState('blocks');
  const [hasBlocks, setHasBlocks] = useState(false);
  const [flyoutOpen, setFlyoutOpen] = useState(false);

  const wsRef = useRef(null);
  const studioSavedStateRef = useRef(initialBoot.state);
  const gamesSessionRef = useRef({
    unitId: 'maze',
    level: 1,
    seeds: {},
    workspaces: {},
    solvedKeys: [],
  });
  const gamesActionsRef = useRef({});
  const promptResolveRef = useRef(null);
  const speedMsRef = useRef(SPEED_MS.normal);
  const mutedRef = useRef(false);
  const abortCtrlRef = useRef(null);
  const stepCtrlRef = useRef(null);
  const stagePainterRef = useRef(null);

  const selectMobileTab = (tab) => {
    setMobileTab(tab);
    if (tab !== 'blocks') setSideTab(tab);
  };

  const sz = FONT_SIZES[fontSize] || FONT_SIZES.md;
  const activeChallenge = getChallengeForPreset(activePresetId);

  const askInModal = (message, isNumber) =>
    new Promise((resolve) => {
      promptResolveRef.current = resolve;
      setPromptState({ message, isNumber });
    });

  const startExecution = async (inStepMode) => {
    if (!wsRef.current || running) return;
    unlockAudio();
    const isStageProgram = hasVisualStageBlocks(wsRef.current);
    const resultTab = isStageProgram ? 'stage' : 'output';
    setSideTab(resultTab);
    if (!inStepMode && typeof window !== 'undefined' && window.innerWidth <= 960) {
      setMobileTab(resultTab);
    }
    abortCtrlRef.current?.abort();
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;
    const stepCtrl = createStepController(inStepMode);
    stepCtrlRef.current = stepCtrl;

    setStageState(
      createInitialStageState({
        ...stageDefaults,
        penDown: hasDrawPenBlocks(wsRef.current),
      })
    );
    setRunning(true);
    setStepping(inStepMode);
    setStepInfo(null);
    setRunError(null);
    setOutputText('');
    setVars([]);
    setTraceRows([]);
    setTraceVars([]);
    setTraceTruncated(false);

    let acc = '';
    const res = await runWorkspaceProgram(wsRef.current, {
      initialStage: stageDefaults,
      onPrint: (txt, newline) => {
        acc += newline ? `${txt}\n` : txt;
        setOutputText(acc);
      },
      onAsk: askInModal,
      onCanvasDraw: (snap) => stagePainterRef.current?.(snap),
      onStageMetrics: setStageState,
      speedMsRef,
      mutedRef,
      signal: ctrl.signal,
      stepController: stepCtrl,
      onStepPause: setStepInfo,
      onTraceUpdate: (rows, vList, trunc) => {
        setTraceRows(rows);
        setTraceVars(vList);
        setTraceTruncated(trunc);
      },
      onHighlight: (id) => {
        try {
          wsRef.current?.highlightBlock?.(id);
        } catch {
          /* abaikan */
        }
      },
    });

    stepCtrlRef.current = null;
    setRunning(false);
    setStepping(false);
    setStepInfo(null);
    setVars(res.vars);
    setTraceRows(res.trace);
    setTraceVars(res.traceVars);
    setTraceTruncated(res.traceTruncated);
    if (res.error) setRunError(res.error);
  };

  const handleRun = () => startExecution(false);

  const handleStep = () => {
    if (running && stepping) {
      stepCtrlRef.current?.step();
      return;
    }
    startExecution(true);
  };

  const handleContinue = () => {
    if (!running || !stepping) return;
    setStepping(false);
    setStepInfo(null);
    if (typeof window !== 'undefined' && window.innerWidth <= 960 && wsRef.current) {
      const resultTab = hasVisualStageBlocks(wsRef.current) ? 'stage' : 'output';
      setSideTab(resultTab);
      setMobileTab(resultTab);
    }
    stepCtrlRef.current?.continueRun();
  };

  const handleStop = () => {
    abortCtrlRef.current?.abort();
  };

  const handleCheckChallenge = async () => {
    if (!wsRef.current || !activeChallenge || running || checkingChallenge) return;
    setCheckingChallenge(true);
    try {
      const res = await runChallengeCheck(activeChallenge.id, wsRef.current);
      setChallengeResult(res);
    } finally {
      setCheckingChallenge(false);
    }
  };

  const updateStageDefaults = (patch) => {
    const next = { ...stageDefaults, ...patch };
    setStageDefaults(next);
    setStageState((prev) => ({
      ...prev,
      sprite: next.sprite,
      background: next.background,
      softBackdrop: next.softBackdrop,
    }));
  };

  const handleExport = () => {
    if (!wsRef.current) return;
    const data = Blockly.serialization.workspaces.save(wsRef.current);
    const payload = { ...data, stage: stageDefaults };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'latihan-blockly.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed && parsed.blocks) {
          abortCtrlRef.current?.abort();
          if (parsed.stage && typeof parsed.stage === 'object') {
            updateStageDefaults({
              sprite: parsed.stage.sprite || 'robot',
              background: parsed.stage.background || 'grid',
              softBackdrop: Boolean(parsed.stage.softBackdrop),
            });
          }
          setLoadSignal({ id: Date.now(), state: parsed });
          setActivePresetId(null);
          setChallengeResult(null);
          setSideTab(hasVisualStageState(parsed) ? 'stage' : 'output');
          setMobileTab('blocks');
          setTraceRows([]);
          setTraceVars([]);
          setTraceTruncated(false);
          setRunError(null);
        } else {
          setRunError('Format file tidak sesuai (harus file .json simpanan Blockly Studio).');
        }
      } catch {
        setRunError('Gagal membaca file proyek.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClear = () => {
    if (!wsRef.current) return;
    abortCtrlRef.current?.abort();
    setStageState(createInitialStageState(stageDefaults));
    setActivePresetId(null);
    setChallengeResult(null);
    if (wsRef.current.getAllBlocks(false).length > 0) {
      studioSavedStateRef.current = PRESETS[0].state;
      setLoadSignal({ id: Date.now(), state: PRESETS[0].state });
      setOutputText('');
      setVars([]);
      setTraceRows([]);
      setTraceVars([]);
      setTraceTruncated(false);
      setRunError(null);
    }
  };

  const handleAppModeChange = (nextMode) => {
    if (nextMode === appMode) return;
    abortCtrlRef.current?.abort();
    if (appMode === 'games') {
      gamesActionsRef.current?.save?.();
    }
    gamesActionsRef.current?.stop?.();
    setLoadSignal(null);
    if (nextMode === 'studio') {
      studioSavedStateRef.current = PRESETS[0].state;
      setActivePresetId(null);
      setChallengeResult(null);
      setOutputText('');
      setVars([]);
      setTraceRows([]);
      setTraceVars([]);
      setTraceTruncated(false);
      setRunError(null);
      setHasBlocks(false);
      setStageState(createInitialStageState(stageDefaults));
    }
    setRunning(false);
    setStepping(false);
    setStepInfo(null);
    setGamesRun({ running: false, stepping: false, stepInfo: null });
    setAppMode(nextMode);
  };

  const handleGamesRunState = useCallback((next) => setGamesRun(next), []);
  const handleGamesMeta = useCallback((meta) => setGamesHeaderMeta(meta), []);

  const isGames = appMode === 'games';
  const activeRunning = isGames ? gamesRun.running : running;
  const activeStepping = isGames ? gamesRun.stepping : stepping;
  const activeStepInfo = isGames ? gamesRun.stepInfo : stepInfo;
  const dispatchRun = () => (isGames ? gamesActionsRef.current.run?.() : handleRun());
  const dispatchStep = () => (isGames ? gamesActionsRef.current.step?.() : handleStep());
  const dispatchContinue = () =>
    isGames ? gamesActionsRef.current.continueRun?.() : handleContinue();
  const dispatchStop = () => (isGames ? gamesActionsRef.current.stop?.() : handleStop());

  return (
    <div
      className="studio-shell"
      data-app-mode={appMode}
      data-mobile-view={mobileTab}
      style={{
        '--code-fs': sz.codeSize,
        '--tree-fs': `${sz.treeSize}px`,
      }}
    >
      <TopBar
        appMode={appMode}
        onAppModeChange={handleAppModeChange}
        allowStep={isGames ? gamesHeaderMeta.canStep : true}
        runLabel={isGames ? gamesHeaderMeta.runLabel : 'Jalankan'}
        lang={lang}
        onLangChange={setLang}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        renderer={renderer}
        onToggleRenderer={() => setRenderer((r) => (r === 'thrasos' ? 'geras' : 'thrasos'))}
        palette={palette}
        onTogglePalette={() => setPalette((p) => (p === 'segar' ? 'soft' : 'segar'))}
        onOpenPresets={() => setShowPresets(true)}
        onImportFile={handleImport}
        onExportFile={handleExport}
        onClear={handleClear}
        onRun={dispatchRun}
        onStep={dispatchStep}
        onContinue={dispatchContinue}
        onStop={dispatchStop}
        running={activeRunning}
        stepping={activeStepping}
      />

      {activeRunning && activeStepping && (
        <div className="bs-mobile-stepbar bs-mobile-only">
          <div className="bs-stepbar-info" title={activeStepInfo?.label || ''}>
            <span className="bs-stepbar-num">Langkah #{activeStepInfo?.stepIndex ?? 0}</span>
            <span className="bs-stepbar-lbl">
              {activeStepInfo?.label ? `Siap: ${activeStepInfo.label}` : 'Memulai…'}
            </span>
          </div>
          <div className="bs-stepbar-actions">
            <button
              type="button"
              className="bs-btn indigo"
              onClick={dispatchStep}
              title="Jalankan 1 blok berikutnya"
            >
              <StepForward size={15} />
              <span>Langkah</span>
            </button>
            <button
              type="button"
              className="bs-btn primary"
              onClick={dispatchContinue}
              title="Lanjutkan eksekusi sampai selesai"
            >
              <Play size={14} fill="currentColor" />
              <span>Lanjut</span>
            </button>
          </div>
        </div>
      )}

      {isGames ? (
        <GamesWorkspace
          lang={lang}
          fontSize={fontSize}
          renderer={renderer}
          palette={palette}
          speed={speed}
          sessionRef={gamesSessionRef}
          onSpeedChange={(next) => {
            setSpeed(next);
            speedMsRef.current = SPEED_MS[next] ?? SPEED_MS.normal;
          }}
          muted={muted}
          onToggleMute={() => {
            const next = !muted;
            mutedRef.current = next;
            setMuted(next);
            if (!next) unlockAudio();
          }}
          running={gamesRun.running}
          stepping={gamesRun.stepping}
          stepInfo={gamesRun.stepInfo}
          onRunStateChange={handleGamesRunState}
          actionsRef={gamesActionsRef}
          onUnitHeaderMeta={handleGamesMeta}
          onGoStudio={() => handleAppModeChange('studio')}
        />
      ) : (
        <>
          <main className="bs-main">
            <section className="bs-editor-card">
              <BlocklyEditor
                lang={lang}
                fontSize={fontSize}
                fontFamily="lexend"
                renderer={renderer}
                palette={palette}
                initialState={studioSavedStateRef.current}
                loadSignal={loadSignal}
                onWorkspaceReady={(ws) => {
                  wsRef.current = ws;
                }}
                onCodeChange={setCodes}
                onBlockCountChange={(count) => setHasBlocks(count > 0)}
                onFlyoutChange={setFlyoutOpen}
              />
              {!hasBlocks && !running && !flyoutOpen && (
                <div className="bs-empty-hint">
                  <span>Kanvas masih kosong</span>
                  <button
                    type="button"
                    className="bs-btn indigo bs-empty-hint-btn"
                    onClick={() => setShowPresets(true)}
                  >
                    <FolderOpen size={15} />
                    <span>Contoh Latihan</span>
                  </button>
                </div>
              )}
            </section>

        <aside className="bs-side-card">
          <div className="bs-tabs">
            {SIDE_TABS.map((t) => {
              const TabIcon = t.Icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  className={`bs-tab ${sideTab === t.id ? 'on' : ''}`}
                  onClick={() => setSideTab(t.id)}
                >
                  <TabIcon size={16} />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>

          {(sideTab === 'output' || sideTab === 'stage') && activeChallenge && (
            <ChallengeBox
              key={activeChallenge.id}
              challenge={activeChallenge}
              result={challengeResult}
              checking={checkingChallenge}
              disabled={running}
              onCheck={handleCheckChallenge}
              onDismissResult={() => setChallengeResult(null)}
              onBackToBlocks={() => {
                setChallengeResult(null);
                setMobileTab('blocks');
              }}
              onResetCanvas={handleClear}
            />
          )}

          {sideTab === 'stage' && (
            <StagePanel
              stageState={stageState}
              painterRef={stagePainterRef}
              running={running}
              stepping={stepping}
              stepInfo={stepInfo}
              speed={speed}
              onSpeedChange={(next) => {
                setSpeed(next);
                speedMsRef.current = SPEED_MS[next] ?? SPEED_MS.normal;
              }}
              muted={muted}
              onToggleMute={() => {
                const next = !muted;
                mutedRef.current = next;
                setMuted(next);
                if (!next) unlockAudio();
              }}
              softBackdrop={stageDefaults.softBackdrop}
              onToggleSoftBackdrop={() =>
                updateStageDefaults({ softBackdrop: !stageDefaults.softBackdrop })
              }
              onOpenPicker={(tab) => setStagePickerTab(tab)}
              onResetStage={() =>
                setStageState(
                  createInitialStageState({
                    ...stageDefaults,
                    penDown: hasDrawPenBlocks(wsRef.current),
                  })
                )
              }
              outputText={outputText}
              error={runError}
            />
          )}

          {sideTab === 'output' && (
            <OutputPanel
              outputText={outputText}
              vars={vars}
              traceRows={traceRows}
              traceVars={traceVars}
              traceTruncated={traceTruncated}
              error={runError}
              running={running}
              stepping={stepping}
              stepInfo={stepInfo}
              onClearOutput={() => {
                setOutputText('');
                setVars([]);
                setTraceRows([]);
                setTraceVars([]);
                setTraceTruncated(false);
                setRunError(null);
              }}
            />
          )}

          {sideTab === 'code' && <CodePanel codes={codes} />}
          {sideTab === 'guide' && <GuidePanel />}
        </aside>
      </main>

      <nav className="bs-mobile-nav bs-mobile-only" aria-label="Navigasi tampilan">
        <button
          type="button"
          className={`bs-mnav-btn ${mobileTab === 'blocks' ? 'on' : ''}`}
          onClick={() => selectMobileTab('blocks')}
        >
          <span className="bs-mnav-ic">
            <Blocks size={19} />
          </span>
          <span>Blok</span>
        </button>
        {SIDE_TABS.map((t) => {
          const TabIcon = t.Icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`bs-mnav-btn ${mobileTab === t.id ? 'on' : ''}`}
              onClick={() => selectMobileTab(t.id)}
            >
              <span className="bs-mnav-ic">
                <TabIcon size={19} />
              </span>
              <span>{t.label}</span>
            </button>
          );
        })}
      </nav>
      </>
      )}

      {showPresets && (
        <PresetModal
          onPick={(p) => {
            abortCtrlRef.current?.abort();
            setStageState(
              createInitialStageState({
                ...stageDefaults,
                penDown: JSON.stringify(p.state).includes('"turtle_'),
              })
            );
            setLoadSignal({ id: Date.now(), state: p.state });
            const nextId = p.id === 'empty' ? null : p.id;
            setActivePresetId(nextId);
            setChallengeResult(null);
            setOutputText('');
            setVars([]);
            setTraceRows([]);
            setTraceVars([]);
            setTraceTruncated(false);
            setRunError(null);
            setShowPresets(false);
            setSideTab(hasVisualStageState(p.state) ? 'stage' : 'output');
            setMobileTab('blocks');
          }}
          onClose={() => setShowPresets(false)}
        />
      )}

      {stagePickerTab && (
        <StagePickerModal
          initialTab={stagePickerTab}
          selectedSprite={stageState.sprite}
          selectedBackdrop={stageState.background}
          onPickSprite={(id) => updateStageDefaults({ sprite: id })}
          onPickBackdrop={(id) => updateStageDefaults({ background: id })}
          onClose={() => setStagePickerTab(null)}
        />
      )}

      <PromptModal
        promptState={promptState}
        onConfirm={(val) => {
          setPromptState(null);
          promptResolveRef.current?.(val);
        }}
        onCancel={() => {
          setPromptState(null);
          promptResolveRef.current?.(null);
        }}
      />
    </div>
  );
}
