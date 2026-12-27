import { useEffect, useState } from 'react';
import { Eraser, Moon, Sun } from 'lucide-react';

export default function OutputPanel({
  outputText,
  vars,
  traceRows = [],
  traceVars = [],
  traceTruncated = false,
  error,
  running,
  stepping,
  stepInfo,
  onClearOutput,
}) {
  const [lightConsole, setLightConsole] = useState(false);
  const [varView, setVarView] = useState('final');

  useEffect(() => {
    if (stepping) setVarView('trace');
  }, [stepping]);

  const hasPrintInTrace = traceRows.some((r) => Boolean(r.printed));
  const shownVars = stepping && stepInfo?.vars ? stepInfo.vars : vars;

  return (
    <div className="bs-tab-body">
      <div className="bs-console-head">
        {stepping && stepInfo ? (
          <span className="bs-step-pill" title={stepInfo.label}>
            Langkah #{stepInfo.stepIndex} · Siap: {stepInfo.label}
          </span>
        ) : (
          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: running ? '#059669' : '#475569' }}>
            {running ? 'Menjalankan program…' : 'Konsol Output'}
          </span>
        )}
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <button
            type="button"
            className="bs-btn"
            onClick={() => setLightConsole((l) => !l)}
            title="Ganti warna latar konsol (Terang / Gelap)"
          >
            {lightConsole ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <button type="button" className="bs-btn" onClick={onClearOutput} title="Bersihkan output">
            <Eraser size={15} />
          </button>
        </div>
      </div>

      {error && <div className="bs-error-box">⚠️ {error}</div>}

      <pre className={`bs-console ${lightConsole ? 'light' : ''}`} aria-live="polite">
        {outputText}
      </pre>

      <div className="bs-vars-box">
        <div className="bs-vars-head">
          <div className="bs-seg">
            <button
              type="button"
              className={varView === 'final' ? 'on' : ''}
              onClick={() => setVarView('final')}
            >
              {stepping ? `Variabel Saat Ini (${shownVars.length})` : `Variabel Akhir (${shownVars.length})`}
            </button>
            <button
              type="button"
              className={varView === 'trace' ? 'on' : ''}
              onClick={() => setVarView('trace')}
            >
              Tabel Jejak ({traceRows.length})
            </button>
          </div>
        </div>

        {varView === 'final' ? (
          shownVars.length === 0 ? (
            <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
              {stepping
                ? 'Klik Langkah lagi untuk mengeksekusi blok yang tersorot.'
                : 'Jalankan program untuk melihat isi akhir variabelmu.'}
            </div>
          ) : (
            <div className="bs-vars-grid">
              {shownVars.map((v) => (
                <div key={v.name} className="bs-var-pill">
                  <span>{v.name}</span> = {v.value}
                </div>
              ))}
            </div>
          )
        ) : traceRows.length === 0 ? (
          <div style={{ fontSize: '0.84rem', color: '#64748b' }}>
            Jalankan atau klik Langkah untuk melihat perubahan nilai variabel tiap tahap.
          </div>
        ) : (
          <div className="bs-trace-wrap">
            <table className="bs-trace-table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Blok</th>
                  {traceVars.map((name) => (
                    <th key={name}>{name}</th>
                  ))}
                  {hasPrintInTrace && <th>Cetak</th>}
                </tr>
              </thead>
              <tbody>
                {traceRows.map((row) => (
                  <tr key={row.step}>
                    <td className="bs-trace-num">{row.step}</td>
                    <td className="bs-trace-blk" title={row.label}>
                      {row.label}
                    </td>
                    {traceVars.map((name) => {
                      const changed = row.changed.includes(name);
                      return (
                        <td key={name} className={changed ? 'changed' : ''}>
                          {row.values[name] ?? '—'}
                        </td>
                      );
                    })}
                    {hasPrintInTrace && (
                      <td className={row.printed ? 'printed' : ''}>{row.printed || '—'}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {traceTruncated && (
              <div className="bs-trace-note">Menampilkan 100 perubahan pertama.</div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
