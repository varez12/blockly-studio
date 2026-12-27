import { useEffect, useRef, useState } from 'react';

export default function PromptModal({ promptState, onConfirm, onCancel }) {
  const [val, setVal] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!promptState) return undefined;
    setVal('');
    const raf = requestAnimationFrame(() => inputRef.current?.focus());
    return () => cancelAnimationFrame(raf);
  }, [promptState]);

  if (!promptState) return null;

  const submit = (e) => {
    e.preventDefault();
    const submitted = val;
    setVal('');
    onConfirm(submitted);
  };

  const cancel = () => {
    setVal('');
    onCancel();
  };

  return (
    <div className="bs-backdrop">
      <form className="bs-modal" onSubmit={submit} style={{ maxWidth: '28rem' }}>
        <div className="bs-modal-head">
          <h2>Input Program</h2>
        </div>
        <div style={{ fontWeight: 600, fontSize: '1.05rem' }}>{promptState.message}</div>
        <input
          ref={inputRef}
          type={promptState.isNumber ? 'number' : 'text'}
          step="any"
          autoFocus
          className="bs-input-field"
          placeholder={promptState.isNumber ? 'Ketik angka...' : 'Ketik teks...'}
          value={val}
          onChange={(e) => setVal(e.target.value)}
        />
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
          <button type="button" className="bs-btn" onClick={cancel}>
            Batal
          </button>
          <button type="submit" className="bs-btn primary">
            Kirim Input
          </button>
        </div>
      </form>
    </div>
  );
}
