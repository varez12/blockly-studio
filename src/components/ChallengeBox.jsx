import { useState } from 'react';
import { ArrowLeft, CheckCircle2, FlaskConical, HelpCircle, RotateCcw, X, XCircle } from 'lucide-react';

export default function ChallengeBox({
  challenge,
  result,
  checking,
  disabled,
  onCheck,
  onDismissResult,
  onBackToBlocks,
  onResetCanvas,
}) {
  const [showHints, setShowHints] = useState(false);

  if (!challenge) return null;

  const allPassed = result && result.passed === result.total;

  return (
    <div className="bs-challenge-bar">
      <div className="bs-challenge-top">
        <div className="bs-challenge-meta">
          <div className="bs-challenge-title">{challenge.title}</div>
          <div className="bs-challenge-goal">{challenge.goal}</div>
        </div>
        <div className="bs-challenge-actions">
          <button
            type="button"
            className={`bs-btn bs-btn-sm ${showHints ? 'indigo' : ''}`}
            onClick={() => setShowHints((s) => !s)}
            title="Lihat petunjuk & ide eksplorasi"
          >
            <HelpCircle size={14} />
            <span>Petunjuk</span>
          </button>
          <button
            type="button"
            className="bs-btn bs-btn-sm indigo"
            disabled={checking || disabled}
            onClick={onCheck}
            title="Uji program pada beberapa kasus batas"
          >
            <FlaskConical size={14} />
            <span>{checking ? 'Menguji…' : 'Cek Logika'}</span>
          </button>
        </div>
      </div>

      {showHints && (
        <div className="bs-challenge-hints">
          <div className="bs-challenge-goal-mobile">
            <b>Tujuan:</b> {challenge.goal}
          </div>
          {challenge.hints?.map((h, i) => (
            <div key={i}>• {h}</div>
          ))}
          {challenge.explore && (
            <div className="bs-challenge-explore">
              <b>Eksplorasi:</b> {challenge.explore}
            </div>
          )}
        </div>
      )}

      {result && (
        <div className={`bs-challenge-result ${allPassed ? 'ok' : 'warn'}`}>
          <div className="bs-challenge-res-head">
            <span>
              {allPassed ? '✓' : '!'} {result.summary} ({result.passed}/{result.total})
            </span>
            <button
              type="button"
              className="bs-icon-close"
              onClick={onDismissResult}
              aria-label="Tutup hasil uji"
            >
              <X size={14} />
            </button>
          </div>
          <div className="bs-challenge-cases">
            {result.cases.map((c, idx) => (
              <div key={idx} className={`bs-case-row ${c.passed ? 'ok' : 'fail'}`}>
                <div className="bs-case-label">
                  {c.passed ? (
                    <CheckCircle2 size={14} color="#059669" style={{ flexShrink: 0 }} />
                  ) : (
                    <XCircle size={14} color="#dc2626" style={{ flexShrink: 0 }} />
                  )}
                  <span>{c.label}</span>
                </div>
                {!c.passed && (
                  <div className="bs-case-detail">
                    <span>
                      Harapan: <code>{c.expected}</code> · Hasil: <code>{c.actual}</code>
                    </span>
                    {c.hint && <div className="bs-case-hint">💡 {c.hint}</div>}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="bs-result-actions">
            <button
              type="button"
              className="bs-btn bs-btn-sm"
              onClick={onBackToBlocks || onDismissResult}
            >
              <ArrowLeft size={14} />
              <span>Kembali ke Blok</span>
            </button>
            {onResetCanvas && (
              <button
                type="button"
                className="bs-btn bs-btn-sm danger-soft"
                onClick={() => {
                  onResetCanvas();
                  onBackToBlocks?.();
                }}
              >
                <RotateCcw size={14} />
                <span>Bersihkan Kanvas</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
