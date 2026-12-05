import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Flame,
  Layers,
  Loader2,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { api } from '../api/client';
import {
  POSTER_THEME_OPTIONS,
  VISIBLE_CATEGORIES,
  type MediaCategory,
  type MetadataLookupResult,
  type MetadataPartSuggestion,
  type PosterTheme,
  type PublicUser,
} from '../types/media';
import { PosterArtwork } from './PosterArtwork';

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

function toEditableParts(parts: MetadataPartSuggestion[]): EditableSagaPart[] {
  return [...parts]
    .sort((a, b) => a.partOrder - b.partOrder)
    .map((p, idx) => ({
      ...p,
      uid: `part_${idx}_${p.externalId || idx}`,
      selected: true,
    }));
}

export function AddMediaModal({
  initialCategory,
  currentUser,
  onClose,
  onCreated,
}: AddMediaModalProps) {
  const [category, setCategory] = useState<MediaCategory>(initialCategory);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MetadataLookupResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [apiConfigured, setApiConfigured] = useState(false);

  // Editable form state
  const [title, setTitle] = useState('');
  const [originalTitle, setOriginalTitle] = useState('');
  const [releaseYear, setReleaseYear] = useState('');
  const [genres, setGenres] = useState('');
  const [externalId, setExternalId] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [posterUrl, setPosterUrl] = useState('');
  const [posterTheme, setPosterTheme] = useState<PosterTheme>('space');
  const [initialScore, setInitialScore] = useState<number | null>(null);
  const [initialComment, setInitialComment] = useState('');

  // Saga detection & interactive part editing state
  const [detectedSagaName, setDetectedSagaName] = useState<string | null>(null);
  const [sagaNameInput, setSagaNameInput] = useState('');
  const [editableSagaParts, setEditableSagaParts] = useState<EditableSagaPart[]>([]);
  const [loadingSequels, setLoadingSequels] = useState(false);
  const [addAsSaga, setAddAsSaga] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const sequelReqIdRef = useRef(0);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleManualSearch = async () => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setHasSearched(false);
      return;
    }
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
    setPosterTheme(item.posterTheme);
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
    setEditableSagaParts((prev) => [
      ...prev,
      {
        uid: `manual_${Date.now()}_${nextIdx}`,
        externalId: '',
        title: `${sagaNameInput.trim() || title.trim() || 'Часть'} ${nextIdx}`,
        originalTitle: null,
        releaseYear: null,
        posterUrl: posterUrl.trim() || null,
        externalUrl: '',
        genres: genres
          .split(',')
          .map((g) => g.trim())
          .filter(Boolean),
        partOrder: nextIdx,
        selected: true,
      },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Введите название тайтла');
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
      const parsedYear = releaseYear.trim() ? parseInt(releaseYear.trim(), 10) : null;
      const validSelectedParts = editableSagaParts
        .filter((p) => p.selected && p.title.trim().length > 0)
        .map((p, idx): MetadataPartSuggestion => ({
          externalId: p.externalId,
          title: p.title.trim(),
          originalTitle: p.originalTitle,
          releaseYear: p.releaseYear,
          posterUrl: p.posterUrl,
          externalUrl: p.externalUrl,
          genres: p.genres,
          partOrder: idx + 1,
        }));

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
        title: title.trim(),
        originalTitle: originalTitle.trim() || null,
        releaseYear: effectiveYear,
        genres,
        externalId: externalId.trim() || null,
        externalUrl: externalUrl.trim() || null,
        posterUrl: posterUrl.trim() || null,
        posterTheme,
        initialScore,
        initialComment: initialComment.trim() || null,
        addAsSaga: addAsSaga && validSelectedParts.length > 1,
        sagaName: addAsSaga ? sagaNameInput.trim() || detectedSagaName || title.trim() : null,
        sagaParts: addAsSaga ? validSelectedParts : undefined,
      });
      onCreated(category);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить тайтл');
    } finally {
      setSubmitting(false);
    }
  };

  let runningSelectedOrder = 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Добавить контент в Кинохаб"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-surface flex max-h-[92vh] w-full max-w-[780px] flex-col overflow-hidden bg-[var(--bg-surface-solid)] shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <h2 className="text-xl font-extrabold tracking-tight text-[var(--text-primary)]">
            Добавить контент в Кинохаб
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="kh-btn-secondary flex h-8 w-8 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 overflow-y-auto px-6 py-5">
          {/* Category Switcher */}
          <div className="flex flex-wrap gap-2">
            {VISIBLE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                    active ? 'kh-btn-accent' : 'kh-btn-secondary'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Smart Search & Kinopoisk URL Parser Block */}
          <div className="kh-panel p-4">
            <label
              htmlFor="smart-lookup"
              className="mb-2 block font-mono-num text-[11px] font-semibold tracking-wider text-[var(--text-muted)]"
            >
              Умный поиск по названию или ссылке Кинопоиска
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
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
                  placeholder="Введите «Дюна», «Начало», «Ведьмак» или kinopoisk.ru/film/435/"
                  className="kh-input w-full border-[var(--accent-border)] px-3.5 py-2.5 text-sm"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleManualSearch()}
                disabled={searching || !query.trim()}
                className="kh-btn-accent flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                {searching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                Найти
              </button>
            </div>

            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              {apiConfigured
                ? 'Нажмите «Найти» или Enter — ищем через API Кинопоиска с кэшем в базе, при лимите автоматически подключается Wikidata.'
                : 'Нажмите «Найти» или Enter — поиск по базе Кинопоиска/Wikidata с кэшем или вставьте ссылку kinopoisk.ru/film/<ID>.'}
            </p>

            {hasSearched && !searching && results.length === 0 && (
              <p className="mt-2.5 text-xs text-[var(--text-muted)]">
                Ничего не найдено — попробуйте уточнить название, вставить ссылку Кинопоиска или заполните поля ниже.
              </p>
            )}

            {/* Suggestions List */}
            {results.length > 0 && (
              <div className="mt-3 max-h-[210px] space-y-2 overflow-y-auto pr-1">
                {results.map((item) => (
                  <button
                    key={`${item.externalId}-${item.category}`}
                    type="button"
                    onClick={() => void applySuggestion(item)}
                    className="flex w-full items-center gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-2.5 text-left transition hover:border-[var(--accent-border)] hover:bg-[var(--accent-soft)]"
                  >
                    <PosterArtwork
                      title={item.title}
                      posterUrl={item.posterUrl}
                      theme={item.posterTheme}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-[var(--text-primary)]">
                          {item.title}
                          {item.releaseYear ? ` (${item.releaseYear})` : ''}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-[var(--text-muted)]">
                        {[
                          item.originalTitle,
                          item.genres.join(', '),
                          item.sagaParts.length > 1
                            ? `Сага (${item.sagaParts.length} ч.)`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {item.kpRating !== null && (
                        <span className="kh-score-high rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold">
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

          {/* Detected Saga Group Option + Interactive Part Selection */}
          {loadingSequels && (
            <div className="kh-panel flex items-center gap-2 px-3.5 py-2.5 text-xs text-[var(--text-muted)]">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent-text)]" />
              Проверяем части саги и сиквелы…
            </div>
          )}

          {!loadingSequels && detectedSagaName && editableSagaParts.length > 1 && (
            <div className="rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-3.5">
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={addAsSaga}
                  onChange={(e) => setAddAsSaga(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded"
                />
                <div className="min-w-0 flex-1 text-xs">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 font-semibold text-[var(--text-primary)]">
                    <span className="inline-flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                      Найдено {editableSagaParts.length} частей саги — добавить как группу
                    </span>
                    {computedSagaYearSpan && (
                      <span className="rounded-md bg-[var(--bg-surface-solid)] px-1.5 py-0.5 font-mono-num text-[11px] text-[var(--text-muted)]">
                        {computedSagaYearSpan}
                      </span>
                    )}
                  </div>
                  {!addAsSaga && (
                    <p className="mt-1 text-[var(--text-secondary)]">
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
                <div className="mt-3 space-y-3 border-t border-[var(--border-divider)] pt-3">
                  {/* Saga Name + Quick Select All / None */}
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div className="min-w-[200px] flex-1">
                      <label className="mb-1 block font-mono-num text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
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
                        className="kh-btn-secondary px-2 py-1 text-[11px] font-medium"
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
                        className="kh-btn-secondary px-2 py-1 text-[11px] font-medium"
                      >
                        Снять
                      </button>
                    </div>
                  </div>

                  {/* Interactive Parts Checklist */}
                  <div className="max-h-[240px] space-y-1.5 overflow-y-auto pr-1">
                    {editableSagaParts.map((part, idx) => {
                      const orderNum = part.selected ? ++runningSelectedOrder : null;
                      return (
                        <div
                          key={part.uid}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 transition ${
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
                            className="h-4 w-4 shrink-0 cursor-pointer rounded"
                          />

                          <span className="w-5 shrink-0 text-center font-mono-num text-[11px] font-semibold text-[var(--text-faint)]">
                            {orderNum ? `${orderNum}.` : '—'}
                          </span>

                          <PosterArtwork
                            title={part.title}
                            posterUrl={part.posterUrl}
                            theme={posterTheme}
                            size="xs"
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
                            className="kh-input w-[70px] shrink-0 px-2 py-1 font-mono-num text-xs"
                          />

                          <div className="flex shrink-0 items-center gap-0.5">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => movePart(idx, -1)}
                              title="Поднять выше"
                              aria-label="Поднять часть выше"
                              className="kh-btn-secondary flex h-6 w-6 items-center justify-center disabled:opacity-30"
                            >
                              <ArrowUp className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === editableSagaParts.length - 1}
                              onClick={() => movePart(idx, 1)}
                              title="Опустить ниже"
                              aria-label="Опустить часть ниже"
                              className="kh-btn-secondary flex h-6 w-6 items-center justify-center disabled:opacity-30"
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
                      className="kh-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold"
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

          {/* Editable Form + Live Poster Preview */}
          <div className="grid gap-5 sm:grid-cols-[126px_1fr]">
            <div className="flex flex-col items-center gap-2">
              <PosterArtwork
                title={title || 'Кинохаб'}
                posterUrl={posterUrl || null}
                theme={posterTheme}
                size="lg"
              />
              <span className="text-[11px] text-[var(--text-faint)]">Превью постера</span>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block font-mono-num text-[11px] text-[var(--text-muted)]">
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
                  <label className="mb-1 block font-mono-num text-[11px] text-[var(--text-muted)]">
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
                  <label className="mb-1 block font-mono-num text-[11px] text-[var(--text-muted)]">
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono-num text-[11px] text-[var(--text-muted)]">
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
                  <label className="mb-1 block font-mono-num text-[11px] text-[var(--text-muted)]">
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

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono-num text-[11px] text-[var(--text-muted)]">
                    Оформление постера
                  </label>
                  <select
                    value={posterTheme}
                    onChange={(e) => setPosterTheme(e.target.value as PosterTheme)}
                    className="kh-input w-full px-3 py-2 text-sm"
                  >
                    {POSTER_THEME_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono-num text-[11px] text-[var(--text-muted)]">
                    URL постера (опционально)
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
            </div>
          </div>

          {/* Optional Immediate Personal Rating */}
          <div className="kh-panel p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-secondary)]">
                Своя оценка сразу ({currentUser.displayName}) — необязательно
              </span>
              {initialScore !== null && (
                <button
                  type="button"
                  onClick={() => setInitialScore(null)}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  Сбросить
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setInitialScore(initialScore === n ? null : n)}
                  className={`h-8 w-9 rounded-lg font-mono-num text-xs font-semibold transition ${
                    initialScore === n
                      ? 'border border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  {n}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setInitialScore(initialScore === 11 ? null : 11)}
                className={`flex h-8 items-center gap-1 rounded-lg px-3 font-mono-num text-xs font-bold transition ${
                  initialScore === 11
                    ? 'masterpiece-glow ring-1 ring-amber-400'
                    : 'masterpiece-glow opacity-85 hover:opacity-100'
                }`}
              >
                <Flame className="h-3.5 w-3.5" />
                11
              </button>
            </div>

            <div className="mt-3">
              <input
                type="text"
                maxLength={500}
                value={initialComment}
                onChange={(e) => setInitialComment(e.target.value)}
                placeholder="Комментарий к своей оценке (необязательно)"
                className="kh-input w-full px-3 py-1.5 text-xs"
              />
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

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 border-t border-[var(--border-subtle)] pt-4">
            <button
              type="button"
              onClick={onClose}
              className="kh-btn-secondary px-4 py-2 text-xs font-semibold"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={submitting || (addAsSaga && selectedSagaParts.length < 2)}
              className="kh-btn-primary flex items-center gap-1.5 px-5 py-2 text-xs font-bold disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {submitting
                ? 'Сохраняем…'
                : addAsSaga
                  ? `Добавить сагу (${selectedSagaParts.length} ч.)`
                  : 'Добавить в Кинохаб'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
