import { useState } from 'react';

export interface RankItem {
  label: string;
  value: number;
  color?: string;
  note?: string;
}

interface RankListProps {
  items: RankItem[];
  limit?: number;
  moreLabel?: string;
  format?: (value: number) => string;
}

// Horizontal bars in plain HTML: labels wrap instead of colliding or being dropped.
export function RankList({ items, limit, moreLabel, format = v => v.toLocaleString() }: RankListProps) {
  const [all, setAll] = useState(false);
  const max = Math.max(...items.map(i => i.value), 1);
  const shown = limit && !all ? items.slice(0, limit) : items;

  return (
    <>
      <ul className="rank">
        {shown.map(item => (
          <li key={item.label}>
            <span className="rank-label">{item.label}</span>
            <span className="rank-value">{format(item.value)}</span>
            <span className="rank-track">
              <span style={{ width: `${(item.value / max) * 100}%`, background: item.color }} />
            </span>
            {item.note && <span className="rank-note">{item.note}</span>}
          </li>
        ))}
      </ul>
      {limit && !all && items.length > limit && (
        <button className="btn btn-quiet" onClick={() => setAll(true)}>{moreLabel}</button>
      )}
    </>
  );
}
