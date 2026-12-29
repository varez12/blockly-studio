import { useEffect, useMemo, useRef, useState } from 'react';
import { Music, Tag } from 'lucide-react';
import { normalizeMusicTrack } from '../lib/gameEvaluators';

const PX_PER_WHOLE = 224;
const LEFT_PAD = 22;
const VIEW_H = 108;
const LINE_YS = [42, 51, 60, 69, 78];

// Pemetaan posisi not pada paranada mengikuti Blockly Games Music (C4 di spasi 3, A4 garis bantu atas)
const PITCH_IDX = {
  C3: 0,
  D3: 1,
  E3: 2,
  F3: 3,
  G3: 4,
  A3: 5,
  B3: 6,
  C4: 7,
  D4: 8,
  E4: 9,
  F4: 10,
  G4: 11,
  A4: 12,
  B4: 13,
  C5: 14,
};

function yOfPitch(pitch = 'C4') {
  const idx = PITCH_IDX[String(pitch).toUpperCase()] ?? PITCH_IDX.C4;
  return 42 + (10 - idx) * 4.5;
}

function ledgerYsForPitch(pitch = 'C4') {
  const idx = PITCH_IDX[String(pitch).toUpperCase()] ?? PITCH_IDX.C4;
  const ys = [];
  if (idx >= 12) ys.push(33);
  if (idx >= 14) ys.push(24);
  if (idx <= 0) ys.push(87);
  return ys;
}

function buildTimedEvents(track = []) {
  let t = 0;
  return track.map((ev, index) => {
    const dur = Math.max(0.05, Number(ev?.dur) || 0.25);
    const item = { ...ev, dur, tStart: Number(t.toFixed(4)), index };
    t += dur;
    return item;
  });
}

function evaluatePlayedStatus(playedEvents, targetTrack, isSandbox) {
  if (isSandbox || !Array.isArray(targetTrack) || targetTrack.length === 0) {
    return playedEvents.map(() => 'live');
  }
  const expTimed = buildTimedEvents(normalizeMusicTrack(targetTrack));
  return playedEvents.map((ev) => {
    if (ev.rest) {
      const restHit = expTimed.find(
        (exp) =>
          exp.rest &&
          ev.tStart >= exp.tStart - 0.03 &&
          ev.tStart + ev.dur <= exp.tStart + exp.dur + 0.03
      );
      return restHit ? 'match' : 'mismatch';
    }
    const noteHit = expTimed.find(
      (exp) =>
        !exp.rest &&
        Math.abs(exp.tStart - ev.tStart) < 0.03 &&
        exp.pitch === ev.pitch &&
        Math.abs(exp.dur - ev.dur) < 0.025
    );
    return noteHit ? 'match' : 'mismatch';
  });
}

function eventX(ev) {
  if (ev.rest && ev.dur >= 0.99) {
    return LEFT_PAD + ev.tStart * PX_PER_WHOLE + 36;
  }
  const slotPx = ev.dur * PX_PER_WHOLE;
  return LEFT_PAD + ev.tStart * PX_PER_WHOLE + Math.min(20, slotPx * 0.45);
}

function renderRestGlyph(ev, x, color, opacity = 1, key) {
  const dur = ev.dur || 0.25;
  // Pecah tanda diam >= 2.0 menjadi 1 simbol tanda diam penuh per birama
  if (ev.rest && dur > 1.25) {
    const bars = Math.max(1, Math.round(dur));
    return (
      <g key={key} opacity={opacity}>
        {Array.from({ length: bars }, (_, bIdx) => {
          const rx = LEFT_PAD + (ev.tStart + bIdx) * PX_PER_WHOLE + 36;
          return <rect key={bIdx} x={rx - 7} y={51} width={14} height={5.2} rx={0.8} fill={color} />;
        })}
      </g>
    );
  }
  if (dur >= 0.95) {
    return (
      <rect key={key} x={x - 7} y={51} width={14} height={5.2} rx={0.8} fill={color} opacity={opacity} />
    );
  }
  if (dur >= 0.48) {
    return (
      <rect key={key} x={x - 7} y={54.8} width={14} height={5.2} rx={0.8} fill={color} opacity={opacity} />
    );
  }
  if (dur >= 0.22) {
    return (
      <path
        key={key}
        d={`M ${x - 2} 47 L ${x + 3} 54 L ${x - 3} 59 L ${x + 3} 65 C ${x - 1} 65.5 ${x - 3} 68.5 ${x - 0.5} 71.5`}
        fill="none"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={opacity}
      />
    );
  }
  if (dur >= 0.1) {
    return (
      <g key={key} opacity={opacity}>
        <circle cx={x - 2.5} cy={53} r={2.3} fill={color} />
        <path
          d={`M ${x - 1.5} 53.8 C ${x + 2} 54.8 ${x + 4.5} 52.5 ${x + 5.5} 50 L ${x - 0.5} 70`}
          fill="none"
          stroke={color}
          strokeWidth={1.9}
          strokeLinecap="round"
        />
      </g>
    );
  }
  return (
    <g key={key} opacity={opacity}>
      <circle cx={x - 2} cy={49.5} r={2.1} fill={color} />
      <circle cx={x - 3.5} cy={56.5} r={2.1} fill={color} />
      <path
        d={`M ${x - 1} 50.3 C ${x + 2.2} 51 ${x + 4.5} 49 ${x + 5.5} 47 L ${x - 1} 71.5 M ${x - 2.5} 57.3 C ${x + 0.5} 58 ${x + 2.8} 56.5 ${x + 3.6} 55`}
        fill="none"
        stroke={color}
        strokeWidth={1.75}
        strokeLinecap="round"
      />
    </g>
  );
}

function renderNoteGlyph(ev, x, color, opts = {}, key) {
  const { opacity = 1, isGhost = false, isPlaying = false, showLabel = false } = opts;
  const dur = ev.dur || 0.25;
  if (ev.rest) {
    return renderRestGlyph(ev, x, color, opacity, key);
  }

  const y = yOfPitch(ev.pitch);
  const ledgers = ledgerYsForPitch(ev.pitch);
  const hollow = dur >= 0.48;
  const hasStem = dur < 0.95;
  const flagCount = dur <= 0.08 ? 2 : dur <= 0.14 ? 1 : 0;
  const stemX = x + 5.2;
  const stemTop = y - 22;

  return (
    <g key={key} opacity={opacity}>
      {isPlaying && (
        <circle
          cx={x}
          cy={y}
          r={12}
          fill="none"
          stroke={color}
          strokeWidth={2}
          strokeOpacity={0.35}
          className="bs-staff-pulse"
        />
      )}

      {ledgers.map((ly) => (
        <line
          key={ly}
          x1={x - 9.5}
          y1={ly}
          x2={x + 9.5}
          y2={ly}
          stroke={isGhost ? '#94a3b8' : '#475569'}
          strokeWidth={1.25}
        />
      ))}

      {hollow ? (
        <ellipse
          cx={x}
          cy={y}
          rx={5.7}
          ry={4}
          transform={`rotate(-20 ${x} ${y})`}
          fill="#ffffff"
          fillOpacity={isGhost ? 0.8 : 1}
          stroke={color}
          strokeWidth={2}
        />
      ) : (
        <ellipse
          cx={x}
          cy={y}
          rx={5.7}
          ry={4}
          transform={`rotate(-20 ${x} ${y})`}
          fill={color}
        />
      )}

      {hasStem && (
        <line
          x1={stemX}
          y1={y - 1.2}
          x2={stemX}
          y2={stemTop}
          stroke={color}
          strokeWidth={1.75}
          strokeLinecap="round"
        />
      )}

      {flagCount >= 1 && (
        <path
          d={`M ${stemX} ${stemTop} C ${stemX + 6.5} ${stemTop + 3.8} ${stemX + 7.5} ${stemTop + 9.2} ${stemX + 4.4} ${stemTop + 13.5}`}
          fill="none"
          stroke={color}
          strokeWidth={1.85}
          strokeLinecap="round"
        />
      )}
      {flagCount >= 2 && (
        <path
          d={`M ${stemX} ${stemTop + 5.5} C ${stemX + 6.2} ${stemTop + 9.2} ${stemX + 7.2} ${stemTop + 14.5} ${stemX + 4.2} ${stemTop + 18.2}`}
          fill="none"
          stroke={color}
          strokeWidth={1.75}
          strokeLinecap="round"
        />
      )}

      {showLabel && ev.pitch && (
        <text
          x={x}
          y={99}
          textAnchor="middle"
          fontSize="9.5"
          fontFamily="var(--mono-font)"
          fontWeight="700"
          fill={isGhost ? '#64748b' : color}
        >
          {ev.pitch}
        </text>
      )}
    </g>
  );
}

export default function MusicStaffBoard({
  targetTracks = [],
  playedTracks = [],
  motifName = '',
  running = false,
  isSandbox = false,
  instLabels = {},
}) {
  const [showLabels, setShowLabels] = useState(true);
  const scrollRefs = useRef([]);

  const trackCount = isSandbox
    ? Math.max(playedTracks.length, 1)
    : Math.max(targetTracks.length, playedTracks.length, 1);

  const trackModels = useMemo(() => {
    return Array.from({ length: trackCount }, (_, idx) => {
      const tgtRaw = targetTracks[idx] || [];
      const plyRaw = playedTracks[idx] || [];
      const tgtTimed = buildTimedEvents(tgtRaw);
      const plyTimed = buildTimedEvents(plyRaw);
      const statuses = evaluatePlayedStatus(plyTimed, tgtRaw, isSandbox);

      const tgtDur = tgtTimed.reduce((m, e) => Math.max(m, e.tStart + e.dur), 0);
      const plyDur = plyTimed.reduce((m, e) => Math.max(m, e.tStart + e.dur), 0);
      const maxBeats = Math.max(1.5, tgtDur, plyDur);
      const svgWidth = Math.max(320, Math.ceil(LEFT_PAD + maxBeats * PX_PER_WHOLE + 44));
      const barCount = Math.floor(maxBeats + 0.001);
      const lastEventX = plyTimed.length > 0 ? eventX(plyTimed[plyTimed.length - 1]) : 0;

      return {
        idx,
        inst: plyRaw[0]?.inst || 'piano',
        tgtTimed,
        plyTimed,
        statuses,
        svgWidth,
        barCount,
        lastEventX,
      };
    });
  }, [trackCount, targetTracks, playedTracks, isSandbox]);

  useEffect(() => {
    trackModels.forEach((m, i) => {
      const el = scrollRefs.current[i];
      if (!el) return;
      if (m.plyTimed.length === 0) {
        el.scrollLeft = 0;
        return;
      }
      if (running) {
        const viewW = el.clientWidth || 300;
        const targetScroll = Math.max(0, m.lastEventX - viewW * 0.65);
        el.scrollLeft = targetScroll;
      }
    });
  }, [trackModels, running]);

  return (
    <div className="bs-music-board">
      <div className="bs-music-board-head">
        <div className="bs-music-sec-head">
          <Music size={14} />
          <span>{isSandbox ? 'Paranada Komposisi Bebas' : `Paranada · ${motifName}`}</span>
        </div>
        <button
          type="button"
          className={`bs-btn bs-btn-sm ${showLabels ? 'indigo' : ''}`}
          onClick={() => setShowLabels((v) => !v)}
          title="Tampilkan atau sembunyikan nama nada (C4, D4, ...) di bawah paranada"
        >
          <Tag size={12} />
          <span>Label Nada</span>
        </button>
      </div>

      <div className="bs-music-staves">
        {trackModels.map((m, idx) => (
          <div key={idx} className="bs-staff-track">
            <div className="bs-staff-track-meta">
              <span className={`bs-music-tbadge ${m.plyTimed.length > 0 ? 'live' : ''}`}>
                Jalur {idx + 1}
                {m.plyTimed.length > 0 ? ` · ${instLabels[m.inst] || 'Piano'}` : ''}
              </span>
            </div>

            <div className="bs-staff-viewport">
              {/* Kunci G (Treble Clef) tetap menempel di sisi kiri */}
              <svg
                className="bs-staff-clef"
                width="44"
                height={VIEW_H}
                viewBox={`0 0 44 ${VIEW_H}`}
                aria-hidden="true"
              >
                {LINE_YS.map((ly) => (
                  <line key={ly} x1="6" y1={ly} x2="44" y2={ly} stroke="#334155" strokeWidth="1.2" />
                ))}
                <path
                  d="M 25.5 69 C 21 69 20 62 24.5 60.8 C 29.8 59.5 33 65.5 31.2 72.2 C 29.5 78.2 21.5 80 16.5 75.2 C 11 70 12.2 60 18.8 53.5 C 25.4 47 29.5 39.5 28.4 31 C 27.6 25 24.2 23 22.5 26 C 20.6 29.5 21.8 39 23.2 50 L 26 83.5 C 26.6 89.8 22.5 93.2 18.4 91.8 C 16 91 15.6 88 17.5 87"
                  fill="none"
                  stroke="#0f172a"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="18.2" cy="88.5" r="2.2" fill="#0f172a" />
              </svg>

              {/* Jalur not horizontal yang bisa digeser */}
              <div
                className="bs-staff-scroll"
                ref={(el) => {
                  scrollRefs.current[idx] = el;
                }}
              >
                <svg
                  width={m.svgWidth}
                  height={VIEW_H}
                  viewBox={`0 0 ${m.svgWidth} ${VIEW_H}`}
                  aria-label={`Paranada jalur ${idx + 1}`}
                >
                  {LINE_YS.map((ly) => (
                    <line
                      key={ly}
                      x1="0"
                      y1={ly}
                      x2={m.svgWidth}
                      y2={ly}
                      stroke="#334155"
                      strokeWidth="1.2"
                    />
                  ))}

                  {Array.from({ length: m.barCount }, (_, bIdx) => {
                    const bx = LEFT_PAD + (bIdx + 1) * PX_PER_WHOLE;
                    return (
                      <line
                        key={bIdx}
                        x1={bx}
                        y1={LINE_YS[0]}
                        x2={bx}
                        y2={LINE_YS[LINE_YS.length - 1]}
                        stroke="#475569"
                        strokeWidth="1.25"
                      />
                    );
                  })}

                  {/* Bayangan target abu-abu (ghost notes) */}
                  {!isSandbox &&
                    m.tgtTimed.map((ev, eIdx) =>
                      renderNoteGlyph(
                        ev,
                        eventX(ev),
                        '#94a3b8',
                        {
                          opacity: 0.48,
                          isGhost: true,
                          showLabel: showLabels && m.plyTimed.length === 0,
                        },
                        `t-${eIdx}`
                      )
                    )}

                  {/* Not yang dimainkan oleh blok siswa */}
                  {m.plyTimed.map((ev, eIdx) => {
                    const status = m.statuses[eIdx];
                    const ink =
                      status === 'mismatch' ? '#dc2626' : '#0f172a';
                    const isPlaying = running && eIdx === m.plyTimed.length - 1;
                    return renderNoteGlyph(
                      ev,
                      eventX(ev),
                      ink,
                      {
                        opacity: 1,
                        isGhost: false,
                        isPlaying,
                        showLabel: showLabels,
                      },
                      `p-${eIdx}`
                    );
                  })}
                </svg>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bs-music-legend">
        {!isSandbox && (
          <span>
            <i className="dot ghost" /> Target
          </span>
        )}
        <span>
          <i className="dot ok" /> Nada Cocok
        </span>
        {!isSandbox && (
          <span>
            <i className="dot err" /> Belum Tepat
          </span>
        )}
      </div>
    </div>
  );
}
