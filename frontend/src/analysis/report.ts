import type { Msg } from './parse.ts';
import type { StatsResponse, WordFrequencyResponse, InsightResponse, EmojiStatsResponse } from '../types';
import { computeStats, wordFrequency, emojiStats, insights, DAY } from './stats.ts';
import { peopleStats, type Habits, type Award } from './people.ts';

export interface Filters {
  /** Names after merging; empty means everyone. */
  authors: string[];
  start: string;
  end: string;
  timeGroup: string;
  merged: Record<string, string>;
  excluded: string[];
}

export interface ReportData {
  stats: StatsResponse;
  word_freq: WordFrequencyResponse;
  insights: InsightResponse;
  emoji_stats: EmojiStatsResponse;
  habits: Habits[];
  awards: Award[];
}

/** Merges, exclusions and filters happen here, once, so every number agrees. */
export function selectMessages(messages: Msg[], f: Filters): Msg[] {
  const excluded = new Set(f.excluded);
  const chosen = new Set(f.authors);
  const from = f.start ? Date.parse(`${f.start}T00:00:00Z`) : -Infinity;
  const to = f.end ? Date.parse(`${f.end}T00:00:00Z`) + DAY : Infinity; // the end day counts
  const out: Msg[] = [];
  for (const m of messages) {
    if (m.time < from || m.time >= to) continue;
    if (m.isSystem) {
      out.push(m);
      continue;
    }
    if (excluded.has(m.author)) continue;
    const author = f.merged[m.author] ?? m.author;
    if (chosen.size && !chosen.has(author)) continue;
    out.push(author === m.author ? m : { ...m, author });
  }
  return out;
}

export function buildReport(messages: Msg[], filters: Filters, language: string): ReportData {
  const selected = selectMessages(messages, filters);
  const stats = computeStats(selected, filters.timeGroup, language);
  return {
    stats,
    word_freq: wordFrequency(selected, 50),
    insights: insights(selected, stats, language),
    emoji_stats: emojiStats(selected),
    ...peopleStats(selected),
  };
}
