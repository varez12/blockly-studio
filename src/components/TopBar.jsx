import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileCode2,
  FolderOpen,
  Play,
  SlidersHorizontal,
  Square,
  StepForward,
  Trash2,
  Upload,
} from 'lucide-react';
import { FONT_SIZES } from '../lib/blocklyConfig';

export default function TopBar({
  lang,
  onLangChange,
  fontSize,
  onFontSizeChange,
  renderer,
  onToggleRenderer,
  palette,
  onTogglePalette,
  onOpenPresets,
  onImportFile,
  onExportFile,
  onClear,
  onRun,
  onStep,
  onContinue,
  onStop,
  running,
  stepping,
}) {
  const [openMenu, setOpenMenu] = useState(null); // 'file' | 'view' | null

  useEffect(() => {
    if (!openMenu) return undefined;
    const onPointerDown = (e) => {
      if (!e.target?.closest?.('.bs-menu-wrap')) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setOpenMenu(null);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [openMenu]);

  return (
    <header className="bs-topbar">
      <div className="bs-brand">
        <div className="bs-brand-id">
          <img src="./logo.svg" alt="" width={36} height={36} />
          <div className="bs-brand-text">
            <div className="bs-brand-title">Blockly Studio</div>
            <div className="bs-brand-sub">Latihan Pemrograman Visual</div>
          </div>
        </div>

        <button type="button" className="bs-btn indigo bs-btn-presets" onClick={onOpenPresets}>
          <FolderOpen size={15} />
          <span>
            Contoh<span className="bs-hide-xs"> Latihan</span>
          </span>
        </button>

        <div className="bs-menu-wrap bs-menu-file">
          <button
            type="button"
            className={`bs-btn ${openMenu === 'file' ? 'on' : ''}`}
            onClick={() => setOpenMenu((m) => (m === 'file' ? null : 'file'))}
            aria-expanded={openMenu === 'file'}
          >
            <FileCode2 size={15} />
            <span>File</span>
            <ChevronDown size={13} />
          </button>

          {openMenu === 'file' && (
            <div className="bs-dropdown" role="menu">
              <label className="bs-dropdown-item">
                <Upload size={15} />
                <span>Buka Proyek (.json)</span>
                <input
                  type="file"
                  accept=".json,.blockly,application/json"
                  hidden
                  onChange={(e) => {
                    setOpenMenu(null);
                    onImportFile(e);
                  }}
                />
              </label>
              <button
                type="button"
                className="bs-dropdown-item"
                onClick={() => {
                  setOpenMenu(null);
                  onExportFile();
                }}
              >
                <Download size={15} />
                <span>Simpan Proyek (.json)</span>
              </button>
              <div className="bs-dropdown-sep" />
              <button
                type="button"
                className="bs-dropdown-item danger"
                onClick={() => {
                  setOpenMenu(null);
                  onClear();
                }}
              >
                <Trash2 size={15} />
                <span>Bersihkan Kanvas</span>
              </button>
            </div>
          )}
        </div>

        <div className="bs-menu-wrap bs-menu-view">
          <button
            type="button"
            className={`bs-btn ${openMenu === 'view' ? 'on' : ''}`}
            onClick={() => setOpenMenu((m) => (m === 'view' ? null : 'view'))}
            aria-expanded={openMenu === 'view'}
          >
            <SlidersHorizontal size={15} />
            <span>Tampilan</span>
            <ChevronDown size={13} />
          </button>

          {openMenu === 'view' && (
            <div className="bs-dropdown bs-dropdown-view" role="dialog" aria-label="Pengaturan Tampilan">
              <div className="bs-view-group">
                <span className="bs-view-label">Ukuran Huruf & Blok</span>
                <div className="bs-seg">
                  {Object.entries(FONT_SIZES).map(([k, info]) => (
                    <button
                      key={k}
                      type="button"
                      className={fontSize === k ? 'on' : ''}
                      onClick={() => onFontSizeChange(k)}
                    >
                      {info.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="bs-view-group">
                <span className="bs-view-label">Bentuk Sudut Blok</span>
                <div className="bs-seg">
                  <button
                    type="button"
                    className={renderer === 'thrasos' ? 'on' : ''}
                    onClick={() => renderer !== 'thrasos' && onToggleRenderer()}
                  >
                    Modern
                  </button>
                  <button
                    type="button"
                    className={renderer === 'geras' ? 'on' : ''}
                    onClick={() => renderer !== 'geras' && onToggleRenderer()}
                  >
                    Klasik
                  </button>
                </div>
              </div>

              <div className="bs-view-group">
                <span className="bs-view-label">Kecerahan Warna Blok</span>
                <div className="bs-seg">
                  <button
                    type="button"
                    className={palette === 'segar' ? 'on' : ''}
                    onClick={() => palette !== 'segar' && onTogglePalette()}
                  >
                    Cerah
                  </button>
                  <button
                    type="button"
                    className={palette === 'soft' ? 'on' : ''}
                    onClick={() => palette !== 'soft' && onTogglePalette()}
                  >
                    Lembut
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <span className="bs-mobile-break" aria-hidden="true" />

      <div className="bs-controls">
        <div className="bs-seg bs-lang-seg" title="Bahasa label blok">
          <button type="button" className={lang === 'en' ? 'on' : ''} onClick={() => onLangChange('en')}>
            EN
          </button>
          <button type="button" className={lang === 'id' ? 'on' : ''} onClick={() => onLangChange('id')}>
            ID
          </button>
        </div>

        <div className="bs-run-group">
          {running ? (
            stepping ? (
              <>
                <button
                  key="top-step-next"
                  type="button"
                  className="bs-btn indigo"
                  onClick={onStep}
                  title="Jalankan 1 blok berikutnya"
                >
                  <StepForward size={15} />
                  <span>Langkah</span>
                </button>
                <button
                  key="top-continue"
                  type="button"
                  className="bs-btn primary"
                  onClick={onContinue}
                  title="Lanjutkan eksekusi sampai selesai"
                >
                  <Play size={15} fill="currentColor" />
                  <span>Lanjut</span>
                </button>
                <button key="top-stop" type="button" className="bs-btn danger" onClick={onStop}>
                  <Square size={14} fill="currentColor" />
                  <span>Stop</span>
                </button>
              </>
            ) : (
              <button key="top-stop" type="button" className="bs-btn danger" onClick={onStop}>
                <Square size={14} fill="currentColor" />
                <span>Stop</span>
              </button>
            )
          ) : (
            <>
              <button
                key="top-step"
                type="button"
                className="bs-btn indigo"
                onClick={onStep}
                title="Jalankan langkah demi langkah (1 blok tiap klik)"
              >
                <StepForward size={15} />
                <span>Langkah</span>
              </button>
              <button key="top-run" type="button" className="bs-btn primary" onClick={onRun}>
                <Play size={16} fill="currentColor" />
                <span>Jalankan</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
