import { useState } from 'react';
import { Check, Copy } from 'lucide-react';

export default function CodePanel({ codes }) {
  const [langTab, setLangTab] = useState('js');
  const [copied, setCopied] = useState(false);

  const activeCode = langTab === 'js' ? codes.js : codes.python;

  const copyCode = async () => {
    if (!activeCode) return;
    try {
      await navigator.clipboard.writeText(activeCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* abaikan bila clipboard diblokir */
    }
  };

  return (
    <div className="bs-tab-body">
      <div className="bs-console-head">
        <div className="bs-seg">
          <button type="button" className={langTab === 'js' ? 'on' : ''} onClick={() => setLangTab('js')}>
            JavaScript
          </button>
          <button type="button" className={langTab === 'python' ? 'on' : ''} onClick={() => setLangTab('python')}>
            Python
          </button>
        </div>

        <button type="button" className="bs-btn" disabled={!activeCode} onClick={copyCode}>
          {copied ? <Check size={15} color="#059669" /> : <Copy size={15} />}
          <span>{copied ? 'Tersalin!' : 'Salin Kode'}</span>
        </button>
      </div>

      <pre className="bs-code-pre">
        {activeCode || '// Susun blok di kanvas kiri untuk melihat kode programnya...'}
      </pre>
    </div>
  );
}
