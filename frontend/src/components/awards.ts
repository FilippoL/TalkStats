import type { Award } from '../analysis/people';
import { Language } from '../i18n/translations';

type Text = [icon: string, title: string, detail: (value: string) => string];

const TEXT: Record<Language, Record<Award['id'], Text>> = {
  en: {
    nightOwl: ['🦉', 'Night owl', v => `${v}% of messages between midnight and 5am`],
    earlyBird: ['🐓', 'Early bird', v => `${v}% of messages between 5 and 9am`],
    essayist: ['📜', 'Essay writer', v => `${v} characters per message`],
    emojiAddict: ['🤹', 'Emoji addict', v => `${v} emojis per message`],
    quickDraw: ['⚡', 'Fastest replies', v => `usually answers in ${v}`],
    starter: ['📣', 'Conversation starter', v => `opened ${v} conversations`],
    paparazzi: ['📸', 'Paparazzi', v => `${v}% of messages are media`],
    monologue: ['🎤', 'Monologue champion', v => `${v} messages in a row`],
  },
  it: {
    nightOwl: ['🦉', 'Gufo notturno', v => `${v}% dei messaggi tra mezzanotte e le 5`],
    earlyBird: ['🐓', 'Mattiniero', v => `${v}% dei messaggi tra le 5 e le 9`],
    essayist: ['📜', 'Romanziere', v => `${v} caratteri a messaggio`],
    emojiAddict: ['🤹', 'Emoji dipendente', v => `${v} emoji a messaggio`],
    quickDraw: ['⚡', 'Risposta lampo', v => `di solito risponde in ${v}`],
    starter: ['📣', 'Rompighiaccio', v => `ha aperto ${v} conversazioni`],
    paparazzi: ['📸', 'Paparazzo', v => `${v}% dei messaggi sono media`],
    monologue: ['🎤', 'Re del monologo', v => `${v} messaggi di fila`],
  },
};

export function describeAward(award: Award, lang: Language) {
  const [icon, title, detail] = TEXT[lang][award.id];
  const value =
    award.id === 'quickDraw' ? duration(award.value) : award.value.toFixed(award.id === 'emojiAddict' ? 2 : 0);
  return { icon, title, author: award.author, detail: detail(value) };
}

export function duration(minutes: number | null): string {
  if (minutes === null) return '·';
  if (minutes < 1) return `${Math.round(minutes * 60)} s`;
  return minutes < 60 ? `${Math.round(minutes)} min` : `${(minutes / 60).toFixed(1)} h`;
}
