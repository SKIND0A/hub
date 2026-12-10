import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ExternalLink,
  Film,
  Flame,
  Layers,
  Loader2,
  Lock,
  MessageSquareText,
  PenLine,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import {
  VISIBLE_CATEGORIES,
  type MediaCategory,
  type MetadataLookupResult,
  type MetadataPartSuggestion,
  type PosterTheme,
  type PublicUser,
} from '../types/media';
import { UserSignatureIcon } from './UserBadge';

interface AddMediaModalProps {
  initialCategory: MediaCategory;
  currentUser: PublicUser;
  onClose: () => void;
  onCreated: (category: MediaCategory) => void;
}

interface EditableSagaPart extends MetadataPartSuggestion {
  uid: string;
  selected: boolean;
}

function isSafeImageUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url.trim());
}

function toEditableParts(parts: MetadataPartSuggestion[]): EditableSagaPart[] {
  return [...parts]
    .sort((a, b) => a.partOrder - b.partOrder)
    .map((p, idx) => ({
      ...p,
      uid: `part_${idx}_${p.externalId || idx}`,
      selected: true,
    }));
}

function getScoreButtonTone(val: number, active: boolean): string {
  if (active) {
    if (val >= 9) {
      return 'kh-score-high ring-2 ring-[var(--score-high-border)] scale-[1.03] shadow-sm';
    }
    if (val >= 7) {
      return 'kh-score-mid ring-2 ring-[var(--accent-border)] scale-[1.03] shadow-sm';
    }
    return 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)] ring-2 ring-[var(--accent-border)] scale-[1.03]';
  }
  if (val >= 9) {
    return 'border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] text-[var(--text-primary)] hover:border-[var(--score-high-border)] hover:bg-[var(--score-high-bg)] hover:text-[var(--score-high-text)]';
  }
  if (val >= 7) {
    return 'border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] text-[var(--text-primary)] hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-text)]';
  }
  return 'border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]';
}

function formatShortExternalUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\/(www\.)?/i, '')
    .replace(/\/+$/, '');
}

function RealPosterThumb({
  url,
  alt,
  className,
}: {
  url: string | null | undefined;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [url]);

  if (isSafeImageUrl(url) && !failed) {
    return (
      <div
        className={`shrink-0 overflow-hidden border border-[var(--border-strong)] bg-[var(--bg-subtle)] ${className}`}
      >
        <img
          src={url}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex shrink-0 items-center justify-center border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-faint)] ${className}`}
      aria-hidden="true"
    >
      <Film className="h-4 w-4 opacity-60" />
    </div>
  );
}

export function AddMediaModal({
  initialCategory,
  currentUser,
  onClose,
  onCreated,
}: AddMediaModalProps) {
  const [category, setCategory] = useState<MediaCategory>(initialCategory);
  const [entryMode, setEntryMode] = useState<'search' | 'manual'>('search');

  // Smart search state
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MetadataLookupResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [apiConfigured, setApiConfigured] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedSuggestion, setSelectedSuggestion] =
    useState<MetadataLookupResult | null>(null);

  // Manual form fields (locked and driven by selectedSuggestion when picked from search)
  const [title, setTitle] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [genres, setGenres] = useState('');
  const [externalId, setExternalId] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('noir');
  const [manualPosterFailed, setManualPosterFailed] = useState(false);

  // Personal rating & comment state
  const [initialScore, setInitialScore] = useState<number | null>(null);
  const [initialComment, setInitialComment] = useState('');

  // Saga detection & interactive part editing state
  const [detectedSagaName, setDetectedSagaName] = useState<string | null>(null);
  const [sagaNameInput, setSagaNameInput] = useState('');
  const [editableSagaParts, setEditableSagaParts] = useState<EditableSagaPart[]>([]);
  const [loadingSequels, setLoadingSequels] = useState(false);
  const [addAsSaga, setAddAsSaga] = useState(false);
  const sequelReqIdRef = useRef(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lockedFromSearch = selectedSuggestion !== null;

  useEffect(() => {
    setManualPosterFailed(false);
  }, [posterUrl]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const selectedSagaParts = useMemo(
    () => editableSagaParts.filter((p) => p.selected),
    [editableSagaParts],
  );

  const computedSagaYearSpan = useMemo(() => {
    const years = selectedSagaParts
      .map((p) => p.releaseYear)
      .filter((y): y is number => typeof y === 'number' && y >= 1880 && y <= 2100);
    if (years.length === 0) return null;
    const min = Math.min(...years);
    const max = Math.max(...years);
    return min === max ? String(min) : `${min}–${max}`;
  }, [selectedSagaParts]);

  const clearSelectedSuggestion = () => {
    sequelReqIdRef.current += 1;
    setSelectedSuggestion(null);
    setTitle('');
    setOriginalTitle('');
    setReleaseYear('');
    setGenres('');
    setExternalId('');
    setExternalUrl('');
    setPosterUrl('');
    setPosterTheme('noir');
    setDetectedSagaName(null);
    setSagaNameInput('');
    setEditableSagaParts([]);
    setAddAsSaga(false);
    setLoadingSequels(false);
    setError(null);
  };

  const switchToManualMode = () => {
    clearSelectedSuggestion();
    setEntryMode('manual');
  };

  const switchToSearchMode = () => {
    setEntryMode('search');
    setError(null);
  };

  const handleManualSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setHasSearched(false);
      return;
    }
    if (selectedSuggestion) {
      clearSelectedSuggestion();
    }
    setEntryMode('search');
    setSearching(true);
    setHasSearched(true);
    setError(null);
    try {
      const res = await api.lookupMetadata(trimmed, category);
      setResults(res.results);
      setApiConfigured(res.apiConfigured);
      // If user pasted a direct Kinopoisk URL or numeric ID and got 1 exact match, auto-fill immediately
      if (res.results.length === 1 && /kinopoisk\.ru|^\d{3,9}$/i.test(trimmed)) {
        void applySuggestion(res.results[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка поиска');
    } finally {
      setSearching(false);
    }
  };

  const applySuggestion = async (item: MetadataLookupResult) => {
    setEntryMode('search');
    setSelectedSuggestion(item);
    setCategory((prev) =>
      prev === 'ANIME' || prev === 'CARTOON' || prev === 'GAME' || prev === 'BOOK'
        ? prev
        : item.category,
    );
    setTitle(item.title);
    setOriginalTitle(item.originalTitle ?? '');
    setReleaseYear(item.releaseYear ? String(item.releaseYear) : '');
    setGenres(item.genres.join(', '));
    setExternalId(item.externalId);
    setExternalUrl(item.externalUrl);
    setPosterUrl(item.posterUrl ?? '');
    setPosterTheme(item.posterTheme ?? 'noir');
    setError(null);

    if (item.sagaName && item.sagaParts.length > 1) {
      setDetectedSagaName(item.sagaName);
      setSagaNameInput(item.sagaName);
      setEditableSagaParts(toEditableParts(item.sagaParts));
      setAddAsSaga(false);
      setLoadingSequels(false);
      return;
    }

    setDetectedSagaName(null);
    setSagaNameInput('');
    setEditableSagaParts([]);
    setAddAsSaga(false);

    // Lazy-load sequels/prequels ONLY when the user clicks a result
    if (!/^\d{1,12}$/.test(item.externalId)) {
      setLoadingSequels(false);
      return;
    }

    const reqId = ++sequelReqIdRef.current;
    setLoadingSequels(true);
    try {
      const isSeries = item.externalUrl.includes('/series/') || item.category === 'SERIES';
      const sequels = await api.lookupSequels({
        externalId: item.externalId,
        title: item.title,
        originalTitle: item.originalTitle,
        releaseYear: item.releaseYear,
        posterUrl: item.posterUrl,
        genres: item.genres,
        isSeries,
      });
      if (sequelReqIdRef.current !== reqId) return;
      if (sequels.sagaName && sequels.sagaParts.length > 1) {
        setDetectedSagaName(sequels.sagaName);
        setSagaNameInput(sequels.sagaName);
        setEditableSagaParts(toEditableParts(sequels.sagaParts));
      }
    } catch {
      // Non-fatal: single item can still be added normally
    } finally {
      if (sequelReqIdRef.current === reqId) {
        setLoadingSequels(false);
      }
    }
  };

  const togglePartSelected = (uid: string) => {
    setEditableSagaParts((prev) =>
      prev.map((p) => (p.uid === uid ? { ...p, selected: !p.selected } : p)),
    );
  };

  const updatePartField = (
    uid: string,
    patch: Partial<Pick<EditableSagaPart, 'title' | 'releaseYear'>>,
  ) => {
    setEditableSagaParts((prev) =>
      prev.map((p) => (p.uid === uid ? { ...p, ...patch } : p)),
    );
  };

  const movePart = (index: number, delta: -1 | 1) => {
    setEditableSagaParts((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return copy;
    });
  };

  const handleAddManualPart = () => {
    const nextIdx = editableSagaParts.length + 1;
    const baseGenres = selectedSuggestion
      ? selectedSuggestion.genres
      : genres
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean);
    setEditableSagaParts((prev) => [
      ...prev,
      {
        uid: `manual_${Date.now()}_${nextIdx}`,
        externalId: '',
        title: `${sagaNameInput.trim() || title.trim() || 'Часть'} ${nextIdx}`,
        originalTitle: null,
        releaseYear: null,
        posterUrl: (selectedSuggestion?.posterUrl ?? posterUrl.trim()) || null,
        externalUrl: '',
        genres: baseGenres,
        partOrder: nextIdx,
        selected: true,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const finalTitle = selectedSuggestion ? selectedSuggestion.title.trim() : title.trim();
    const finalOriginalTitle = selectedSuggestion
      ? selectedSuggestion.originalTitle?.trim() || null
      : originalTitle.trim() || null;
    const finalGenres = selectedSuggestion
      ? selectedSuggestion.genres.join(', ')
      : genres;
    const finalExternalId = selectedSuggestion
      ? selectedSuggestion.externalId.trim() || null
      : externalId.trim() || null;
    const finalExternalUrl = selectedSuggestion
      ? selectedSuggestion.externalUrl.trim() || null
      : externalUrl.trim() || null;
    const finalPosterUrl = selectedSuggestion
      ? selectedSuggestion.posterUrl?.trim() || null
      : posterUrl.trim() || null;

    if (!finalTitle) {
      setError(
        entryMode === 'search'
          ? 'Выберите тайтл из поиска или переключитесь на ввод вручную'
          : 'Введите название тайтла',
      );
      return;
    }

    if (addAsSaga) {
      const validSelected = editableSagaParts.filter(
        (p) => p.selected && p.title.trim().length > 0,
      );
      if (validSelected.length < 2) {
        setError(
          'Выберите минимум 2 части для саги или снимите галочку «Добавить как сагу»',
        );
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      const parsedYear = selectedSuggestion
        ? selectedSuggestion.releaseYear
        : releaseYear.trim()
          ? parseInt(releaseYear.trim(), 10)
          : null;

      const validSelectedParts = editableSagaParts
        .filter((p) => p.selected && p.title.trim().length > 0)
        .map(
          (p, idx): MetadataPartSuggestion => ({
            externalId: p.externalId,
            title: p.title.trim(),
            originalTitle: p.originalTitle,
            releaseYear: p.releaseYear,
            posterUrl: p.posterUrl,
            externalUrl: p.externalUrl,
            genres: p.genres,
            partOrder: idx + 1,
          }),
        );

      const sagaPartYears = validSelectedParts
        .map((p) => p.releaseYear)
        .filter((y): y is number => typeof y === 'number' && y >= 1880 && y <= 2100);
      const effectiveYear =
        addAsSaga && sagaPartYears.length > 0
          ? Math.min(...sagaPartYears)
          : parsedYear && Number.isFinite(parsedYear)
            ? parsedYear
            : null;

      await api.createMedia({
        category,
        title: finalTitle,
        originalTitle: finalOriginalTitle,
        releaseYear: effectiveYear,
        genres: finalGenres,
        externalId: finalExternalId,
        externalUrl: finalExternalUrl,
        posterUrl: finalPosterUrl,
        posterTheme: selectedSuggestion?.posterTheme ?? posterTheme,
        initialScore,
        initialComment: initialComment.trim() || null,
        addAsSaga: addAsSaga && validSelectedParts.length > 1,
        sagaName: addAsSaga
          ? sagaNameInput.trim() || detectedSagaName || finalTitle
          : null,
        sagaParts: addAsSaga ? validSelectedParts : undefined,
      });
      onCreated(category);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить тайтл');
    } finally {
      setSubmitting(false);
    }
  };

  const backdropPoster = selectedSuggestion?.posterUrl ?? (isSafeImageUrl(posterUrl) && !manualPosterFailed ? posterUrl : null);
  const canSubmit =
    !submitting &&
    Boolean(selectedSuggestion ? selectedSuggestion.title.trim() : title.trim()) &&
    (!addAsSaga || selectedSagaParts.length >= 2);

  let runningSelectedOrder = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--bg-overlay)] p-0 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Добавить контент в Кинохаб"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        style={{ boxShadow: 'var(--popover-shadow)' }}
        className="flex max-h-[94dvh] w-full max-w-[700px] flex-col overflow-hidden rounded-t-2xl border border-[var(--border-strong)] bg-[var(--bg-popover)] backdrop-blur-xl sm:max-h-[90vh] sm:rounded-2xl"
      >
        {/* Cinematic Header with subtle blurred poster backdrop */}
        <div className="relative shrink-0 overflow-hidden border-b border-[var(--border-divider)] px-5 pb-4 pt-4 sm:px-6">
          {isSafeImageUrl(backdropPoster) && (
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden"
              aria-hidden="true"
            >
              <img
                src={backdropPoster}
                alt=""
                referrerPolicy="no-referrer"
                className="h-full w-full scale-110 object-cover opacity-20 blur-2xl"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(0,0,0,0.06) 0%, var(--bg-popover) 92%)',
                }}
              />
            </div>
          )}

          <div className="relative flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)] sm:text-xl">
                Добавить в Кинохаб
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Найдите тайтл через Кинопоиск или заполните карточку вручную
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно"
              className="kh-btn-secondary flex h-8 w-8 shrink-0 items-center justify-center rounded-xl"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Category Strip */}
          <div className="relative mt-3.5 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
            {VISIBLE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`shrink-0 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    active ? 'kh-btn-accent shadow-sm' : 'kh-btn-secondary'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Form Body */}
        <form
          id="add-media-form"
          onSubmit={handleSubmit}
          className="flex-1 space-y-4 overflow-y-auto px-5 py-4 sm:px-6 sm:py-5"
        >
          {/* Mode Switcher: Search vs Manual */}
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
              <button
                type="button"
                onClick={switchToSearchMode}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  entryMode === 'search'
                    ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <Search className="h-3.5 w-3.5" />
                Поиск по Кинопоиску
              </button>
              <button
                type="button"
                onClick={switchToManualMode}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  entryMode === 'manual'
                    ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-sm'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                }`}
              >
                <PenLine className="h-3.5 w-3.5" />
                Ввести вручную
              </button>
            </div>

            {lockedFromSearch && (
              <button
                type="button"
                onClick={clearSelectedSuggestion}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Выбрать другой
              </button>
            )}
          </div>

          {/* SEARCH MODE */}
          {entryMode === 'search' && (
            <>
              {/* Search Bar */}
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 sm:p-4">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]" />
                    <input
                      id="smart-lookup"
                      type="text"
                      value={query}
                      onChange={(e) => {
                        const next = e.target.value;
                        setQuery(next);
                        if (!next.trim()) {
                          setResults([]);
                          setHasSearched(false);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          void handleManualSearch();
                        }
                      }}
                      placeholder="Название или ссылка kinopoisk.ru/film/435/"
                      className="kh-input w-full py-2.5 pl-9 pr-8 text-sm"
                    />
                    {query && (
                      <button
                        type="button"
                        onClick={() => {
                          setQuery('');
                          setResults([]);
                          setHasSearched(false);
                        }}
                        aria-label="Очистить поиск"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[var(--text-faint)] transition hover:text-[var(--text-primary)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleManualSearch()}
                    disabled={searching || !query.trim()}
                    className="kh-btn-primary flex shrink-0 items-center gap-1.5 px-4 py-2.5 text-xs font-bold shadow-sm disabled:opacity-50"
                  >
                    {searching ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    Найти
                  </button>
                </div>

                {!lockedFromSearch && !hasSearched && (
                  <p className="mt-2 text-[11px] text-[var(--text-muted)]">
                    {apiConfigured
                      ? 'Нажмите «Найти» или Enter — подтянем название, год, жанры, постер и части саги.'
                      : 'Введите название или вставьте ссылку kinopoisk.ru/film/<ID> — метаданные заполнятся автоматически.'}
                  </p>
                )}

                {hasSearched && !searching && results.length === 0 && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
                    <span>Ничего не найдено — уточните запрос или заполните вручную.</span>
                    <button
                      type="button"
                      onClick={switchToManualMode}
                      className="kh-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold"
                    >
                      <PenLine className="h-3 w-3" />
                      Ввести вручную
                    </button>
                  </div>
                )}

                {/* Suggestions List (shown when not yet picked, or if user searches again) */}
                {results.length > 0 && !lockedFromSearch && (
                  <div className="mt-3 max-h-[240px] space-y-1.5 overflow-y-auto pr-1">
                    {results.map((item) => (
                      <button
                        key={`${item.externalId}-${item.category}`}
                        type="button"
                        onClick={() => void applySuggestion(item)}
                        className="group flex w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] p-2 text-left transition hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]"
                      >
                        <RealPosterThumb
                          url={item.posterUrl}
                          alt={`Постер ${item.title}`}
                          className="h-[52px] w-9 rounded-lg"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-1.5">
                            <span className="truncate text-sm font-bold text-[var(--text-primary)]">
                              {item.title}
                            </span>
                            {item.releaseYear && (
                              <span className="shrink-0 font-mono-num text-xs text-[var(--text-muted)]">
                                {item.releaseYear}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                            {[
                              item.originalTitle,
                              item.genres.slice(0, 3).join(' · '),
                              item.sagaParts.length > 1
                                ? `Сага (${item.sagaParts.length} ч.)`
                                : null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-0.5">
                          {item.kpRating !== null && (
                            <span className="kh-score-high rounded-lg px-2 py-0.5 font-mono-num text-[11px] font-bold">
                              КП {item.kpRating.toFixed(1)}
                            </span>
                          )}
                          <span className="font-mono-num text-[10px] text-[var(--text-faint)]">
                            {item.matchProbability}%
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* LOCKED SELECTED MOVIE CARD (non-editable metadata) */}
              {selectedSuggestion && (
                <div className="relative overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4">
                  {isSafeImageUrl(selectedSuggestion.posterUrl) && (
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      aria-hidden="true"
                    >
                      <img
                        src={selectedSuggestion.posterUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-full w-full scale-110 object-cover opacity-15 blur-2xl"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(120deg, var(--bg-subtle) 15%, var(--bg-popover) 95%)',
                        }}
                      />
                    </div>
                  )}

                  <div className="relative flex gap-4">
                    <RealPosterThumb
                      url={selectedSuggestion.posterUrl}
                      alt={`Постер ${selectedSuggestion.title}`}
                      className="h-[132px] w-[88px] rounded-xl shadow-md"
                    />

                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="text-base font-extrabold leading-snug text-[var(--text-primary)]">
                              {selectedSuggestion.title}
                            </h3>
                            {selectedSuggestion.originalTitle && (
                              <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                                {selectedSuggestion.originalTitle}
                              </p>
                            )}
                          </div>
                          {selectedSuggestion.kpRating !== null && (
                            <span className="kh-score-high shrink-0 rounded-lg px-2 py-0.5 font-mono-num text-xs font-bold">
                              КП {selectedSuggestion.kpRating.toFixed(1)}
                            </span>
                          )}
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)]">
                          {selectedSuggestion.releaseYear && (
                            <span className="font-mono-num font-bold text-[var(--text-primary)]">
                              {selectedSuggestion.releaseYear}
                            </span>
                          )}
                          {selectedSuggestion.releaseYear &&
                            selectedSuggestion.genres.length > 0 && (
                              <span className="text-[var(--text-faint)]" aria-hidden="true">
                                ·
                              </span>
                            )}
                          {selectedSuggestion.genres.length > 0 && (
                            <span>{selectedSuggestion.genres.join(' · ')}</span>
                          )}
                        </div>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-divider)] pt-2.5">
                        {selectedSuggestion.externalUrl ? (
                          <a
                            href={selectedSuggestion.externalUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-w-0 items-center gap-1.5 font-mono-num text-[11px] font-medium text-[var(--accent-text)] transition hover:underline"
                          >
                            <ExternalLink className="h-3 w-3 shrink-0" />
                            <span className="truncate">
                              {formatShortExternalUrl(selectedSuggestion.externalUrl)}
                            </span>
                          </a>
                        ) : (
                          <span className="text-[11px] text-[var(--text-faint)]">
                            Без ссылки на Кинопоиск
                          </span>
                        )}

                        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-[var(--text-faint)]">
                          <Lock className="h-3 w-3" />
                          Данные из поиска закреплены
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* MANUAL MODE FORM (no poster theme selector, no default vector poster) */}
          {entryMode === 'manual' && (
            <div className="space-y-3.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
              <div className="flex items-start gap-3.5">
                {isSafeImageUrl(posterUrl) && !manualPosterFailed && (
                  <div className="h-[114px] w-[76px] shrink-0 overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-solid)] shadow-sm">
                    <img
                      src={posterUrl}
                      alt={title || 'Превью постера'}
                      referrerPolicy="no-referrer"
                      onError={() => setManualPosterFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                      Название
                    </label>
                    <input
                      type="text"
                      required
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Например: Бегущий по лезвию 2049"
                      className="kh-input w-full px-3.5 py-2 text-sm"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                        Оригинальное название
                      </label>
                      <input
                        type="text"
                        value={originalTitle}
                        onChange={(e) => setOriginalTitle(e.target.value)}
                        placeholder="Blade Runner 2049"
                        className="kh-input w-full px-3.5 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                        Год выхода
                      </label>
                      <input
                        type="number"
                        min={1880}
                        max={2100}
                        value={releaseYear}
                        onChange={(e) => setReleaseYear(e.target.value)}
                        placeholder="2017"
                        className="kh-input w-full px-3.5 py-2 font-mono-num text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                    Жанры (через запятую)
                  </label>
                  <input
                    type="text"
                    value={genres}
                    onChange={(e) => setGenres(e.target.value)}
                    placeholder="фантастика, триллер, драма"
                    className="kh-input w-full px-3.5 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                    Ссылка или ID Кинопоиска
                  </label>
                  <input
                    type="text"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="kinopoisk.ru/film/589290"
                    className="kh-input w-full px-3.5 py-2 font-mono-num text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-muted)]">
                  URL постера (необязательно)
                </label>
                <input
                  type="url"
                  value={posterUrl}
                  onChange={(e) => setPosterUrl(e.target.value)}
                  placeholder="https://..."
                  className="kh-input w-full px-3.5 py-2 text-sm"
                />
              </div>
            </div>
          )}

          {/* Detected Saga Group Option + Interactive Part Selection */}
          {loadingSequels && (
            <div className="flex items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-text)]" />
              Проверяем части саги и сиквелы…
            </div>
          )}

          {!loadingSequels && detectedSagaName && editableSagaParts.length > 1 && (
            <div className="rounded-2xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={addAsSaga}
                  onChange={(e) => setAddAsSaga(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[var(--accent)]"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-bold text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                      Найдено {editableSagaParts.length} частей саги — добавить как группу
                    </span>
                    {computedSagaYearSpan && (
                      <span className="rounded-md bg-[var(--bg-surface-solid)] px-1.5 py-0.5 font-mono-num text-[11px] font-semibold text-[var(--text-muted)]">
                        {computedSagaYearSpan}
                      </span>
                    )}
                  </div>
                  {!addAsSaga && (
                    <p className="mt-1 leading-relaxed text-[var(--text-secondary)]">
                      {editableSagaParts
                        .map(
                          (p, i) =>
                            `${i + 1}. ${p.title}${p.releaseYear ? ` (${p.releaseYear})` : ''}`,
                        )
                        .join(' · ')}
                    </p>
                  )}
                </div>
              </label>

              {addAsSaga && (
                <div className="mt-3.5 space-y-3 border-t border-[var(--border-divider)] pt-3.5">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div className="min-w-[200px] flex-1">
                      <label className="mb-1 block text-[11px] font-medium text-[var(--text-muted)]">
                        Название саги
                      </label>
                      <input
                        type="text"
                        value={sagaNameInput}
                        onChange={(e) => setSagaNameInput(e.target.value)}
                        placeholder="Название группы саги"
                        className="kh-input w-full px-3 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                        Выбрано {selectedSagaParts.length}/{editableSagaParts.length}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setEditableSagaParts((prev) =>
                            prev.map((p) => ({ ...p, selected: true })),
                          )
                        }
                        className="kh-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-medium"
                      >
                        Все
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setEditableSagaParts((prev) =>
                            prev.map((p) => ({ ...p, selected: false })),
                          )
                        }
                        className="kh-btn-secondary rounded-lg px-2.5 py-1 text-[11px] font-medium"
                      >
                        Снять
                      </button>
                    </div>
                  </div>

                  {/* Interactive Parts Checklist */}
                  <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
                    {editableSagaParts.map((part, idx) => {
                      const orderNum = part.selected ? ++runningSelectedOrder : null;
                      return (
                        <div
                          key={part.uid}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 transition ${
                            part.selected
                              ? 'border-[var(--border-strong)] bg-[var(--bg-surface-solid)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] opacity-55'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={part.selected}
                            onChange={() => togglePartSelected(part.uid)}
                            aria-label={`Выбрать часть ${part.title}`}
                            className="h-4 w-4 shrink-0 cursor-pointer rounded accent-[var(--accent)]"
                          />

                          <span className="w-5 shrink-0 text-center font-mono-num text-[11px] font-semibold text-[var(--text-faint)]">
                            {orderNum ? `${orderNum}.` : '—'}
                          </span>

                          <RealPosterThumb
                            url={part.posterUrl}
                            alt={`Постер ${part.title}`}
                            className="h-10 w-7 rounded-md"
                          />

                          <input
                            type="text"
                            value={part.title}
                            onChange={(e) =>
                              updatePartField(part.uid, { title: e.target.value })
                            }
                            placeholder="Название части"
                            className="kh-input min-w-0 flex-1 px-2.5 py-1 text-xs font-medium"
                          />

                          <input
                            type="number"
                            min={1880}
                            max={2100}
                            value={part.releaseYear ?? ''}
                            onChange={(e) => {
                              const raw = e.target.value.trim();
                              const num = raw ? parseInt(raw, 10) : null;
                              updatePartField(part.uid, {
                                releaseYear: num && Number.isFinite(num) ? num : null,
                              });
                            }}
                            placeholder="Год"
                            aria-label={`Год выхода части ${part.title}`}
                            className="kh-input w-[68px] shrink-0 px-2 py-1 font-mono-num text-xs"
                          />

                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => movePart(idx, -1)}
                              title="Поднять выше"
                              aria-label="Поднять часть выше"
                              className="kh-btn-secondary flex h-6 w-6 items-center justify-center rounded-md disabled:opacity-30"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === editableSagaParts.length - 1}
                              onClick={() => movePart(idx, 1)}
                              title="Опустить ниже"
                              aria-label="Опустить часть ниже"
                              className="kh-btn-secondary flex h-6 w-6 items-center justify-center rounded-md disabled:opacity-30"
                            >
                              <ArrowDown className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={handleAddManualPart}
                      className="kh-btn-secondary inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    >
                      <Plus className="h-3 w-3" />
                      Добавить часть вручную
                    </button>
                    {selectedSagaParts.length < 2 && (
                      <span className="text-[11px] font-medium text-[var(--danger-text)]">
                        Нужно минимум 2 выбранные части
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Redesigned Personal Rating & Comment Panel (mirrors ScorePopover aesthetic) */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-xs">
                <UserSignatureIcon
                  iconType={currentUser.iconType}
                  accentColor={currentUser.accentColor}
                  avatarUrl={currentUser.avatarUrl}
                  displayName={currentUser.displayName}
                  size={18}
                />
                <span
                  style={
                    currentUser.nameColor
                      ? { color: currentUser.nameColor }
                      : undefined
                  }
                  className="truncate font-bold text-[var(--text-primary)]"
                >
                  {currentUser.displayName}
                </span>
                <span className="text-[var(--text-faint)]" aria-hidden="true">
                  ·
                </span>
                <span className="shrink-0 font-mono-num font-bold text-[var(--text-secondary)]">
                  {initialScore !== null
                    ? initialScore === 11
                      ? '11/11 · Шедевр'
                      : `${initialScore}/11`
                    : 'без оценки'}
                </span>
              </div>

              {(initialScore !== null || initialComment.trim().length > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setInitialScore(null);
                    setInitialComment('');
                  }}
                  className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                >
                  <RotateCcw className="h-3 w-3" />
                  Сброс
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {/* Sculpted 5x2 Score Grid (1-10) */}
              <div className="grid grid-cols-5 gap-2">
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
                  const active = initialScore === val;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setInitialScore(active ? null : val)}
                      className={`flex h-10 items-center justify-center rounded-xl font-mono-num text-sm font-bold transition active:scale-95 ${getScoreButtonTone(
                        val,
                        active,
                      )}`}
                    >
                      {val}
                    </button>
                  );
                })}
              </div>

              {/* Full-width 11 Masterpiece Button */}
              <button
                type="button"
                onClick={() => setInitialScore(initialScore === 11 ? null : 11)}
                className={`flex h-10 w-full items-center justify-center gap-2 rounded-xl font-mono-num text-xs font-extrabold transition active:scale-[0.98] ${
                  initialScore === 11
                    ? 'masterpiece-glow ring-2 ring-amber-400/80'
                    : 'masterpiece-glow hover:brightness-110'
                }`}
              >
                <Flame className="h-4 w-4" />
                <span>11 — Шедевр</span>
              </button>

              {/* Styled Comment Textarea */}
              <div className="border-t border-[var(--border-divider)] pt-3">
                <label
                  htmlFor="add-media-comment"
                  className="mb-1.5 flex items-center justify-between text-xs font-medium text-[var(--text-muted)]"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <MessageSquareText className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                    Комментарий к оценке
                  </span>
                  <span className="font-mono-num text-[11px] text-[var(--text-faint)]">
                    {initialComment.length}/500
                  </span>
                </label>
                <textarea
                  id="add-media-comment"
                  rows={2}
                  maxLength={500}
                  value={initialComment}
                  onChange={(e) => setInitialComment(e.target.value)}
                  placeholder="Впечатления, заметка к фильму (необязательно)..."
                  className="kh-input w-full resize-none px-3 py-2 text-xs leading-relaxed"
                />
              </div>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-text)]"
            >
              {error}
            </div>
          )}
        </form>

        {/* Sticky Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2.5 border-t border-[var(--border-divider)] bg-[var(--bg-popover)] px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="kh-btn-secondary rounded-xl px-4 py-2 text-xs font-semibold"
          >
            Отмена
          </button>
          <button
            type="submit"
            form="add-media-form"
            disabled={!canSubmit}
            className="kh-btn-primary flex items-center gap-1.5 rounded-xl px-5 py-2 text-xs font-bold shadow-sm active:scale-[0.98] disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {submitting
              ? 'Сохраняем…'
              : addAsSaga
                ? `Добавить сагу (${selectedSagaParts.length} ч.)`
                : 'Добавить в Кинохаб'}
          </button>
        </div>
      </div>
    </div>
  );
}
