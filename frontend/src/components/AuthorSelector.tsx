import { useState, useEffect } from 'react';
import { getTranslations, Language } from '../i18n/translations';

interface AuthorSelectorProps {
  selectedAuthors: string[];
  onSelectionChange: (authors: string[]) => void;
  onMergeAuthors: (authorsToMerge: string[], mergedName: string) => void;
  onDeleteAuthor: (authorToDelete: string) => void;
  onReset?: () => void;
  hasModifications?: boolean;
  availableAuthors: string[];
  lang: Language;
}

export function AuthorSelector({ selectedAuthors, onSelectionChange, onMergeAuthors, onDeleteAuthor, onReset, hasModifications, availableAuthors, lang }: AuthorSelectorProps) {
  const [authors, setAuthors] = useState<string[]>(availableAuthors);
  const [mergeMode, setMergeMode] = useState(false);
  const [authorsToMerge, setAuthorsToMerge] = useState<string[]>([]);
  const [mergeName, setMergeName] = useState('');
  const tr = getTranslations(lang);

  useEffect(() => {
    setAuthors(availableAuthors);
  }, [availableAuthors]);

  const handleMergeToggle = (author: string) => {
    if (authorsToMerge.includes(author)) {
      setAuthorsToMerge(authorsToMerge.filter(a => a !== author));
    } else {
      setAuthorsToMerge([...authorsToMerge, author]);
    }
  };

  const handleMerge = () => {
    if (authorsToMerge.length < 2 || !mergeName.trim()) return;

    // Call parent callback to handle merging
    onMergeAuthors(authorsToMerge, mergeName.trim());

    // Reset merge state
    setMergeMode(false);
    setAuthorsToMerge([]);
    setMergeName('');
  };

  const cancelMerge = () => {
    setMergeMode(false);
    setAuthorsToMerge([]);
    setMergeName('');
  };

  const toggle = (author: string) =>
    onSelectionChange(
      selectedAuthors.includes(author) ? selectedAuthors.filter(a => a !== author) : [...selectedAuthors, author]
    );

  return (
    <div className="authors">
      <div className="chips">
        <span className="chips-label">{tr.authors}</span>
        {authors.map(author =>
          mergeMode ? (
            <label key={author} className="chip" data-on={authorsToMerge.includes(author)}>
              <input type="checkbox" checked={authorsToMerge.includes(author)} onChange={() => handleMergeToggle(author)} />
              {author}
            </label>
          ) : (
            <span key={author} className="chip" data-on={selectedAuthors.includes(author)}>
              <button aria-pressed={selectedAuthors.includes(author)} onClick={() => toggle(author)}>{author}</button>
              <button
                className="chip-x"
                onClick={() => onDeleteAuthor(author)}
                aria-label={`${lang === 'it' ? 'Escludi' : 'Exclude'} ${author}`}
                title={lang === 'it' ? 'Escludi dall\'analisi' : 'Exclude from the analysis'}
              >
                ×
              </button>
            </span>
          )
        )}
        <button className="btn btn-link" onClick={() => (mergeMode ? cancelMerge() : setMergeMode(true))}>
          {mergeMode ? tr.cancel : lang === 'it' ? 'Unisci' : 'Merge'}
        </button>
        {hasModifications && onReset && (
          <button className="btn btn-link" onClick={onReset}>{lang === 'it' ? 'Ripristina' : 'Reset'}</button>
        )}
      </div>

      {mergeMode && (
        <div className="merge">
          {authorsToMerge.length < 2 ? (
            <p className="hint">{lang === 'it' ? 'Seleziona almeno due persone da unire.' : 'Pick at least two people to merge.'}</p>
          ) : (
            <>
              <input
                type="text"
                aria-label={lang === 'it' ? 'Nome unito' : 'Merged name'}
                placeholder={lang === 'it' ? 'Nome dell\'autore unito' : 'Merged author name'}
                value={mergeName}
                onChange={e => setMergeName(e.target.value)}
              />
              <button className="btn" onClick={handleMerge} disabled={!mergeName.trim()}>
                {lang === 'it' ? 'Unisci' : 'Merge'}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
