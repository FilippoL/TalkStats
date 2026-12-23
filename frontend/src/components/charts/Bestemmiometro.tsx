import { BestemmiometroData } from '../../types';
import { RankList } from '../RankList';
import { Timeline } from './Timeline';

const labels = {
  it: {
    title: 'Bestemmiometro',
    total: 'Totale',
    per100msg: 'Per 100 msg',
    uniqueTypes: 'Tipi Diversi',
    climaxDetected: 'Climax Rilevati',
    top10Items: 'Top 10 Bestemmie',
    perCapita: 'Bestemmie per 100 Messaggi (Per Capita)',
    rate: 'Tasso',
    timeline: 'Andamento nel Tempo',
    itemName: 'Bestemmie',
    authorDetail: 'Dettaglio per Autore (Top 5 Bestemmie)',
    streakRecord: 'Record Bestemmie Consecutive',
    streakDesc: 'Messaggi consecutivi con bestemmie dallo stesso autore',
    climaxAnalysis: 'Analisi Climax',
    climaxDesc: 'Bestemmie con vocali ripetute (es: dioooo, madonnaaaa)',
    totalClimax: 'Totale Climax',
    avgIntensity: 'Intensità Media',
    ranking: 'Classifica Bestemmiatori',
    position: 'Pos',
    author: 'Autore',
    perCapitaShort: 'Per Capita',
    streak: 'Streak',
    date: 'Data',
    climaxExamples: 'Esempi di Climax Rilevati',
    climax: 'Climax',
    msg: 'msg',
  },
  en: {
    title: 'Swear-O-Meter',
    total: 'Total',
    per100msg: 'Per 100 msg',
    uniqueTypes: 'Unique Words',
    climaxDetected: 'Emphasis Found',
    top10Items: 'Top 10 Swear Words',
    perCapita: 'Swear Words per 100 Messages (Per Capita)',
    rate: 'Rate',
    timeline: 'Trend Over Time',
    itemName: 'Swear Words',
    authorDetail: 'Detail by Author (Top 5 Words)',
    streakRecord: 'Consecutive Swearing Records',
    streakDesc: 'Consecutive messages with swear words by the same author',
    climaxAnalysis: 'Emphasis Analysis',
    climaxDesc: 'Swear words with repeated letters (e.g., fuuuck, shiiiit)',
    totalClimax: 'Total Emphasis',
    avgIntensity: 'Avg Intensity',
    ranking: 'Swearers Ranking',
    position: 'Pos',
    author: 'Author',
    perCapitaShort: 'Per Capita',
    streak: 'Streak',
    date: 'Date',
    climaxExamples: 'Examples of Emphasized Words',
    climax: 'Emphasis',
    msg: 'msg',
  },
};

export function Bestemmiometro({ data, color }: { data: BestemmiometroData; color: (author: string) => string }) {
  if (data.total === 0) return null;

  const lang = data.language === 'en' ? 'en' : 'it';
  const t = labels[lang];
  const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString(lang === 'it' ? 'it-IT' : 'en-GB') : '');
  const byValue = (record: Record<string, number>) => Object.entries(record).sort((a, b) => b[1] - a[1]);
  const phrases = byValue(data.by_phrase).filter(([, count]) => count > 0);

  // The server sends hourly counts; add them up per day.
  const perDay: Record<string, number> = {};
  Object.entries(data.timeline).forEach(([ts, count]) => {
    const key = `${ts.slice(0, 10)}T00:00:00`;
    perDay[key] = (perDay[key] || 0) + count;
  });

  return (
    <>
      <h2>{t.title}</h2>
      <ul className="figures">
        <li><b>{data.total}</b>{t.total}</li>
        <li><b>{data.total_per_capita}</b>{t.per100msg}</li>
        <li><b>{phrases.length}</b>{t.uniqueTypes}</li>
        <li><b>{data.climax_instances.length}</b>{t.climaxDetected}</li>
      </ul>

      <div className="split">
        <div>
          <h3>{t.ranking}</h3>
          <RankList
            items={byValue(data.by_author_total).map(([author, total]) => ({
              label: author,
              value: total,
              color: color(author),
              note: byValue(data.by_author[author] || {}).slice(0, 3).map(([p, n]) => `${p} ${n}`).join(', '),
            }))}
          />
          <h3>{t.perCapita}</h3>
          <RankList items={byValue(data.per_capita).map(([author, rate]) => ({ label: author, value: rate, color: color(author) }))} />
        </div>
        <div>
          <h3>{t.top10Items}</h3>
          <RankList items={phrases.slice(0, 10).map(([label, value]) => ({ label, value }))} />

          {data.consecutive_streaks.length > 0 && (
            <>
              <h3>{t.streakRecord}</h3>
              <p className="hint">{t.streakDesc}</p>
              <ol className="streaks">
                {data.consecutive_streaks.slice(0, 5).map((s, i) => (
                  <li key={i}><span>{s.author}</span><span>{s.count} {t.msg}, {day(s.timestamp)}</span></li>
                ))}
              </ol>
            </>
          )}
        </div>
      </div>

      {Object.keys(perDay).length > 1 && (
        <>
          <h3>{t.timeline}</h3>
          <Timeline
            timeGroup="day"
            name={t.itemName}
            data={Object.entries(perDay).map(([timestamp, value]) => ({ timestamp, value }))}
          />
        </>
      )}

      {data.climax_instances.length > 0 && (
        <>
          <h3>{t.climaxAnalysis}</h3>
          <p className="hint">{t.climaxDesc}. {t.avgIntensity}: {data.avg_climax_intensity}/5</p>
          <RankList items={byValue(data.climax_by_author).map(([author, n]) => ({ label: author, value: n, color: color(author) }))} />
          <ul className="tags" aria-label={t.climaxExamples}>
            {data.climax_instances.slice(0, 10).map((c, i) => <li key={i}>{c.text} ×{c.repetitions}</li>)}
          </ul>
        </>
      )}
    </>
  );
}
