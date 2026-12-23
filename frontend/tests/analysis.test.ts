import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { parseChat } from '../src/analysis/parse.ts';
import { chatFromZip } from '../src/analysis/zip.ts';
import { countSwears } from '../src/analysis/swears.ts';
import { computeStats, emojisIn, insights, wordFrequency } from '../src/analysis/stats.ts';
import { peopleStats } from '../src/analysis/people.ts';
import { selectMessages, type Filters } from '../src/analysis/report.ts';

const at = (iso: string, author: string, content = 'hi') => ({ time: Date.parse(iso + 'Z'), author, content, isSystem: false, isMedia: false });
const iso = (t: number) => new Date(t).toISOString().slice(0, 16);
const all: Filters = { authors: [], start: '', end: '', timeGroup: 'day', merged: {}, excluded: [] };

test('keeps the first lines and reads US dates with AM/PM', () => {
  const m = parseChat('3/4/26, 9:15\u202fPM - A: one\n3/25/26, 12:00 AM - B: two\nmore');
  assert.deepEqual(m.map(x => iso(x.time)), ['2026-03-04T21:15', '2026-03-25T00:00']);
  assert.equal(m[1].content, 'two\nmore');
});

test('media only when the whole message is the marker', () => {
  const m = parseChat('[13/01/26, 10:00:00] A: \u200eimage omitted\n[13/01/26, 10:01:00] A: social media omitted stuff');
  assert.deepEqual(m.map(x => x.isMedia), [true, false]);
});

test('impossible dates stay part of the message', () => {
  const m = parseChat('13/1/26, 10:00 - A: hi\n31/2/26, 10:00 - B: no');
  assert.equal(m.length, 1);
});

test('reads a deflated zip', async () => {
  const name = Buffer.from('_chat.txt');
  const data = Buffer.from('hello chat');
  const packed = deflateRawSync(data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(packed.length, 20);
  central.writeUInt32LE(data.length, 24);
  central.writeUInt16LE(name.length, 28);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(1, 10);
  end.writeUInt32LE(30 + name.length + packed.length, 16);
  const zip = Buffer.concat([local, name, packed, central, name, end]);
  assert.equal(await chatFromZip(new Uint8Array(zip).buffer), 'hello chat');
});

test('swears are whole words, stretched spellings included', () => {
  const clean = countSwears([at('2026-01-01T10:00', 'A', 'holiday hello assistant analysis class shell god arab')], 'en');
  assert.equal(clean.total, 0);
  const rude = countSwears([at('2026-01-01T10:00', 'A', 'fuuuck this shit, what the hell, asshole')], 'en');
  assert.deepEqual(rude.by_phrase, { fuck: 1, shit: 1, hell: 1, ass: 1 });
  assert.equal(rude.climax_instances[0].repetitions, 3);
});

test('italian phrases are counted once', () => {
  const r = countSwears([at('2026-01-01T10:00', 'A', 'porco diooooo')], 'it');
  assert.equal(r.total, 1);
});

test('emojis: flags, joined sequences and keycaps count once each', () => {
  assert.equal(emojisIn('ok 🇮🇹 👨‍👩‍👧 1️⃣ 👍🏽 12 #').length, 4);
});

test('end date includes that day, merges and exclusions apply everywhere', () => {
  const messages = [at('2026-01-01T10:00', 'A'), at('2026-01-02T23:00', 'B'), at('2026-01-02T23:30', 'C')];
  const out = selectMessages(messages, { ...all, end: '2026-01-02', merged: { B: 'A' }, excluded: ['C'] });
  assert.deepEqual(out.map(m => m.author), ['A', 'A']);
});

test('heatmap is Monday first', () => {
  const s = computeStats([at('2026-03-02T09:05', 'A'), at('2026-03-08T23:00', 'A')], 'week', 'en');
  assert.equal(s.grouped_data.heatmap![0][9], 1);
  assert.equal(s.grouped_data.heatmap![6][23], 1);
  assert.equal(s.time_series.length, 1);
});

test('activity trend compares halves of the time span', () => {
  const messages = [at('2026-01-01T10:00', 'A'), at('2026-03-01T10:00', 'A'), at('2026-03-01T11:00', 'A'), at('2026-03-01T12:00', 'A')];
  const s = computeStats(messages, 'day', 'en');
  assert.match(insights(messages, s, 'en').insights.map(i => i.description).join(), /increasing/);
});

test('reply time, conversation starters and unanswered turns', () => {
  const { habits } = peopleStats([
    at('2026-01-01T10:00', 'A'), at('2026-01-01T10:04', 'B'), at('2026-01-01T10:06', 'A'),
    at('2026-01-03T09:00', 'B'),
  ]);
  const a = habits.find(h => h.author === 'A')!;
  const b = habits.find(h => h.author === 'B')!;
  assert.equal(b.replyMinutes, 4);
  assert.equal(a.replyMinutes, 2);
  assert.deepEqual([a.started, b.started], [1, 1]);
  assert.equal(a.ignored, 0.5);
});

test('voice notes are media; captions keep their words', () => {
  const m = parseChat('[13/01/26, 10:00:00] A: <voice message omitted>\n[13/01/26, 10:00:07] A: look at this \u200e<image omitted>');
  assert.deepEqual(m.map(x => [x.isMedia, x.content]), [[true, ''], [true, 'look at this']]);
  assert.equal(m[1].time - m[0].time, 7000);
  assert.deepEqual(wordFrequency(m, 5).words.map(w => w.word), ['look']);
});
