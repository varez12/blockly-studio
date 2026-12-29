import { useEffect, useRef, useState } from 'react';
import {
  applyBlocklyLocale,
  Blockly,
  buildToolbox,
  createReadableTheme,
  FONT_SIZES,
  generateCodes,
  registerCustomBlocksAndGenerators,
} from '../lib/blocklyConfig';

async function waitFontsReady() {
  try {
    if (!document.fonts) return;
    await Promise.race([
      Promise.allSettled([
        document.fonts.load("400 14pt 'Lexend'"),
        document.fonts.load("400 17pt 'Lexend'"),
        document.fonts.ready,
      ]),
      new Promise((r) => setTimeout(r, 1200)),
    ]);
  } catch {
    /* abaikan */
  }
}

function applyComfortablePadding(targetWs) {
  try {
    const c = targetWs?.getRenderer?.()?.getConstants?.();
    if (!c) return;
    c.FIELD_BORDER_RECT_X_PADDING = 7;
    c.MEDIUM_PADDING = 7;
  } catch {
    /* abaikan */
  }
}

function forceRemeasureWorkspace(ws) {
  if (!ws) return;
  try {
    for (const block of ws.getAllBlocks(false)) {
      for (const input of block.inputList || []) {
        for (const field of input.fieldRow || []) {
          field.forceRerender?.();
        }
      }
      block.markDirty?.();
    }
    Blockly.renderManagement?.triggerQueuedRenders?.(ws);
    ws.render();
  } catch {
    /* abaikan */
  }
}

/** Dorong blok tingkat-atas yang bertumpuk secara vertikal agar selalu bersih terbaca. */
function resolveVerticalOverlaps(ws, gap = 28) {
  if (!ws) return;
  try {
    Blockly.renderManagement?.triggerQueuedRenders?.(ws);
    const tops = ws.getTopBlocks(true);
    if (tops.length < 2) return;

    const entries = tops.map((block) => ({ block, rect: block.getBoundingRectangle() }));
    entries.sort((a, b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);

    Blockly.Events.disable();
    try {
      for (let i = 1; i < entries.length; i++) {
        const curr = entries[i];
        let neededShift = 0;
        for (let j = 0; j < i; j++) {
          const prev = entries[j];
          const xOverlap =
            curr.rect.left < prev.rect.right + gap && curr.rect.right + gap > prev.rect.left;
          if (xOverlap && curr.rect.top + neededShift < prev.rect.bottom + gap) {
            neededShift = prev.rect.bottom + gap - curr.rect.top;
          }
        }
        if (neededShift > 0) {
          curr.block.moveBy(0, neededShift);
          curr.rect = curr.block.getBoundingRectangle();
        }
      }
    } finally {
      Blockly.Events.enable();
    }
  } catch {
    /* abaikan jika metrik render belum tersedia */
  }
}

export default function BlocklyEditor({
  lang,
  fontSize,
  fontFamily,
  renderer,
  palette,
  initialState,
  loadSignal,
  toolboxOverride = null,
  toolboxKey = 'studio',
  maxBlocks = Infinity,
  fitOnLoad = false,
  onWorkspaceReady,
  onCodeChange,
  onStateChange,
  onBlockCountChange,
  onQuotaChange,
  onFlyoutChange,
}) {
  const hostRef = useRef(null);
  const wsRef = useRef(null);
  const savedStateRef = useRef(initialState);
  const prevToolboxKeyRef = useRef(toolboxKey);
  const [compactLayout, setCompactLayout] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 700
  );

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 700px)');
    const onChange = (e) => setCompactLayout(e.matches);
    setCompactLayout(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (loadSignal) {
      savedStateRef.current = loadSignal.state;
      if (wsRef.current) {
        Blockly.serialization.workspaces.load(loadSignal.state, wsRef.current);
        forceRemeasureWorkspace(wsRef.current);
        resolveVerticalOverlaps(wsRef.current, 28);
        onCodeChange(generateCodes(wsRef.current));
        const used = wsRef.current.getAllBlocks(false).length;
        onBlockCountChange?.(used);
        onQuotaChange?.({
          used,
          max: maxBlocks,
          remaining: Number.isFinite(maxBlocks) ? Math.max(0, maxBlocks - used) : Infinity,
        });
        try {
          const baseScale = FONT_SIZES[fontSize]?.scale || 1;
          const targetScale = compactLayout ? Math.min(baseScale, 0.85) : baseScale;
          const minScale = compactLayout ? 0.68 : 0.78;
          wsRef.current.zoomToFit();
          const clamped = Math.max(minScale, Math.min(targetScale, wsRef.current.scale));
          wsRef.current.setScale(clamped);
          wsRef.current.scrollCenter();
        } catch {
          /* abaikan */
        }
      }
    }
  }, [loadSignal]); // eslint-disable-line

  useEffect(() => {
    if (!hostRef.current) return undefined;
    let cancelled = false;
    let activeWs = null;
    let changeHandler = null;
    let resizeHandler = null;
    let fontsDoneHandler = null;
    let resizeObserver = null;
    let flyoutRafId = null;

    // Simpan workspace lama hanya jika berada pada kunci toolbox yang sama
    if (wsRef.current) {
      if (prevToolboxKeyRef.current === toolboxKey && !loadSignal) {
        try {
          savedStateRef.current = Blockly.serialization.workspaces.save(wsRef.current);
        } catch {
          /* abaikan */
        }
      }
      wsRef.current.dispose();
      wsRef.current = null;
      onWorkspaceReady(null);
    }
    prevToolboxKeyRef.current = toolboxKey;

    (async () => {
      await waitFontsReady();
      if (cancelled || !hostRef.current) return;

      registerCustomBlocksAndGenerators();
      applyBlocklyLocale(lang);

      const sz = FONT_SIZES[fontSize] || FONT_SIZES.md;
      const startScale = compactLayout ? Math.min(sz.scale, 0.85) : sz.scale;
      const theme = createReadableTheme(palette, fontFamily, fontSize);
      const isEmptyCustomToolbox =
        toolboxOverride &&
        Array.isArray(toolboxOverride.contents) &&
        toolboxOverride.contents.length === 0;
      const toolbox = isEmptyCustomToolbox ? undefined : toolboxOverride || buildToolbox(lang);

      const ws = Blockly.inject(hostRef.current, {
        sounds: false,
        trashcan: !isEmptyCustomToolbox,
        media: './blockly-media/',
        renderer,
        theme,
        toolbox,
        maxBlocks: Number.isFinite(maxBlocks) ? maxBlocks : Infinity,
        horizontalLayout: compactLayout,
        move: { scrollbars: true, drag: true, wheel: false },
        zoom: { controls: true, wheel: true, pinch: true, startScale },
      });

      applyComfortablePadding(ws);
      applyComfortablePadding(ws.getFlyout()?.getWorkspace?.());

      activeWs = ws;
      wsRef.current = ws;
      onWorkspaceReady(ws);

      if (savedStateRef.current) {
        Blockly.Events.disable();
        try {
          Blockly.serialization.workspaces.load(savedStateRef.current, ws);
          forceRemeasureWorkspace(ws);
          resolveVerticalOverlaps(ws, fitOnLoad ? 6 : 28);
          if (fitOnLoad && ws.getAllBlocks(false).length > 0) {
            ws.zoomToFit();
            const minSc = compactLayout ? 0.72 : 0.85;
            const maxSc = compactLayout ? Math.min(sz.scale, 0.85) : sz.scale;
            const clamped = Math.max(minSc, Math.min(maxSc, ws.scale));
            if (Math.abs(clamped - ws.scale) > 0.005) {
              ws.setScale(clamped);
            }
            ws.scrollCenter();
          }
        } catch {
          /* abaikan jika format korup */
        } finally {
          Blockly.Events.enable();
        }
      }

      const reportFlyout = () => {
        try {
          const flyVisible = Boolean(ws.getFlyout()?.isVisible?.());
          const trashVisible = Boolean(ws.trashcan?.flyout?.isVisible?.());
          onFlyoutChange?.(flyVisible || trashVisible);
        } catch {
          /* abaikan */
        }
      };

      const syncCode = (ev) => {
        if (cancelled) return;
        try {
          onCodeChange(generateCodes(ws));
          const used = ws.getAllBlocks(false).length;
          onBlockCountChange?.(used);
          onQuotaChange?.({
            used,
            max: maxBlocks,
            remaining: Number.isFinite(maxBlocks) ? Math.max(0, maxBlocks - used) : Infinity,
          });
          const serialized = Blockly.serialization.workspaces.save(ws);
          savedStateRef.current = serialized;
          if (ev && !ev.isUiEvent) {
            onStateChange?.(serialized);
          }
        } catch {
          /* abaikan */
        }
        if (flyoutRafId) cancelAnimationFrame(flyoutRafId);
        flyoutRafId = requestAnimationFrame(reportFlyout);
      };

      changeHandler = syncCode;
      ws.addChangeListener(changeHandler);
      syncCode();
      reportFlyout();

      resizeHandler = () => Blockly.svgResize(ws);
      window.addEventListener('resize', resizeHandler);

      if (typeof ResizeObserver !== 'undefined' && hostRef.current) {
        resizeObserver = new ResizeObserver((entries) => {
          const rect = entries[0]?.contentRect;
          if (rect && rect.width > 0 && rect.height > 0) {
            Blockly.svgResize(ws);
          }
        });
        resizeObserver.observe(hostRef.current);
      }

      fontsDoneHandler = () => {
        forceRemeasureWorkspace(ws);
        resolveVerticalOverlaps(ws, 28);
      };
      document.fonts?.addEventListener?.('loadingdone', fontsDoneHandler);
    })();

    return () => {
      cancelled = true;
      if (flyoutRafId) cancelAnimationFrame(flyoutRafId);
      if (resizeObserver) resizeObserver.disconnect();
      if (resizeHandler) window.removeEventListener('resize', resizeHandler);
      if (fontsDoneHandler) {
        document.fonts?.removeEventListener?.('loadingdone', fontsDoneHandler);
      }
      if (activeWs) {
        if (changeHandler) {
          try {
            activeWs.removeChangeListener(changeHandler);
          } catch {
            /* abaikan */
          }
        }
        try {
          savedStateRef.current = Blockly.serialization.workspaces.save(activeWs);
        } catch {
          /* abaikan */
        }
        activeWs.dispose();
        if (wsRef.current === activeWs) wsRef.current = null;
        onWorkspaceReady?.(null);
      }
    };
  }, [lang, fontSize, fontFamily, renderer, palette, compactLayout, toolboxKey, maxBlocks]); // eslint-disable-line

  return <div ref={hostRef} className="bs-editor-host" />;
}
