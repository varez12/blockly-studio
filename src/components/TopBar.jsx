import { useEffect, useState } from 'react';
import {
  ChevronDown,
  Download,
  FileCode2,
  FolderOpen,
  Menu,
  Play,
  SlidersHorizontal,
  Square,
  StepForward,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { FONT_SIZES } from '../lib/blocklyConfig';

function ViewSettingsControls({
  fontSize,
  onFontSizeChange,
  renderer,
  onToggleRenderer,
  palette,
  onTogglePalette,
}) {
  return (
    <>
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
    </>
  );
}

export default function TopBar({
  appMode = 'studio',
  onAppModeChange,
  allowStep = true,
  runLabel = 'Jalankan',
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
  const [openMenu, setOpenMenu] = useState(null); // 'file' | 'view' | 'mobile' | null

  useEffect(() => {
    if (!openMenu) return undefined;
    const onPointerDown = (e) => {
      if (
        !e.target?.closest?.('.bs-menu-wrap') &&
        !e.target?.closest?.('.bs-mobile-sheet') &&
        !e.target?.closest?.('.bs-mobile-menu-btn')
      ) {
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
    <>
      <header className="bs-topbar">
        <div className="bs-brand">
          <div className="bs-brand-id">
            <img src="./logo.svg" alt="" width={36} height={36} />
            <div className="bs-brand-text">
              <div className="bs-brand-title">Blockly Studio</div>
              <div className="bs-brand-sub">Latihan Pemrograman Visual</div>
            </div>
          </div>

          <div className="bs-seg bs-mode-seg bs-desktop-only" role="tablist" aria-label="Mode Aplikasi">
            <button
              type="button"
              role="tab"
              aria-selected={appMode === 'studio'}
              className={appMode === 'studio' ? 'on' : ''}
              onClick={() => onAppModeChange?.('studio')}
            >
              Blockly Studio
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={appMode === 'games'}
              className={appMode === 'games' ? 'on' : ''}
              onClick={() => onAppModeChange?.('games')}
            >
              Blockly Games
            </button>
          </div>

          {appMode === 'studio' && (
            <>
              <button
                type="button"
                className="bs-btn indigo bs-btn-presets bs-desktop-only"
                onClick={onOpenPresets}
              >
                <FolderOpen size={15} />
                <span>Contoh Latihan</span>
              </button>

              <div className="bs-menu-wrap bs-menu-file bs-desktop-only">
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
            </>
          )}

        <div className="bs-menu-wrap bs-menu-view bs-desktop-only">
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
              <ViewSettingsControls
                fontSize={fontSize}
                onFontSizeChange={onFontSizeChange}
                renderer={renderer}
                onToggleRenderer={onToggleRenderer}
                palette={palette}
                onTogglePalette={onTogglePalette}
              />
            </div>
          )}
        </div>
      </div>

      <div className="bs-controls">
        <div className="bs-seg bs-lang-seg bs-desktop-only" title="Bahasa label blok">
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
                  className="bs-btn indigo bs-desktop-only"
                  onClick={onStep}
                  title="Jalankan 1 blok berikutnya"
                >
                  <StepForward size={15} />
                  <span>Langkah</span>
                </button>
                <button
                  key="top-continue"
                  type="button"
                  className="bs-btn primary bs-desktop-only"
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
              {allowStep && (
                <button
                  key="top-step"
                  type="button"
                  className="bs-btn indigo bs-desktop-only"
                  onClick={onStep}
                  title="Jalankan langkah demi langkah (1 blok tiap klik)"
                >
                  <StepForward size={15} />
                  <span>Langkah</span>
                </button>
              )}
              <button key="top-run" type="button" className="bs-btn primary" onClick={onRun}>
                <Play size={15} fill="currentColor" />
                <span>{runLabel}</span>
              </button>
            </>
          )}
        </div>

        <button
          type="button"
          className={`bs-btn bs-mobile-menu-btn bs-mobile-only ${openMenu === 'mobile' ? 'on' : ''}`}
          onClick={() => setOpenMenu((m) => (m === 'mobile' ? null : 'mobile'))}
          aria-label={openMenu === 'mobile' ? 'Tutup menu' : 'Buka menu'}
          aria-expanded={openMenu === 'mobile'}
        >
          {openMenu === 'mobile' ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>

      {openMenu === 'mobile' && (
        <>
          <div
            className="bs-mobile-sheet-backdrop"
            onClick={() => setOpenMenu(null)}
            aria-hidden="true"
          />
          <div className="bs-mobile-sheet" role="dialog" aria-label="Menu Blockly Studio">
            {appMode === 'studio' ? (
              <>
                <div className="bs-sheet-section">
                  <div className="bs-sheet-title">Latihan & Eksekusi</div>
                  <button
                    type="button"
                    className="bs-sheet-featured"
                    onClick={() => {
                      setOpenMenu(null);
                      onOpenPresets();
                    }}
                  >
                    <span className="bs-sheet-featured-ic">
                      <FolderOpen size={19} />
                    </span>
                    <span className="bs-sheet-featured-txt">
                      <b>Contoh Latihan</b>
                      <small>Pilih contoh program siap pakai & uji logika</small>
                    </span>
                  </button>

                  {!running && allowStep && (
                    <button
                      type="button"
                      className="bs-sheet-action-btn"
                      onClick={() => {
                        setOpenMenu(null);
                        onStep();
                      }}
                    >
                      <StepForward size={17} />
                      <span>Mode Langkah demi Langkah</span>
                    </button>
                  )}
                </div>

                <div className="bs-sheet-section">
                  <div className="bs-sheet-title">Proyek (.json)</div>
                  <div className="bs-sheet-file-grid">
                    <label className="bs-sheet-tile">
                      <Upload size={17} />
                      <span>Buka</span>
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
                      className="bs-sheet-tile"
                      onClick={() => {
                        setOpenMenu(null);
                        onExportFile();
                      }}
                    >
                      <Download size={17} />
                      <span>Simpan</span>
                    </button>
                    <button
                      type="button"
                      className="bs-sheet-tile danger"
                      onClick={() => {
                        setOpenMenu(null);
                        onClear();
                      }}
                    >
                      <Trash2 size={17} />
                      <span>Bersihkan</span>
                    </button>
                  </div>
                </div>
              </>
            ) : (
              !running &&
              allowStep && (
                <div className="bs-sheet-section">
                  <div className="bs-sheet-title">Eksekusi Misi</div>
                  <button
                    type="button"
                    className="bs-sheet-action-btn"
                    onClick={() => {
                      setOpenMenu(null);
                      onStep();
                    }}
                  >
                    <StepForward size={17} />
                    <span>Mode Langkah demi Langkah</span>
                  </button>
                </div>
              )
            )}

            <div className="bs-sheet-section">
              <div className="bs-view-group">
                <span className="bs-view-label">Bahasa Label Blok</span>
                <div className="bs-seg">
                  <button
                    type="button"
                    className={lang === 'en' ? 'on' : ''}
                    onClick={() => onLangChange('en')}
                  >
                    English (EN)
                  </button>
                  <button
                    type="button"
                    className={lang === 'id' ? 'on' : ''}
                    onClick={() => onLangChange('id')}
                  >
                    Indonesia (ID)
                  </button>
                </div>
              </div>

              <ViewSettingsControls
                fontSize={fontSize}
                onFontSizeChange={onFontSizeChange}
                renderer={renderer}
                onToggleRenderer={onToggleRenderer}
                palette={palette}
                onTogglePalette={onTogglePalette}
              />
            </div>
          </div>
        </>
      )}
      </header>

      <div className="bs-mobile-modebar bs-mobile-only" role="tablist" aria-label="Pilih Mode Belajar">
        <button
          type="button"
          role="tab"
          aria-selected={appMode === 'studio'}
          className={`bs-mmode-tab ${appMode === 'studio' ? 'on' : ''}`}
          onClick={() => onAppModeChange?.('studio')}
        >
          Blockly Studio
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={appMode === 'games'}
          className={`bs-mmode-tab ${appMode === 'games' ? 'on' : ''}`}
          onClick={() => onAppModeChange?.('games')}
        >
          Blockly Games
        </button>
      </div>
    </>
  );
}
