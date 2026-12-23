import { useState, useMemo } from 'react';
import type { Msg } from '../analysis/parse';
import { selectMessages, Filters } from '../analysis/report';
import { computeStats, emojiStats, DAY } from '../analysis/stats';
import { Language } from '../i18n/translations';

const day = (time: number) => new Date(time).toISOString().slice(0, 10);

export function Compare({ messages, filters, lang }: { messages: Msg[]; filters: Filters; lang: Language }) {
  const it = lang === 'it';
  const span = useMemo(() => {
    let first = Infinity;
    let last = -Infinity;
    for (const m of messages) {
      first = Math.min(first, m.time);
      last = Math.max(last, m.time);
    }
    const middle = first + (last - first) / 2;
    return [day(first), day(middle), day(middle + DAY), day(last)];
  }, [messages]);
  const [range, setRange] = useState(span);

  const [before, after] = useMemo(
    () =>
      [0, 2].map(i => {
        const selected = selectMessages(messages, { ...filters, start: range[i], end: range[i + 1] });
        const stats = computeStats(selected, 'month', lang);
        const days = Math.max(1, Math.round((Date.parse(range[i + 1]) - Date.parse(range[i])) / DAY) + 1) || 1;
        return { stats, emojis: emojiStats(selected).emojis_per_message, days };
      }),
    [messages, filters, range, lang]
  );

  const rows: [string, number, number][] = [
    [it ? 'Messaggi' : 'Messages', before.stats.total_messages, after.stats.total_messages],
    [it ? 'Al giorno' : 'Per day', before.stats.total_messages / before.days, after.stats.total_messages / after.days],
    [it ? 'Persone attive' : 'Active people', before.stats.total_authors, after.stats.total_authors],
    ['Media', before.stats.media_stats!.total_media, after.stats.media_stats!.total_media],
    [it ? 'Emoji per messaggio' : 'Emojis per message', before.emojis, after.emojis],
    [
      it ? 'Parolacce ogni 100' : 'Swears per 100',
      before.stats.grouped_data.bestemmiometro!.total_per_capita,
      after.stats.grouped_data.bestemmiometro!.total_per_capita,
    ],
  ];
  const names = [...new Set([...before.stats.author_stats, ...after.stats.author_stats].map(a => a.author))];
  const count = (p: typeof before, name: string) => p.stats.author_stats.find(a => a.author === name)?.message_count ?? 0;
  const format = (n: number) => n.toLocaleString(it ? 'it-IT' : 'en-GB', { maximumFractionDigits: 2 });
  const change = (a: number, b: number) => (a ? `${b >= a ? '+' : ''}${Math.round(((b - a) / a) * 100)}%` : '·');

  return (
    <section className="panel panel-wide">
      <h2>{it ? 'Confronta due periodi' : 'Compare two periods'}</h2>
      <div className="range">
        {[0, 2].map(i => (
          <fieldset key={i}>
            <legend>{i === 0 ? (it ? 'Prima' : 'Before') : it ? 'Dopo' : 'After'}</legend>
            {[i, i + 1].map(j => (
              <input
                key={j}
                type="date"
                aria-label={j === i ? (it ? 'Dal' : 'From') : it ? 'Al' : 'To'}
                value={range[j]}
                onChange={e => e.target.value && setRange(range.map((v, k) => (k === j ? e.target.value : v)))}
              />
            ))}
          </fieldset>
        ))}
      </div>
      <div className="table-scroll">
        <table>
          <thead>
            <tr><th /><th>{it ? 'Prima' : 'Before'}</th><th>{it ? 'Dopo' : 'After'}</th><th>±</th></tr>
          </thead>
          <tbody>
            {rows.map(([label, a, b]) => (
              <tr key={label}><th>{label}</th><td>{format(a)}</td><td>{format(b)}</td><td>{change(a, b)}</td></tr>
            ))}
            {names.map(name => (
              <tr key={name}>
                <th>{name}</th>
                <td>{format(count(before, name))}</td>
                <td>{format(count(after, name))}</td>
                <td>{change(count(before, name), count(after, name))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
