import { useState, useRef } from 'react';
import { getTranslations, Language } from '../i18n/translations';
import { parseChat, detectLanguage, Msg } from '../analysis/parse';
import { readChatFile } from '../analysis/zip';

export interface LoadedChat {
  messages: Msg[];
  lang: Language;
}

export function FileUpload({ onLoad }: { onLoad: (chat: LoadedChat) => void }) {
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Upload page always in English
  const tr = getTranslations('en');

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await handleFile(e.dataTransfer.files[0]);
    }
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      await handleFile(e.target.files[0]);
    }
  };

  const handleFile = async (file: File) => {
    setLoading(true);
    setError(null);
    try {
      const text = await readChatFile(file);
      const messages = parseChat(text);
      if (!messages.some(m => !m.isSystem)) throw new Error('No messages found in the file.');
      onLoad({ messages, lang: detectLanguage(text) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read the file');
      setLoading(false);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  const steps = [
    { name: tr.android, items: [tr.androidStep1, tr.androidStep2, tr.androidStep3, tr.androidStep4, tr.androidStep5] },
    { name: tr.iphone, items: [tr.iosStep1, tr.iosStep2, tr.iosStep3, tr.iosStep4, tr.iosStep5] },
  ];

  return (
    <div className="landing">
      <div className="intro">
        <h1>Who really carries your group chat?</h1>
        <p>Drop a WhatsApp export and see who talks most, when you all come alive and which emojis you can't stop using.</p>
      </div>

      <div
        className="drop"
        data-active={dragActive}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input ref={fileInputRef} type="file" accept=".txt,.zip" onChange={handleChange} hidden />
        {loading ? (
          <p role="status">{tr.processingFile}</p>
        ) : (
          <>
            <button className="btn btn-big" onClick={onButtonClick}>Choose chat file</button>
            <p>or drop it here (.txt or .zip)</p>
          </>
        )}
        {error && <p className="error" role="alert">{tr.error}: {error}</p>}
      </div>
      <p className="hint">Your chat never leaves this device: the report is built in your browser. Only if you create a share link are the report numbers (not your messages) stored, for 1 hour.</p>

      <section className="howto">
        <h2>{tr.howToExport}</h2>
        <div className="split">
          {steps.map(s => (
            <div key={s.name}>
              <h3>{s.name}</h3>
              <ol>
                {s.items.map(step => <li key={step} dangerouslySetInnerHTML={{ __html: step }} />)}
              </ol>
            </div>
          ))}
        </div>
        <p className="hint" dangerouslySetInnerHTML={{ __html: tr.exportNote }} />
      </section>

      <p className="hint">
        {tr.suggestFeatureText}{' '}
        <a href="https://github.com/FilippoL/TalkStats/issues/new" target="_blank" rel="noopener noreferrer">{tr.suggestFeatureButton}</a>
      </p>
    </div>
  );
}
