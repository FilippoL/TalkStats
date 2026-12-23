import { useState, useEffect } from 'react';
import { Language } from '../i18n/translations';
import type { ReportData } from '../analysis/report';
import { Report } from './Report';

type Snapshot = ReportData & { language: string };

export function SharedDashboard({ shareId }: { shareId: string }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/share/${shareId}`)
      .then(async r => {
        if (!r.ok) throw new Error((await r.json()).detail);
        setSnapshot(await r.json());
      })
      .catch((e: Error) => setError(e.message));
  }, [shareId]);

  if (error) {
    return (
      <div className="notice">
        <h2>Share link expired or invalid</h2>
        <p>{error}</p>
        <a className="btn" href="/">Upload your own chat</a>
      </div>
    );
  }

  if (!snapshot) return <div className="notice"><h2>Loading shared report...</h2></div>;

  const lang: Language = snapshot.language === 'it' ? 'it' : 'en';

  return (
    <div className="dashboard">
      <p className="shared-note">
        {lang === 'it'
          ? 'Report condiviso in sola lettura. I dati sono quelli del momento della condivisione.'
          : 'Read-only shared report. The numbers are as they were when it was shared.'}
      </p>
      <Report data={snapshot} lang={lang} timeGroup="week" people={snapshot.stats.author_stats.map(a => a.author).sort()} />
    </div>
  );
}
