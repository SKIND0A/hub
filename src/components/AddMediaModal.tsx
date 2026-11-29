import { useEffect, useState } from 'react';
import {
  Flame,
  Layers,
  Loader2,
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

  // Saga detection state
  const [detectedSagaName, setDetectedSagaName] = useState<string | null>(null);
  const [detectedSagaParts, setDetectedSagaParts] = useState<MetadataPartSuggestion[]>([]);
  const [addAsSaga, setAddAsSaga] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearching(true);
      try {
        const res = await api.lookupMetadata(trimmed, category);
        if (!cancelled) {
          setResults(res.results);
          setApiConfigured(res.apiConfigured);
        }
      } catch {
        if (!cancelled) setResults([]);
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 280);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, category]);

  const handleManualSearch = async () => {
    setSearching(true);
    setError(null);
    try {
      const res = await api.lookupMetadata(query, category);
      setResults(res.results);
      setApiConfigured(res.apiConfigured);
      // If user pasted a direct Kinopoisk URL and got 1 exact match, auto-fill immediately!
      if (res.results.length === 1 && /kinopoisk\.ru|^\d{3,9}$/i.test(query.trim())) {
        applySuggestion(res.results[0]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка поиска');
    } finally {
      setSearching(false);
    }
  };

  const applySuggestion = (item: MetadataLookupResult) => {
    setCategory((prev) =>
      prev === 'ANIME' || prev === 'GAME' || prev === 'BOOK' ? prev : item.category,
    );
    setTitle(item.title);
    setOriginalTitle(item.originalTitle ?? '');
    setReleaseYear(item.releaseYear ? String(item.releaseYear) : '');
    setGenres(item.genres.join(', '));
    setExternalId(item.externalId);
    setExternalUrl(item.externalUrl);
    setPosterUrl(item.posterUrl ?? '');
    setPosterTheme(item.posterTheme);

    if (item.sagaName && item.sagaParts.length > 1) {
      setDetectedSagaName(item.sagaName);
      setDetectedSagaParts(item.sagaParts);
      setAddAsSaga(false);
    } else {
      setDetectedSagaName(null);
      setDetectedSagaParts([]);
      setAddAsSaga(false);
    }
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Введите название тайтла');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const parsedYear = releaseYear.trim() ? parseInt(releaseYear.trim(), 10) : null;
      await api.createMedia({
        category,
        title: title.trim(),
        originalTitle: originalTitle.trim() || null,
        releaseYear: parsedYear && Number.isFinite(parsedYear) ? parsedYear : null,
        genres,
        externalId: externalId.trim() || null,
        externalUrl: externalUrl.trim() || null,
        posterUrl: posterUrl.trim() || null,
        posterTheme,
        initialScore,
        addAsSaga: addAsSaga && detectedSagaParts.length > 1,
        sagaName: detectedSagaName,
        sagaParts: addAsSaga ? detectedSagaParts : undefined,
      });
      onCreated(category);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось добавить тайтл');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Добавить контент в Кинохаб"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-surface flex max-h-[92vh] w-full max-w-[760px] flex-col overflow-hidden rounded-2xl shadow-2xl shadow-black/80">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <h2 className="text-xl font-extrabold tracking-tight text-white">
            Добавить контент в Кинохаб
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Category Switcher */}
          <div className="flex flex-wrap gap-2">
            {VISIBLE_CATEGORIES.map((cat) => {
              const active = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition whitespace-nowrap ${
                    active
                      ? 'border-cyan-400/60 bg-cyan-400/15 text-cyan-200'
                      : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-slate-200'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Smart Search & Kinopoisk URL Parser Block */}
          <div className="rounded-2xl border border-white/10 bg-[#0b1018]/80 p-4">
            <label
              htmlFor="smart-lookup"
              className="mb-2 block font-mono-num text-[11px] font-semibold tracking-wider text-slate-400"
            >
              Умный поиск по названию или ссылке Кинопоиска
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <input
                  id="smart-lookup"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleManualSearch();
                    }
                  }}
                  placeholder="Введите «Дюна», «Начало», «Ведьмак» или kinopoisk.ru/film/435/"
                  className="w-full rounded-xl border border-cyan-400/45 bg-[#0e1420] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-400/20"
                />
              </div>
              <button
                type="button"
                onClick={() => void handleManualSearch()}
                disabled={searching}
                className="flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-slate-100 transition hover:border-cyan-400/50 hover:bg-cyan-400/15 whitespace-nowrap shrink-0"
              >
                {searching ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Search className="h-3.5 w-3.5" />
                )}
                Найти
              </button>
            </div>

            <p className="mt-2 text-[11px] text-slate-400">
              {apiConfigured
                ? 'Подключён Kinopoisk Unofficial API: введите название или ссылку kinopoisk.ru/film/<ID>.'
                : 'Укажите KINOPOISK_API_KEY в .env для живого поиска по Кинопоиску, либо вставьте ссылку kinopoisk.ru/film/<ID> / заполните поля вручную.'}
            </p>

            {/* Suggestions List */}
            {results.length > 0 && (
              <div className="mt-3 max-h-[210px] space-y-2 overflow-y-auto pr-1">
                {results.map((item) => (
                  <button
                    key={`${item.externalId}-${item.category}`}
                    type="button"
                    onClick={() => applySuggestion(item)}
                    className="flex w-full items-center gap-3 rounded-xl border border-white/8 bg-white/[0.025] p-2.5 text-left transition hover:border-cyan-400/45 hover:bg-cyan-400/[0.07]"
                  >
                    <PosterArtwork
                      title={item.title}
                      posterUrl={item.posterUrl}
                      theme={item.posterTheme}
                      size="xs"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-sm font-bold text-white">
                          {item.title}
                          {item.releaseYear ? ` (${item.releaseYear})` : ''}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-slate-400">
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
                        <span className="rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 font-mono-num text-[11px] font-bold text-emerald-300">
                          КП {item.kpRating.toFixed(1)}
                        </span>
                      )}
                      <span className="font-mono-num text-[10px] text-slate-500">
                        {item.matchProbability}%
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Detected Saga Group Option */}
          {detectedSagaName && detectedSagaParts.length > 1 && (
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-cyan-400/35 bg-cyan-400/10 p-3.5">
              <input
                type="checkbox"
                checked={addAsSaga}
                onChange={(e) => setAddAsSaga(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-cyan-300 bg-[#0d1118] accent-cyan-400"
              />
              <div className="text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-cyan-100">
                  <Layers className="h-3.5 w-3.5 text-cyan-300" />
                  Найдено {detectedSagaParts.length} частей саги — добавить все разом в группу «
                  {detectedSagaName}»
                </div>
                <p className="mt-1 text-slate-300/80">
                  {detectedSagaParts.map((p) => `${p.partOrder}. ${p.title}`).join(' · ')}
                </p>
              </div>
            </label>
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
              <span className="text-[11px] text-slate-500">Превью постера</span>
            </div>

            <div className="space-y-3.5">
              <div>
                <label className="mb-1 block font-mono-num text-[11px] text-slate-400">
                  Название
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Например: Бегущий по лезвию 2049"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block font-mono-num text-[11px] text-slate-400">
                    Оригинальное название
                  </label>
                  <input
                    type="text"
                    value={originalTitle}
                    onChange={(e) => setOriginalTitle(e.target.value)}
                    placeholder="Blade Runner 2049"
                    className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono-num text-[11px] text-slate-400">
                    Год выхода
                  </label>
                  <input
                    type="number"
                    min={1880}
                    max={2100}
                    value={releaseYear}
                    onChange={(e) => setReleaseYear(e.target.value)}
                    placeholder="2017"
                    className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3.5 py-2 font-mono-num text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono-num text-[11px] text-slate-400">
                    Жанры (через запятую)
                  </label>
                  <input
                    type="text"
                    value={genres}
                    onChange={(e) => setGenres(e.target.value)}
                    placeholder="фантастика, триллер, драма"
                    className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono-num text-[11px] text-slate-400">
                    Ссылка или ID Кинопоиска
                  </label>
                  <input
                    type="text"
                    value={externalUrl}
                    onChange={(e) => setExternalUrl(e.target.value)}
                    placeholder="kinopoisk.ru/film/589290"
                    className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3.5 py-2 font-mono-num text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block font-mono-num text-[11px] text-slate-400">
                    Оформление постера
                  </label>
                  <select
                    value={posterTheme}
                    onChange={(e) => setPosterTheme(e.target.value as PosterTheme)}
                    className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3 py-2 text-sm text-white outline-none focus:border-cyan-400/60"
                  >
                    {POSTER_THEME_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono-num text-[11px] text-slate-400">
                    URL постера (опционально)
                  </label>
                  <input
                    type="url"
                    value={posterUrl}
                    onChange={(e) => setPosterUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3.5 py-2 text-sm text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Optional Immediate Personal Rating */}
          <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Своя оценка сразу ({currentUser.displayName}) — необязательно
              </span>
              {initialScore !== null && (
                <button
                  type="button"
                  onClick={() => setInitialScore(null)}
                  className="text-[11px] text-slate-400 hover:text-white"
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
                      ? 'border border-cyan-300 bg-cyan-400/20 text-cyan-200'
                      : 'border border-white/10 bg-[#0d1118] text-slate-300 hover:border-white/25'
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
                    ? 'masterpiece-glow text-amber-200 ring-1 ring-amber-300'
                    : 'masterpiece-glow text-amber-300 opacity-85 hover:opacity-100'
                }`}
              >
                <Flame className="h-3.5 w-3.5 text-amber-400" />
                11
              </button>
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200"
            >
              {error}
            </div>
          )}

          {/* Footer Buttons */}
          <div className="flex items-center justify-end gap-2.5 border-t border-white/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-slate-300 transition hover:border-white/25 hover:text-white"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 rounded-xl bg-cyan-300 px-5 py-2 text-xs font-bold text-[#07131a] transition hover:bg-cyan-200 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {submitting
                ? 'Сохраняем…'
                : addAsSaga
                  ? `Добавить сагу (${detectedSagaParts.length} ч.)`
                  : 'Добавить в Кинохаб'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
