import { useCallback, useEffect, useRef, useState } from 'react';
import { Contrast, ImageDown, Maximize2, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import { getBackdropMeta, getSpriteMeta } from '../lib/stageCatalog';
import { preloadStageAssets, renderStage, STAGE_HEIGHT, STAGE_WIDTH } from '../lib/stageEngine';
import { BackdropThumb } from './StagePickerModal';

const SPEEDS = [
  { id: 'slow', label: 'Pelan' },
  { id: 'normal', label: 'Normal' },
  { id: 'fast', label: 'Cepat' },
];

export default function StagePanel({
  stageState,
  painterRef,
  running,
  stepping,
  stepInfo,
  speed,
  onSpeedChange,
  muted,
  onToggleMute,
  softBackdrop,
  onToggleSoftBackdrop,
  onOpenPicker,
  onResetStage,
  outputText,
  error,
}) {
  const canvasRef = useRef(null);
  const zoomCanvasRef = useRef(null);
  const latestStateRef = useRef(stageState);
  const [hoverPos, setHoverPos] = useState(null);
  const [expanded, setExpanded] = useState(false);

  latestStateRef.current = stageState;

  const paintCanvas = useCallback((state) => {
    latestStateRef.current = state;
    if (!state) return;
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
      renderStage(ctx, STAGE_WIDTH, STAGE_HEIGHT, state);
      ctx.restore();
    }
  }, []);

  useEffect(() => {
    if (expanded) requestAnimationFrame(() => paintCanvas(latestStateRef.current));
  }, [expanded, paintCanvas]);

  useEffect(() => {
    const unsub = preloadStageAssets(() => paintCanvas(latestStateRef.current));
    return unsub;
  }, [paintCanvas]);

  useEffect(() => {
    if (painterRef) painterRef.current = paintCanvas;
    paintCanvas(stageState);
    return () => {
      if (painterRef && painterRef.current === paintCanvas) painterRef.current = null;
    };
  }, [painterRef, paintCanvas, stageState]);

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const x = Math.round(((e.clientX - rect.left) / rect.width) * STAGE_WIDTH - STAGE_WIDTH / 2);
    const y = Math.round(STAGE_HEIGHT / 2 - ((e.clientY - rect.top) / rect.height) * STAGE_HEIGHT);
    setHoverPos({
      x: Math.max(-STAGE_WIDTH / 2, Math.min(STAGE_WIDTH / 2, x)),
      y: Math.max(-STAGE_HEIGHT / 2, Math.min(STAGE_HEIGHT / 2, y)),
    });
  };

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = 'karya-panggung-blockly.png';
    a.click();
  };

  const spriteMeta = getSpriteMeta(stageState.sprite);
  const backdropMeta = getBackdropMeta(stageState.background);

  return (
    <div className="bs-tab-body">
      <div className="bs-console-head">
        <div className="bs-seg" title="Kecepatan animasi">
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

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.32rem' }}>
          {backdropMeta.kind === 'image' && (
            <button
              type="button"
              className={`bs-btn ${softBackdrop ? 'indigo' : ''}`}
              onClick={onToggleSoftBackdrop}
              title="Lembutkan latar pemandangan agar garis pena lebih jelas"
            >
              <Contrast size={15} />
            </button>
          )}
          <button
            type="button"
            className="bs-btn"
            onClick={handleDownloadPng}
            title="Unduh gambar panggung (.png)"
          >
            <ImageDown size={15} />
          </button>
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
            onClick={() => setExpanded(true)}
            title="Perbesar area panggung"
            aria-label="Perbesar area panggung"
          >
            <Maximize2 size={15} />
          </button>
          <button
            type="button"
            className="bs-btn"
            onClick={onResetStage}
            disabled={running}
            title="Kembalikan sprite ke (0,0) dan hapus gambar"
          >
            <RotateCcw size={15} />
          </button>
        </div>
      </div>

      {stepping && stepInfo && (
        <div className="bs-step-pill" title={stepInfo.label}>
          Langkah #{stepInfo.stepIndex} · Siap: {stepInfo.label}
        </div>
      )}

      {error && <div className="bs-error-box">⚠️ {error}</div>}

      <div className="bs-stage-wrap">
        <canvas
          ref={canvasRef}
          className="bs-stage-canvas"
          style={{ aspectRatio: `${STAGE_WIDTH} / ${STAGE_HEIGHT}` }}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => setHoverPos(null)}
        />
        {hoverPos && (
          <div className="bs-stage-cursor-badge">
            x: {hoverPos.x}, y: {hoverPos.y}
          </div>
        )}
      </div>

      <div className="bs-stage-selectors">
        <button
          type="button"
          className="bs-stage-pick-btn"
          disabled={running}
          onClick={() => onOpenPicker('sprite')}
          title="Pilih karakter Sprite secara visual"
        >
          <img src={spriteMeta.img} alt={spriteMeta.labelId} className="bs-stage-pick-sprite" />
          <div className="bs-stage-pick-text">
            <div className="bs-stage-pick-top">
              <span className="bs-stage-pick-k">Sprite</span>
              <span className="bs-stage-pick-act">Ganti</span>
            </div>
            <b className="bs-stage-pick-v">{spriteMeta.labelId}</b>
          </div>
        </button>

        <button
          type="button"
          className="bs-stage-pick-btn"
          disabled={running}
          onClick={() => onOpenPicker('backdrop')}
          title="Pilih latar Backdrop secara visual"
        >
          <BackdropThumb backdrop={backdropMeta} className="bs-stage-pick-bg" />
          <div className="bs-stage-pick-text">
            <div className="bs-stage-pick-top">
              <span className="bs-stage-pick-k">Latar</span>
              <span className="bs-stage-pick-act">Ganti</span>
            </div>
            <b className="bs-stage-pick-v">{backdropMeta.labelId}</b>
          </div>
        </button>
      </div>

      <div className="bs-stage-metrics">
        <span>
          <b>X:</b> {Math.round(stageState.x)}
        </span>
        <span>
          <b>Y:</b> {Math.round(stageState.y)}
        </span>
        <span>
          <b>Arah:</b> {Math.round(((stageState.heading % 360) + 360) % 360)}°
        </span>
        <span>
          <b>Pena:</b> {stageState.penDown ? 'Turun' : 'Naik'}
        </span>
      </div>

      {outputText && (
        <pre className="bs-console bs-stage-mini-log" aria-live="polite">
          {outputText}
        </pre>
      )}

      {expanded && (
        <div className="bs-backdrop" onClick={() => setExpanded(false)}>
          <div className="bs-modal bs-stage-zoom-modal" onClick={(e) => e.stopPropagation()}>
            <div className="bs-modal-head">
              <h2>Pratinjau Panggung Diperbesar</h2>
              <button type="button" className="bs-btn" onClick={() => setExpanded(false)} aria-label="Tutup">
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
