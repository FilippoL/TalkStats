import { useEffect, useRef } from 'react';
import type { ReportData } from '../analysis/report';
import { Language, getTranslations } from '../i18n/translations';
import { describeAward } from './awards';

const W = 1080;
const H = 1920;
const COLORS = ['#3ddcb4', '#f47230', '#f2a600', '#ee7fac', '#6aa8ff'];

function draw(ctx: CanvasRenderingContext2D, report: ReportData, lang: Language) {
  const it = lang === 'it';
  const { stats, emoji_stats: emojis, word_freq: words, awards } = report;
  const n = (v: number) => v.toLocaleString(it ? 'it-IT' : 'en-GB');
  const text = (value: string, y: number, size: number, color = '#fff', weight = 700, x = 80) => {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px system-ui, sans-serif`;
    // maxWidth squeezes long names instead of letting them run off the image.
    ctx.fillText(value, x, y, W - x - 80);
  };
  const soft = '#9cc9c0';

  ctx.fillStyle = '#07211e';
  ctx.fillRect(0, 0, W, H);
  text('Chat Wrapped', 140, 44, soft, 600);
  text(n(stats.total_messages), 330, 200);
  text(it ? 'messaggi' : 'messages', 400, 56, soft, 600);

  text(it ? 'Chi parla di più' : 'Who talks the most', 520, 40, soft, 600);
  stats.author_stats.slice(0, 5).forEach((a, i) => {
    const y = 590 + i * 92;
    text(a.author, y, 40, '#fff', 600);
    ctx.fillStyle = COLORS[i];
    ctx.fillRect(80, y + 16, (a.message_count / stats.author_stats[0].message_count) * 780, 18);
    text(`${Math.round((a.message_count / stats.total_messages) * 100)}%`, y + 34, 40, '#fff', 700, 890);
  });

  text(it ? 'Le vostre emoji' : 'Your emojis', 1110, 40, soft, 600);
  text(emojis.top_emojis.slice(0, 5).map(e => e.emoji).join('  ') || '·', 1205, 82);
  if (words.words[0]) text(`${it ? 'Parola preferita' : 'Favourite word'}: ${words.words[0].word}`, 1290, 40, soft, 600);

  awards.slice(0, 4).forEach((a, i) => {
    const award = describeAward(a, lang);
    const y = 1390 + i * 110;
    text(award.icon, y + 24, 60);
    text(`${award.title}: ${award.author}`, y, 40, '#fff', 700, 190);
    text(award.detail, y + 44, 32, soft, 500, 190);
  });

  const swears = stats.grouped_data.bestemmiometro;
  if (swears?.total) {
    text(`☢️ ${getTranslations(lang).bestemmiometroTitle}: ${n(swears.total)}`, 1845, 44, '#ff6b5e');
  }
  text(location.host, 1890, 28, '#5f8a82', 500);
}

export function Wrapped({ report, lang, onClose }: { report: ReportData; lang: Language; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const it = lang === 'it';

  useEffect(() => {
    draw(canvas.current!.getContext('2d')!, report, lang);
  }, [report, lang]);

  const save = () =>
    canvas.current!.toBlob(async blob => {
      const file = new File([blob!], 'chat-wrapped.png', { type: 'image/png' });
      // Phones get the share sheet; everything else gets a file.
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch(() => {});
        return;
      }
      const link = document.createElement('a');
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      URL.revokeObjectURL(link.href);
    });

  return (
    <div className="overlay">
      <div className="modal modal-wrapped" role="dialog" aria-modal="true" aria-label="Chat Wrapped">
        <canvas ref={canvas} width={W} height={H} />
        <div className="modal-foot">
          <button className="btn btn-quiet" onClick={onClose}>{getTranslations(lang).close}</button>
          <button className="btn" onClick={save}>{it ? 'Salva immagine' : 'Save image'}</button>
        </div>
      </div>
    </div>
  );
}
