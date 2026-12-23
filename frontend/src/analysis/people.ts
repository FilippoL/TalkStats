import type { Msg } from './parse.ts';
import { emojisIn } from './stats.ts';

const HOUR = 3_600_000;
/** Silence after which the next message opens a new conversation. */
export const QUIET = 8 * HOUR;

export interface Habits {
  author: string;
  messages: number;
  /** Median minutes taken to answer someone else; null if they never did. */
  replyMinutes: number | null;
  /** Conversations opened after a long silence. */
  started: number;
  /** Share of their turns that nobody answered. */
  ignored: number;
}

export interface Award {
  id: 'nightOwl' | 'earlyBird' | 'essayist' | 'emojiAddict' | 'quickDraw' | 'starter' | 'paparazzi' | 'monologue';
  author: string;
  value: number;
}

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

export function peopleStats(all: Msg[]): { habits: Habits[]; awards: Award[] } {
  const messages = all.filter(m => !m.isSystem).sort((a, b) => a.time - b.time);
  const people = new Map<string, {
    n: number; replies: number[]; started: number; turns: number; ignored: number;
    night: number; early: number; chars: number; written: number; emojis: number; media: number; run: number;
  }>();
  const of = (name: string) => {
    let p = people.get(name);
    if (!p) people.set(name, (p = { n: 0, replies: [], started: 0, turns: 0, ignored: 0, night: 0, early: 0, chars: 0, written: 0, emojis: 0, media: 0, run: 0 }));
    return p;
  };

  let run = 0;
  messages.forEach((m, i) => {
    const p = of(m.author);
    const previous = messages[i - 1];
    const next = messages[i + 1];
    const gap = previous ? m.time - previous.time : Infinity;
    const newTurn = !previous || previous.author !== m.author || gap >= QUIET;
    p.n++;
    if (gap >= QUIET) p.started++;
    else if (previous.author !== m.author) p.replies.push(gap / 60_000);
    if (newTurn) {
      p.turns++;
      run = 0;
    }
    p.run = Math.max(p.run, ++run);
    // The turn ends here; nobody answered if the chat then went quiet.
    if (next && next.time - m.time >= QUIET) p.ignored++;

    const hour = new Date(m.time).getUTCHours();
    if (hour < 5) p.night++;
    else if (hour < 9) p.early++;
    if (m.isMedia) p.media++;
    else {
      p.written++;
      p.chars += [...m.content].length;
      p.emojis += emojisIn(m.content).length;
    }
  });

  const habits = [...people]
    .map(([author, p]) => ({
      author,
      messages: p.n,
      replyMinutes: p.replies.length ? median(p.replies) : null,
      started: p.started,
      ignored: p.turns ? p.ignored / p.turns : 0,
    }))
    .sort((a, b) => b.messages - a.messages);

  // A handful of messages is not a habit.
  const minimum = Math.min(20, Math.ceil(messages.length / 100));
  const eligible = [...people].filter(([, p]) => p.n >= minimum);
  const awards: Award[] = [];
  const give = (id: Award['id'], score: (p: ReturnType<typeof of>) => number | null, lowest = false) => {
    let best: Award | null = null;
    for (const [author, p] of eligible) {
      const value = score(p);
      if (value === null || (!lowest && value <= 0)) continue;
      if (!best || (lowest ? value < best.value : value > best.value)) best = { id, author, value };
    }
    if (best) awards.push(best);
  };
  give('nightOwl', p => (p.night / p.n) * 100);
  give('earlyBird', p => (p.early / p.n) * 100);
  give('essayist', p => (p.written ? p.chars / p.written : null));
  give('emojiAddict', p => (p.written ? p.emojis / p.written : null));
  give('quickDraw', p => (p.replies.length >= 5 ? median(p.replies) : null), true);
  give('starter', p => p.started);
  give('paparazzi', p => (p.media / p.n) * 100);
  give('monologue', p => p.run);

  return { habits, awards };
}
