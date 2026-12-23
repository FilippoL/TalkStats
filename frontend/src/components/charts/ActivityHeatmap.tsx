import { getTranslations, t, Language } from '../../i18n/translations';

const STEPS = [0, 1, 2, 3, 4, 5].map(n => `var(--heat${n})`);

export function ActivityHeatmap({ grid, lang }: { grid: number[][]; lang: Language }) {
  const tr = getTranslations(lang);
  const days = [tr.monday, tr.tuesday, tr.wednesday, tr.thursday, tr.friday, tr.saturday, tr.sunday];
  const max = Math.max(...grid.flat(), 1);
  const peakDay = grid.findIndex(row => row.includes(max));
  const peakHour = grid[peakDay]?.indexOf(max) ?? 0;

  return (
    <>
      <p className="lede">{t(tr.busiest, { day: days[peakDay] ?? '', hour: peakHour })}</p>
      <div className="heatmap" role="img" aria-label={t(tr.busiest, { day: days[peakDay] ?? '', hour: peakHour })}>
        {grid.map((row, d) => (
          <div className="heatmap-row" key={days[d]}>
            <span>{days[d].slice(0, 3)}</span>
            {row.map((value, hour) => (
              <i
                key={hour}
                title={`${days[d]} ${hour}:00 · ${value}`}
                style={{ background: STEPS[value === 0 ? 0 : Math.ceil((value / max) * (STEPS.length - 1))] }}
              />
            ))}
          </div>
        ))}
        <div className="heatmap-row heatmap-hours">
          <span />
          {Array.from({ length: 24 }, (_, h) => <b key={h}>{h % 6 === 0 ? h : ''}</b>)}
        </div>
      </div>
    </>
  );
}
