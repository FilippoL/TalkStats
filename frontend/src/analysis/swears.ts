import type { Msg } from './parse.ts';
import type { BestemmiometroData } from '../types';
import { BESTEMMIE } from './bestemmie.ts';

// Real swear words only, matched as whole words. Forms are listed, never guessed from a prefix.
const ENGLISH: Record<string, string> = {
  fuck: 'fuck(?:s|ed|er|ers|ing|in|face|wit)?|motherfuck(?:er|ers|ing)?|fck(?:ing)?|fk',
  shit: 'shit(?:s|ty|ting|head|show)?|bullshit|sh1t',
  damn: 'damn(?:ed|it)?|goddamn(?:ed|it)?|dammit',
  hell: 'hell',
  ass: 'ass|arse|asses|asshole(?:s)?|arsehole(?:s)?|dumbass|jackass|badass',
  bitch: 'bitch(?:es|y|ing)?',
  bastard: 'bastard(?:s)?',
  crap: 'crap(?:py)?',
  piss: 'piss(?:ed|ing)?',
  dick: 'dick(?:s|head|heads)?',
  prick: 'prick(?:s)?',
  cunt: 'cunt(?:s)?',
  wanker: 'wank(?:er|ers|ing)?',
  bollocks: 'bollocks',
  bugger: 'bugger',
  twat: 'twat(?:s)?',
  slut: 'slut(?:s)?',
  whore: 'whore(?:s)?',
  wtf: 'wtf|stfu',
};

const BEFORE = String.raw`(?<![\p{L}\p{N}_])`;
const AFTER = String.raw`(?![\p{L}\p{N}_])`;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Stretched spellings count too: "fuuuck", "diooo". Squeezing both sides makes them equal.
const squeeze = (s: string) => s.replace(/(\p{L})\1+/gu, '$1');

function matcher(language: string): { pattern: RegExp; canonical: (hit: string) => string } {
  const groups: [string, string][] =
    language === 'it'
      ? [...BESTEMMIE]
          .sort((a, b) => b.length - a.length)
          .map(p => [p, squeeze(p).split(/\s+/).map(escape).join(String.raw`\s*`)])
      : Object.entries(ENGLISH).map(([name, forms]) => [name, forms.replace(/ss/g, 's').replace(/ll/g, 'l')]);
  const pattern = new RegExp(`${BEFORE}(?:${groups.map(([, source]) => `(?:${source})`).join('|')})${AFTER}`, 'gu');
  const exact = groups.map(([name, source]) => [name, new RegExp(`^(?:${source})$`, 'u')] as const);
  const cache = new Map<string, string>();
  return {
    pattern,
    canonical: hit => {
      let name = cache.get(hit);
      if (name === undefined) cache.set(hit, (name = exact.find(([, re]) => re.test(hit))?.[0] ?? hit));
      return name;
    },
  };
}

const iso = (time: number) => new Date(time).toISOString().slice(0, 19);
const round = (n: number) => Math.round(n * 100) / 100;

export function countSwears(messages: Msg[], language: string): BestemmiometroData {
  const { pattern, canonical } = matcher(language);
  const byPhrase: Record<string, number> = {};
  const byAuthor: Record<string, Record<string, number>> = {};
  const byAuthorTotal: Record<string, number> = {};
  const sent: Record<string, number> = {};
  const timeline: Record<string, number> = {};
  const streaks: BestemmiometroData['consecutive_streaks'] = [];
  const emphasis: BestemmiometroData['climax_instances'] = [];
  let streak = { author: '', count: 0, timestamp: '' };
  let total = 0;
  const endStreak = () => {
    if (streak.count >= 2) streaks.push(streak);
    streak = { author: '', count: 0, timestamp: '' };
  };

  for (const msg of messages) {
    if (msg.isSystem) continue;
    sent[msg.author] = (sent[msg.author] ?? 0) + 1;
    const text = msg.content.toLowerCase();
    let hits = 0;
    // Squeezed text finds the words; the original words tell how stretched they were.
    for (const match of squeeze(text).matchAll(pattern)) {
      const name = canonical(match[0]);
      byPhrase[name] = (byPhrase[name] ?? 0) + 1;
      byAuthor[msg.author] ??= {};
      byAuthor[msg.author][name] = (byAuthor[msg.author][name] ?? 0) + 1;
      hits++;
    }
    if (!hits) {
      endStreak();
      continue;
    }
    total += hits;
    byAuthorTotal[msg.author] = (byAuthorTotal[msg.author] ?? 0) + hits;
    const hour = `${iso(msg.time).slice(0, 13)}:00:00`;
    timeline[hour] = (timeline[hour] ?? 0) + hits;
    if (streak.author !== msg.author) {
      endStreak();
      streak = { author: msg.author, count: 0, timestamp: iso(msg.time) };
    }
    streak.count++;

    for (const word of text.match(/[\p{L}\p{N}]+/gu) ?? []) {
      const run = /(\p{L})\1{2,}/u.exec(word);
      if (run && new RegExp(pattern.source, 'u').test(squeeze(word))) {
        const repetitions = run[0].length;
        emphasis.push({ author: msg.author, timestamp: iso(msg.time), text: word, repetitions, intensity: Math.min(repetitions - 2, 5) });
      }
    }
  }
  endStreak();

  const climaxByAuthor: Record<string, number> = {};
  emphasis.forEach(e => (climaxByAuthor[e.author] = (climaxByAuthor[e.author] ?? 0) + 1));
  const messagesTotal = Object.values(sent).reduce((a, b) => a + b, 0);

  return {
    by_phrase: Object.fromEntries(Object.entries(byPhrase).sort((a, b) => b[1] - a[1]).slice(0, 20)),
    by_author: byAuthor,
    by_author_total: byAuthorTotal,
    total,
    per_capita: Object.fromEntries(Object.entries(byAuthorTotal).map(([a, n]) => [a, round((n / sent[a]) * 100)])),
    total_per_capita: messagesTotal ? round((total / messagesTotal) * 100) : 0,
    consecutive_streaks: streaks.sort((a, b) => b.count - a.count).slice(0, 10),
    climax_instances: emphasis.slice(0, 50),
    climax_by_author: climaxByAuthor,
    avg_climax_intensity: emphasis.length ? round(emphasis.reduce((s, e) => s + e.intensity, 0) / emphasis.length) : 0,
    timeline,
    language,
  };
}
