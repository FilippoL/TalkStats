import { getTranslations, Language } from '../../i18n/translations';
import { RankList } from '../RankList';

const BINS = [0, 50, 100, 200, 500, 1000, Infinity];

export function MessageLengthHistogram({ messageLengths, lang }: { messageLengths: number[]; lang: Language }) {
  const tr = getTranslations(lang);
  const items = BINS.slice(0, -1).map((min, i) => ({
    label: BINS[i + 1] === Infinity ? `${min}+` : `${min}-${BINS[i + 1]}`,
    value: messageLengths.filter(n => n >= min && n < BINS[i + 1]).length,
  }));

  return <RankList items={items} moreLabel={tr.showMore} />;
}
