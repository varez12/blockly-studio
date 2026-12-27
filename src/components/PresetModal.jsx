import { FlaskConical, X } from 'lucide-react';
import { PRESETS } from '../lib/presets';
import { getChallengeForPreset } from '../lib/challenges';

export default function PresetModal({ onPick, onClose }) {
  return (
    <div className="bs-backdrop" onClick={onClose}>
      <div className="bs-modal" onClick={(e) => e.stopPropagation()}>
        <div className="bs-modal-head">
          <h2>Pilih Contoh Latihan / Kanvas Baru</h2>
          <button type="button" className="bs-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="bs-preset-list">
          {PRESETS.map((p) => {
            const hasChallenge = Boolean(getChallengeForPreset(p.id));
            const isChallengePreset = p.id.endsWith('_debug') || p.id === 'draw_hexagon';
            return (
              <button
                key={p.id}
                type="button"
                className={`bs-preset-btn ${isChallengePreset ? 'challenge' : ''}`}
                onClick={() => onPick(p)}
              >
                <div className="bs-preset-top">
                  <b>{p.title}</b>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexShrink: 0 }}>
                    {hasChallenge && (
                      <span className="bs-preset-check" title="Dilengkapi Cek Logika (Uji Kasus)">
                        <FlaskConical size={12} />
                        Uji Kasus
                      </span>
                    )}
                    <span className={`bs-preset-tag ${isChallengePreset ? 'amber' : ''}`}>{p.tag}</span>
                  </div>
                </div>
                <span style={{ fontSize: '0.86rem', color: '#475569' }}>{p.desc}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
