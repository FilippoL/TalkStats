import { useState, useMemo, useDeferredValue } from 'react';
import { getTranslations } from '../i18n/translations';
import { buildReport, Filters } from '../analysis/report';
import { Report } from './Report';
import { Compare } from './Compare';
import { Wrapped } from './Wrapped';
import { AuthorSelector } from './AuthorSelector';
import { TimeRangeSelector } from './TimeRangeSelector';
import { ExportModal } from './ExportModal';
import { ShareModal } from './ShareModal';
import { LoadedChat } from './FileUpload';

const NO_FILTERS: Filters = { authors: [], start: '', end: '', timeGroup: 'week', merged: {}, excluded: [] };

export function Dashboard({ chat }: { chat: LoadedChat }) {
  const { messages, lang } = chat;
  const tr = getTranslations(lang);
  const [filters, setFilters] = useState(NO_FILTERS);
  const [modal, setModal] = useState<'export' | 'share' | 'wrapped' | null>(null);
  const change = (patch: Partial<Filters>) => setFilters(f => ({ ...f, ...patch }));

  // shortcut: computed on the main thread (about 0.3s for 18k messages); move to a worker if big chats stutter.
  const applied = useDeferredValue(filters);
  const report = useMemo(() => buildReport(messages, applied, lang), [messages, applied, lang]);

  const originals = useMemo(() => [...new Set(messages.filter(m => !m.isSystem).map(m => m.author))].sort(), [messages]);
  const mergedNames = [...new Set(Object.values(filters.merged))];
  const people = [...originals, ...mergedNames.filter(n => !originals.includes(n))];
  const available = people.filter(n => !filters.excluded.includes(n) && (!filters.merged[n] || filters.merged[n] === n));

  const merge = (names: string[], into: string) =>
    setFilters(f => {
      const merged = { ...f.merged };
      // Names merged earlier into one of these move along with it.
      for (const [from, to] of Object.entries(merged)) if (names.includes(to)) merged[from] = into;
      names.forEach(n => (merged[n] = into));
      const selected = f.authors.some(a => names.includes(a));
      return { ...f, merged, authors: selected ? [...f.authors.filter(a => !names.includes(a)), into] : f.authors };
    });

  const exclude = (name: string) =>
    setFilters(f => ({
      ...f,
      excluded: [...f.excluded, name, ...Object.keys(f.merged).filter(k => f.merged[k] === name)],
      authors: f.authors.filter(a => a !== name),
    }));

  const swears = report.stats.grouped_data.bestemmiometro;

  return (
    <div className="dashboard">
      <ExportModal isOpen={modal === 'export'} onClose={() => setModal(null)} lang={lang} hasBestemmiometro={!!swears?.total} />
      <ShareModal isOpen={modal === 'share'} onClose={() => setModal(null)} lang={lang} report={report} />
      {modal === 'wrapped' && <Wrapped report={report} lang={lang} onClose={() => setModal(null)} />}

      <div className="filters" aria-label={tr.filters}>
        <AuthorSelector
          selectedAuthors={filters.authors}
          onSelectionChange={authors => change({ authors })}
          onMergeAuthors={merge}
          onDeleteAuthor={exclude}
          onReset={() => change({ authors: [], merged: {}, excluded: [] })}
          hasModifications={filters.excluded.length > 0 || Object.keys(filters.merged).length > 0}
          availableAuthors={available}
          lang={lang}
        />
        <div className="toolbar">
          <TimeRangeSelector
            timeGroup={filters.timeGroup}
            onTimeGroupChange={timeGroup => change({ timeGroup })}
            startDate={filters.start}
            endDate={filters.end}
            onStartDateChange={start => change({ start })}
            onEndDateChange={end => change({ end })}
            lang={lang}
          />
          <div className="actions">
            <button className="btn btn-quiet" onClick={() => setModal('export')}>{tr.exportPDF}</button>
            <button className="btn btn-quiet" onClick={() => setModal('share')}>{tr.share}</button>
            <button className="btn" onClick={() => setModal('wrapped')}>Chat Wrapped</button>
          </div>
        </div>
      </div>

      <div id="dashboard-content">
        {report.stats.total_messages === 0 ? (
          <p className="notice">{lang === 'it' ? 'Nessun messaggio con questi filtri.' : 'No messages match these filters.'}</p>
        ) : (
          <Report data={report} lang={lang} timeGroup={applied.timeGroup} people={people}>
            <Compare messages={messages} filters={applied} lang={lang} />
          </Report>
        )}
      </div>
    </div>
  );
}
