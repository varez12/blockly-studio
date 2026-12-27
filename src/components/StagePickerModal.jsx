import { useEffect, useRef, useState } from 'react';
import { Check, Image as ImageIcon, Sparkles, X } from 'lucide-react';
import { BACKDROP_CATALOG, SPRITE_CATALOG } from '../lib/stageCatalog';
import { drawBackground } from '../lib/stageEngine';

export function BackdropThumb({ backdrop, className = 'bs-thumb-bg' }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (backdrop.kind !== 'vector') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    drawBackground(ctx, canvas.width, canvas.height, backdrop.id, false);
  }, [backdrop]);

  if (backdrop.kind === 'image' && backdrop.img) {
    return <img src={backdrop.img} alt={backdrop.labelId} className={className} />;
  }
  return <canvas ref={canvasRef} width={160} height={120} className={className} />;
}

const SPRITE_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'stem', label: 'Sains & Teknologi' },
  { id: 'geom', label: 'Geometri' },
  { id: 'nature', label: 'Alam & Hewan' },
];

const BACKDROP_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'scene', label: 'Pemandangan' },
  { id: 'coord', label: 'Koordinat & Polos' },
];

export default function StagePickerModal({
  initialTab = 'sprite',
  selectedSprite,
  selectedBackdrop,
  onPickSprite,
  onPickBackdrop,
  onClose,
}) {
  const [tab, setTab] = useState(initialTab);
  const [spriteFilter, setSpriteFilter] = useState('all');
  const [bgFilter, setBgFilter] = useState('all');

  const sprites =
    spriteFilter === 'all'
      ? SPRITE_CATALOG
      : SPRITE_CATALOG.filter((s) => s.category === spriteFilter);

  const backdrops =
    bgFilter === 'all'
      ? BACKDROP_CATALOG
      : BACKDROP_CATALOG.filter((b) => b.category === bgFilter);

  return (
    <div className="bs-backdrop" onClick={onClose}>
      <div className="bs-modal bs-modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="bs-modal-head">
          <h2>Galeri Sprite & Latar Panggung</h2>
          <button type="button" className="bs-btn" onClick={onClose} aria-label="Tutup">
            <X size={18} />
          </button>
        </div>

        <div className="bs-picker-bar">
          <div className="bs-seg">
            <button
              type="button"
              className={tab === 'sprite' ? 'on' : ''}
              onClick={() => setTab('sprite')}
            >
              <Sparkles size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              Sprite ({SPRITE_CATALOG.length})
            </button>
            <button
              type="button"
              className={tab === 'backdrop' ? 'on' : ''}
              onClick={() => setTab('backdrop')}
            >
              <ImageIcon size={14} style={{ marginRight: 4, verticalAlign: 'middle' }} />
              Latar / Backdrop ({BACKDROP_CATALOG.length})
            </button>
          </div>

          <div className="bs-seg">
            {(tab === 'sprite' ? SPRITE_FILTERS : BACKDROP_FILTERS).map((f) => {
              const active = (tab === 'sprite' ? spriteFilter : bgFilter) === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  className={active ? 'on' : ''}
                  onClick={() => (tab === 'sprite' ? setSpriteFilter(f.id) : setBgFilter(f.id))}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </div>

        {tab === 'sprite' ? (
          <div className="bs-picker-grid">
            {sprites.map((sp) => {
              const active = sp.id === selectedSprite;
              return (
                <button
                  key={sp.id}
                  type="button"
                  className={`bs-picker-card ${active ? 'on' : ''}`}
                  onClick={() => {
                    onPickSprite(sp.id);
                    onClose();
                  }}
                >
                  {active && (
                    <span className="bs-picker-check">
                      <Check size={13} />
                    </span>
                  )}
                  <div className="bs-picker-media sprite">
                    <img src={sp.img} alt={sp.labelId} />
                  </div>
                  <div className="bs-picker-name">{sp.labelId}</div>
                  <div className="bs-picker-desc">{sp.desc}</div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="bs-picker-grid">
            {backdrops.map((bg) => {
              const active = bg.id === selectedBackdrop;
              return (
                <button
                  key={bg.id}
                  type="button"
                  className={`bs-picker-card ${active ? 'on' : ''}`}
                  onClick={() => {
                    onPickBackdrop(bg.id);
                    onClose();
                  }}
                >
                  {active && (
                    <span className="bs-picker-check">
                      <Check size={13} />
                    </span>
                  )}
                  <div className="bs-picker-media backdrop">
                    <BackdropThumb backdrop={bg} className="bs-picker-bg-thumb" />
                  </div>
                  <div className="bs-picker-name">{bg.labelId}</div>
                  <div className="bs-picker-desc">{bg.desc}</div>
                </button>
              );
            })}
          </div>
        )}

        <div className="bs-picker-tip">
          Tips: Pilihan ini menjadi tampilan awal Panggung. Kamu juga bisa mengubahnya di tengah program memakai blok <b>atur sprite</b> dan <b>atur panggung</b> di kategori <b>Sprite</b>.
        </div>
      </div>
    </div>
  );
}
