import type { Msg } from './parse.ts';
import type { StatsResponse, TimeSeriesDataPoint, WordFrequencyResponse, EmojiStatsResponse, InsightResponse } from '../types';
import { countSwears } from './swears.ts';

export const DAY = 86_400_000;
const iso = (time: number) => new Date(time).toISOString().slice(0, 19);
const bump = <K>(map: Map<K, number>, key: K, by = 1) => map.set(key, (map.get(key) ?? 0) + by);
const ranked = <K>(map: Map<K, number>) => [...map].sort((a, b) => b[1] - a[1]);
const length = (text: string) => [...text].length;

function periodStart(time: number, group: string): number {
  const d = new Date(time);
  if (group === 'hour') return d.setUTCMinutes(0, 0, 0);
  d.setUTCHours(0, 0, 0, 0);
  if (group === 'week') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  if (group === 'month') d.setUTCDate(1);
  return d.getTime();
}

function series(messages: Msg[], group: string): TimeSeriesDataPoint[] {
  const counts = new Map<number, number>();
  messages.forEach(m => bump(counts, periodStart(m.time, group)));
  return [...counts].sort((a, b) => a[0] - b[0]).map(([t, value]) => ({ timestamp: iso(t), value }));
}

export function computeStats(all: Msg[], group: string, language: string): StatsResponse {
  const messages = all.filter(m => !m.isSystem);
  const authors = new Map<string, { count: number; chars: number; written: number; media: number }>();
  const heatmap = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  let first = Infinity;
  let last = -Infinity;

  for (const m of messages) {
    const a = authors.get(m.author) ?? { count: 0, chars: 0, written: 0, media: 0 };
    a.count++;
    if (m.content) {
      a.chars += length(m.content);
      a.written++;
    }
    if (m.isMedia) a.media++;
    authors.set(m.author, a);
    const d = new Date(m.time);
    heatmap[(d.getUTCDay() + 6) % 7][d.getUTCHours()]++;
    first = Math.min(first, m.time);
    last = Math.max(last, m.time);
  }

  const media = messages.filter(m => m.isMedia);
  return {
    total_messages: messages.length,
    total_authors: authors.size,
    date_range: { start: messages.length ? iso(first) : null, end: messages.length ? iso(last) : null },
    author_stats: [...authors]
      .map(([author, a]) => ({
        author,
        message_count: a.count,
        avg_message_length: a.written ? a.chars / a.written : 0,
        total_chars: a.chars,
        media_count: a.media,
      }))
      .sort((a, b) => b.message_count - a.message_count),
    media_stats: {
      total_media: media.length,
      media_percentage: messages.length ? (media.length / messages.length) * 100 : 0,
      media_by_author: Object.fromEntries([...authors].filter(([, a]) => a.media).map(([n, a]) => [n, a.media])),
      media_over_time: series(media, group),
    },
    time_series: series(messages, group),
    grouped_data: {
      heatmap,
      message_lengths: messages.filter(m => m.content && !m.isMedia).map(m => length(m.content)),
      bestemmiometro: countSwears(messages, language),
    },
  };
}

const STOPWORDS = new Set(
  ('il lo la i gli le un uno una dei degli delle del della dello dell di a da in con su per tra fra sul sulla sull sulle sugli sui ' +
    'nel nella nelle negli nei nello nell che chi cosa come dove quando perché quello questa questo quelli quelle quanto quanta ' +
    'quanti quante cui quale quali è sono sei siamo siete ho hai ha abbiamo avete hanno essere avere fare dire andare venire ' +
    'stare dare sapere volere dovere potere mi ti ci vi si ne non e o ma però anche pure solo soli sola sole molto molta molti ' +
    'molte più meno tanto tanta tanti tante tutto tutta tutti tutte altro altra altri altre ogni ognuno the an and or but on at ' +
    'to for of with by from as is was are this that these those what which who where when why how am were be been being have ' +
    'has had having me you he she it we they him her us them no not never neither nor also too either very much many more most ' +
    'less least media ' +
    // chat filler that would otherwise top every Italian chat
    'io tu lui lei noi voi loro te me se l d al alla allo ai agli alle dal dalla mio mia tuo tua suo sua c m t s v n ' +
    'fa fai faccio fanno sto sta stai stanno so sa sai va vai vado dai poi già qui qua lì là no sì ok era ero cioè ' +
    'i\'m it\'s s t m re ve ll').split(' ')
);

export function wordFrequency(messages: Msg[], limit: number, minLength = 1): WordFrequencyResponse {
  const counts = new Map<string, number>();
  for (const m of messages) {
    if (m.isSystem || !m.content) continue; // captions count
    const text = m.content.replace(/http\S+|www\.\S+/g, '').replace(/\S+@\S+/g, '');
    for (const word of text.match(/[\p{L}\p{N}_]+/gu) ?? []) {
      const lower = word.toLowerCase();
      if (length(lower) >= minLength && !STOPWORDS.has(lower)) bump(counts, lower);
    }
  }
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  return {
    words: ranked(counts).slice(0, limit).map(([word, count]) => ({ word, count, frequency: (count / total) * 100 })),
    total_words: total,
    unique_words: counts.size,
  };
}

// One grapheme that renders as an emoji, including flags, keycaps and joined sequences.
const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}{2}|[#*0-9]\uFE0F?\u20E3/u;
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
export const emojisIn = (text: string): string[] =>
  EMOJI.test(text) ? [...graphemes.segment(text)].map(s => s.segment).filter(s => EMOJI.test(s) && !/^[©®™]$/.test(s)) : [];

export function emojiStats(messages: Msg[]): EmojiStatsResponse {
  const written = messages.filter(m => !m.isSystem && m.content);
  const all = new Map<string, number>();
  const byAuthor = new Map<string, Map<string, number>>();
  const sent = new Map<string, number>();
  let total = 0;
  for (const m of written) {
    bump(sent, m.author);
    for (const e of emojisIn(m.content)) {
      total++;
      bump(all, e);
      if (!byAuthor.has(m.author)) byAuthor.set(m.author, new Map());
      bump(byAuthor.get(m.author)!, e);
    }
  }
  const sum = (map: Map<string, number>) => [...map.values()].reduce((a, b) => a + b, 0);
  const top = (map: Map<string, number>, n: number) => ranked(map).slice(0, n).map(([emoji, count]) => ({ emoji, count }));
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    total_emojis: total,
    unique_emojis: all.size,
    top_emojis: top(all, 30),
    by_author: Object.fromEntries(
      [...byAuthor]
        .sort((a, b) => sum(b[1]) - sum(a[1]))
        .map(([name, map]) => [name, { total: sum(map), unique: map.size, top_emojis: top(map, 10), per_message: round(sum(map) / sent.get(name)!) }])
    ),
    emojis_per_message: written.length ? round(total / written.length) : 0,
  };
}

export function insights(all: Msg[], stats: StatsResponse, language: string): InsightResponse {
  const messages = all.filter(m => !m.isSystem);
  const it = language === 'it';
  const out: InsightResponse['insights'] = [];
  const add = (category: string, en: [string, string], itText: [string, string]) => {
    const [title, description] = it ? itText : en;
    out.push({ category, title, description });
  };
  const total = messages.length;
  if (!total) return { insights: out };
  const start = Date.parse(stats.date_range.start + 'Z');
  const end = Date.parse(stats.date_range.end + 'Z');
  const days = Math.floor((end - start) / DAY);
  const avg = (days > 0 ? total / days : total).toFixed(1);
  add('activity', ['Average activity', `On average, ${avg} messages are sent per day`], ['Attività media', `In media ${avg} messaggi al giorno`]);

  if (total > 1) {
    const middle = start + (end - start) / 2;
    const early = messages.filter(m => m.time < middle).length;
    const late = messages.filter(m => m.time > middle).length;
    const trend = late > early ? ['increasing', 'in aumento'] : early > late ? ['decreasing', 'in diminuzione'] : ['stable', 'stabile'];
    add('temporal', ['Activity trend', `Conversation activity is ${trend[0]} over time`], ['Tendenza', `L'attività è ${trend[1]} nel tempo`]);
  }
  const word = wordFrequency(messages, 1, 4).words[0];
  if (word) {
    add('words', ['Most used word', `'${word.word}' appears ${word.count} times`], ['Parola più usata', `'${word.word}' compare ${word.count} volte`]);
  }
  const lengths = stats.grouped_data.message_lengths ?? [];
  if (lengths.length) {
    const mean = Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length);
    add('words', ['Message length', `Messages average ${mean} characters`], ['Lunghezza', `I messaggi hanno in media ${mean} caratteri`]);
  }
  return { insights: out };
}
