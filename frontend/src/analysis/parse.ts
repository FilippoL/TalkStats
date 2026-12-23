export interface Msg {
  /** Wall-clock time of the export, stored as if it were UTC so DST never shifts it. */
  time: number;
  author: string;
  content: string;
  isSystem: boolean;
  isMedia: boolean;
}

const DATE = String.raw`(\d{1,2}/\d{1,2}/\d{2,4})`;
// 24-hour, or 12-hour with AM/PM (iOS puts a narrow no-break space before it)
const TIME = String.raw`(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[AaPp]\.?\s?[Mm]\.?)?)`;
const MESSAGE = [
  new RegExp(String.raw`^${DATE},\s+${TIME}\s+-\s+(.+?):\s+(.+)$`),
  new RegExp(String.raw`^\[${DATE},\s+${TIME}\]\s+(.+?):\s+(.+)$`),
];
const SYSTEM = [
  new RegExp(String.raw`^${DATE},\s+${TIME}\s+-\s+(.+)$`),
  new RegExp(String.raw`^\[${DATE},\s+${TIME}\]\s+(.+)$`),
];
// Whole message only: these words also appear in normal sentences.
const MEDIA = new RegExp(
  '^(?:<?(?:(?:media|image|video|audio|sticker|gif|document|contact card) omitted' +
    '|media omessi|media non incluso|immagine omessa|video omesso|audio omesso' +
    '|sticker omesso|gif omessa|documento omesso|scheda contatto omessa' +
    '|file multimediale omesso)>?' +
    '|.* (?:document omitted|documento omesso))$'
);
// iOS puts this form next to a caption, so it can be anywhere in the message.
const MARKER = /<(?:voice message|video message|media|image|video|audio|sticker|gif|document|contact card) omitted>/gi;
// iOS writes this notice as if the group itself had sent it.
const ENCRYPTION = ['messages and calls are end-to-end encrypted', 'i messaggi e le chiamate sono crittografat'];
const SYSTEM_WORDS = [
  'created group', 'added', 'removed', 'left', 'changed', 'Messages and calls are end-to-end encrypted',
  'ha creato questo gruppo', 'ti ha aggiunto', 'ha abbandonato', 'ha rimosso', 'ha modificato',
  'crittografati end-to-end', 'crittografate end-to-end',
];

const clean = (line: string) => line.replace(/[\u200e\u200f\u202a\u202c]/g, '').trim();
const isEncryptionNotice = (text: string) => ENCRYPTION.some(n => text.toLowerCase().startsWith(n));

/** One date order per export: the first unambiguous date decides it. */
function isMonthFirst(lines: string[]): boolean {
  for (const line of lines) {
    const header = /^\[?(\d{1,2})\/(\d{1,2})\/\d{2,4},/.exec(clean(line));
    if (header) {
      if (+header[1] > 12) return false;
      if (+header[2] > 12) return true;
    }
  }
  return false; // nothing to go on: day first (European)
}

function parseTime(date: string, time: string, monthFirst: boolean): number | null {
  const [first, second, shortYear] = date.split('/').map(Number);
  const [month, day] = monthFirst ? [first, second] : [second, first];
  const year = shortYear < 100 ? shortYear + (shortYear <= 50 ? 2000 : 1900) : shortYear;
  let [hour, minute, seconds = 0] = time.match(/\d+/g)!.map(Number);
  const half = /[AaPp](?=\.?\s?[Mm])/.exec(time);
  if (half) hour = (hour % 12) + (/p/i.test(half[0]) ? 12 : 0);

  const stamp = Date.UTC(year, month - 1, day, hour, minute, seconds);
  const d = new Date(stamp);
  const valid = d.getUTCMonth() === month - 1 && d.getUTCDate() === day && hour < 24 && minute < 60;
  return valid ? stamp : null;
}

export function parseChat(text: string): Msg[] {
  const messages: Msg[] = [];
  let current: Msg | null = null;
  const flush = () => {
    if (current) messages.push(current);
    current = null;
  };
  const lines = text.split('\n');
  const monthFirst = isMonthFirst(lines);

  for (const raw of lines) {
    const line = clean(raw.trim());
    if (!line) continue;

    let message = MESSAGE[0].exec(line) ?? MESSAGE[1].exec(line);
    let system = SYSTEM[0].exec(line) ?? SYSTEM[1].exec(line);
    const header = message ?? system;
    const time = header ? parseTime(header[1], header[2], monthFirst) : null;
    if (time === null) message = system = null; // no header, or an impossible date: plain text

    let systemText = system?.[3] ?? '';
    if (message && isEncryptionNotice(message[4])) {
      systemText = message[4];
      system = message;
      message = null;
    }

    if (message) {
      flush();
      const caption = message[4].replace(MARKER, '').trim();
      const whole = MEDIA.test(message[4].trim().toLowerCase()) || caption === '';
      const isMedia = whole || caption !== message[4].trim();
      current = { time: time!, author: message[3].trim(), content: whole ? '' : caption, isSystem: false, isMedia };
    } else if (system) {
      flush();
      if (isEncryptionNotice(systemText) || SYSTEM_WORDS.some(w => systemText.includes(w))) {
        messages.push({ time: time!, author: 'System', content: systemText, isSystem: true, isMedia: false });
      }
    } else if (current) {
      current.content = current.content ? `${current.content}\n${line}` : line;
    }
  }
  flush();
  return messages;
}

const ITALIAN = ['ciao', 'che', 'sono', 'come', 'anche', 'questo', 'quella', 'perché', 'quando', 'dove', 'cosa', 'fatto', 'bene', 'grazie', 'prego', 'buongiorno', 'buonasera', 'allora', 'quindi', 'però'];
const ENGLISH = ['the', 'and', 'that', 'have', 'for', 'not', 'with', 'you', 'this', 'but', 'from', 'they', 'what', 'been', 'would', 'there', 'their', 'will', 'when', 'who', 'make', 'like'];

export function detectLanguage(text: string): 'it' | 'en' {
  const sample = text.slice(0, 5000).toLowerCase();
  const hits = (words: string[]) => words.filter(w => sample.includes(` ${w} `) || sample.startsWith(`${w} `)).length;
  return hits(ITALIAN) > hits(ENGLISH) ? 'it' : 'en';
}
