import { ReactNode } from 'react';
import type { ReportData } from '../analysis/report';
import { describeAward, duration } from './awards';
import { getTranslations, t, Language } from '../i18n/translations';
import { colorFor } from './colors';
import { RankList } from './RankList';
import { ActivityHeatmap } from './charts/ActivityHeatmap';
import { Timeline } from './charts/Timeline';
import { MessageLengthHistogram } from './charts/MessageLengthHistogram';
import { Bestemmiometro } from './charts/Bestemmiometro';

interface ReportProps {
  data: ReportData;
  lang: Language;
  timeGroup: string;
  /** Every author, in a fixed order, so colours stay put. */
  people: string[];
  children?: ReactNode;
}

function Panel({ id, title, wide, children }: { id?: string; title: string; wide?: boolean; children: ReactNode }) {
  return (
    <section id={id} className={wide ? 'panel panel-wide' : 'panel'}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export function Report({ data, lang, timeGroup, people, children }: ReportProps) {
  const { stats, word_freq: wordFreq, insights, emoji_stats: emojiStats, habits = [], awards = [] } = data;
  const tr = getTranslations(lang);
  const color = colorFor(people);
  const locale = lang === 'it' ? 'it-IT' : 'en-GB';
  const date = (iso: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const { start, end } = stats.date_range;
  const authors = stats.author_stats;
  const media = stats.media_stats;
  const heatmap = stats.grouped_data?.heatmap;
  const swears = stats.grouped_data?.bestemmiometro;

  return (
    <div className="report">
      <header className="recap">
        <h1>{t(tr.recap, { messages: stats.total_messages.toLocaleString(locale), people: stats.total_authors })}</h1>
        {start && end && <p>{t(tr.span, { from: date(start), to: date(end) })}</p>}
        <div className="share-bar">
          {authors.map(a => (
            <span key={a.author} title={`${a.author}: ${a.message_count}`} style={{ flexGrow: a.message_count, background: color(a.author) }} />
          ))}
        </div>
        <ul className="legend">
          {authors.map(a => (
            <li key={a.author}>
              <i style={{ background: color(a.author) }} />
              {a.author} <b>{Math.round((a.message_count / stats.total_messages) * 100)}%</b>
            </li>
          ))}
        </ul>
      </header>

      <div className="panels">
        {insights && insights.insights.length > 0 && (
          <Panel title={tr.insights} wide>
            <dl className="insights">
              {insights.insights.map(i => (
                <div key={i.title}><dt>{i.title}</dt><dd>{i.description}</dd></div>
              ))}
            </dl>
          </Panel>
        )}

        {heatmap && (
          <Panel id="chart-activity-heatmap" title={tr.whenYouTalk} wide>
            <ActivityHeatmap grid={heatmap} lang={lang} />
          </Panel>
        )}

        {stats.time_series.length > 0 && (
          <Panel id="chart-message-timeline" title={tr.overTime} wide>
            <Timeline data={stats.time_series} timeGroup={timeGroup} name={tr.messages} />
          </Panel>
        )}

        {awards.length > 0 && (
          <Panel id="chart-awards" title={lang === 'it' ? 'Premi' : 'Awards'} wide>
            <ul className="awards">
              {awards.map(a => {
                const award = describeAward(a, lang);
                return (
                  <li key={a.id}>
                    <span className="award-icon" aria-hidden="true">{award.icon}</span>
                    <span className="award-title">{award.title}</span>
                    <b><i style={{ background: color(a.author) }} />{a.author}</b>
                    <span className="hint">{award.detail}</span>
                  </li>
                );
              })}
            </ul>
          </Panel>
        )}

        {habits.length > 1 && (
          <Panel id="chart-replies" title={lang === 'it' ? 'Abitudini di risposta' : 'Reply habits'} wide>
            <p className="hint lede">
              {lang === 'it'
                ? 'Una conversazione inizia dopo 8 ore di silenzio. "Ignorato" vuol dire che nessuno ha risposto entro 8 ore.'
                : 'A conversation starts after 8 quiet hours. "Left hanging" means nobody answered within 8 hours.'}
            </p>
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th />
                    <th>{lang === 'it' ? 'Risponde in' : 'Replies in'}</th>
                    <th>{lang === 'it' ? 'Conversazioni aperte' : 'Started'}</th>
                    <th>{lang === 'it' ? 'Ignorato' : 'Left hanging'}</th>
                  </tr>
                </thead>
                <tbody>
                  {habits.map(h => (
                    <tr key={h.author}>
                      <th><i className="dot" style={{ background: color(h.author) }} />{h.author}</th>
                      <td>{duration(h.replyMinutes)}</td>
                      <td>{h.started}</td>
                      <td>{Math.round(h.ignored * 100)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Panel>
        )}

        <Panel id="chart-author-activity" title={tr.whoTalks}>
          <RankList items={authors.map(a => ({ label: a.author, value: a.message_count, color: color(a.author) }))} />
        </Panel>

        <Panel id="chart-message-length" title={tr.avgMessageLength}>
          <RankList
            items={[...authors]
              .sort((a, b) => b.avg_message_length - a.avg_message_length)
              .map(a => ({ label: a.author, value: Math.round(a.avg_message_length), color: color(a.author) }))}
          />
        </Panel>

        {stats.grouped_data?.message_lengths && stats.grouped_data.message_lengths.length > 0 && (
          <Panel title={tr.messageLengthDistribution} wide>
            <MessageLengthHistogram messageLengths={stats.grouped_data.message_lengths} lang={lang} />
          </Panel>
        )}

        {wordFreq && wordFreq.words.length > 0 && (
          <Panel id="chart-word-frequency" title={tr.words}>
            <RankList limit={10} moreLabel={tr.showMore} items={wordFreq.words.slice(0, 30).map(w => ({ label: w.word, value: w.count }))} />
          </Panel>
        )}

        {emojiStats && emojiStats.total_emojis > 0 && (
          <Panel id="chart-emoji-stats" title={tr.emojiSection}>
            <RankList limit={10} moreLabel={tr.showMore} items={emojiStats.top_emojis.map(e => ({ label: e.emoji, value: e.count }))} />
            <h3>{tr.favoriteEmojisByAuthor}</h3>
            <ul className="favourites">
              {Object.entries(emojiStats.by_author).map(([author, s]) => (
                <li key={author}>
                  <span><i style={{ background: color(author) }} />{author}</span>
                  <span className="emojis">{s.top_emojis.slice(0, 5).map(e => e.emoji).join(' ')}</span>
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {media && media.total_media > 0 && (
          <Panel id="chart-media-stats" title={tr.mediaSection} wide>
            <p className="lede">{t(tr.mediaShare, { count: media.total_media.toLocaleString(locale), pct: media.media_percentage.toFixed(1) })}</p>
            <RankList
              items={Object.entries(media.media_by_author)
                .sort((a, b) => b[1] - a[1])
                .map(([author, count]) => ({ label: author, value: count, color: color(author) }))}
            />
            <h3>{tr.mediaOverTime}</h3>
            <Timeline data={media.media_over_time} timeGroup={timeGroup} name={tr.mediaMessages} />
          </Panel>
        )}

        {children}

        {swears && swears.total > 0 && (
          <section id="chart-bestemmiometro" className="panel panel-wide danger">
            <Bestemmiometro data={swears} color={color} />
          </section>
        )}
      </div>
    </div>
  );
}
