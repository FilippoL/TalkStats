import { useState } from 'react';
import { Language, getTranslations } from '../i18n/translations';
import type { ReportData } from '../analysis/report';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  lang: Language;
  report: ReportData;
}

export function ShareModal({ isOpen, onClose, lang, report }: ShareModalProps) {
  const tr = getTranslations(lang);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const generate = async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...report, language: lang }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.detail);
      setUrl(`${window.location.origin}/share/${body.share_id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to create the link');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    await navigator.clipboard.writeText(url!);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const close = () => {
    setUrl(null);
    setError(null);
    onClose();
  };

  return (
    <div className="overlay">
      <div className="modal" role="dialog" aria-modal="true" aria-label={tr.shareLink}>
        <h2>{tr.shareLink}</h2>
        {error && <p className="error" role="alert">{error}</p>}
        <p className="hint">
          {lang === 'it'
            ? 'Il link salva i numeri del report (nomi, conteggi, parole più usate), non i messaggi. Scade dopo 1 ora.'
            : 'The link stores the report numbers (names, counts, top words), not your messages. It expires after 1 hour.'}
        </p>
        {url ? (
          <div className="merge">
            <input type="text" readOnly value={url} aria-label={tr.shareLink} />
            <button className="btn" onClick={copy}>{copied ? tr.shareLinkCopied : tr.copyLink}</button>
          </div>
        ) : (
          <button className="btn" onClick={generate} disabled={busy}>
            {busy ? tr.generating : lang === 'it' ? 'Genera link' : 'Create link'}
          </button>
        )}
        <div className="modal-foot">
          <button className="btn btn-quiet" onClick={close}>{tr.close}</button>
        </div>
      </div>
    </div>
  );
}
