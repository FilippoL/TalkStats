import { useState, useEffect } from 'react';
import { FileUpload, LoadedChat } from './components/FileUpload';
import { Dashboard } from './components/Dashboard';
import { SharedDashboard } from './components/SharedDashboard';
import { getTranslations } from './i18n/translations';
import { toggleTheme, Theme } from './theme';

function getShareIdFromPath(): string | null {
  return window.location.pathname.match(/^\/share\/([a-f0-9-]+)$/i)?.[1] ?? null;
}

function App() {
  // The chat lives in this tab's memory only; reloading forgets it.
  const [chat, setChat] = useState<LoadedChat | null>(null);
  const [shareId, setShareId] = useState(getShareIdFromPath);
  const [theme, setTheme] = useState(() => document.documentElement.dataset.theme as Theme);
  const lang = chat?.lang ?? 'en';
  const tr = getTranslations(lang);

  useEffect(() => {
    const onPop = () => setShareId(getShareIdFromPath());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const reset = () => {
    setChat(null);
    if (shareId) {
      window.history.pushState({}, '', '/');
      setShareId(null);
    }
  };

  return (
    <div className="app">
      <header className="topbar">
        <div className="topbar-inner">
          <a href="/" onClick={e => { e.preventDefault(); reset(); }}>
            <img src="/logo.png" alt="TalkStats" />
          </a>
          <div className="actions">
            <button
              className="btn btn-quiet"
              onClick={() => setTheme(toggleTheme())}
              aria-pressed={theme === 'dark'}
            >
              {theme === 'dark' ? '☀️' : '🌙'} <span className="sr-only">Dark theme</span>
            </button>
            {(shareId || chat) && (
              <button className="btn btn-quiet" onClick={reset}>
                {shareId ? (lang === 'it' ? 'Analizza la tua chat' : 'Analyze your chat') : tr.uploadNewFile}
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="page">
        {shareId ? (
          <SharedDashboard shareId={shareId} />
        ) : chat ? (
          <Dashboard chat={chat} />
        ) : (
          <FileUpload onLoad={setChat} />
        )}
      </main>

      <footer className="footer">
        <span>{tr.madeBy} <strong>Filippo M. Libardi</strong></span>
        <a href="https://github.com/FilippoL/TalkStats" target="_blank" rel="noopener noreferrer">{tr.contribute}</a>
        <a href="https://buymeacoffee.com/filippol" target="_blank" rel="noopener noreferrer">Buy me a coffee</a>
      </footer>
    </div>
  );
}

export default App;
