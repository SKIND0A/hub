import type {
  MediaCategory,
  MetadataLookupResult,
  MetadataPartSuggestion,
  PosterTheme,
} from '../../domain/entities.js';
import type { MetadataProvider } from '../../domain/ports.js';

const KINOPOISK_API_BASE = 'https://kinopoiskapiunofficial.tech';
const KINOPOISK_URL_REGEX =
  /(?:https?:\/\/)?(?:www\.|hd\.)?kinopoisk\.ru\/(film|series)\/(\d+)/i;

function isSeriesType(type?: string | null, urlKind?: 'film' | 'series' | null): boolean {
  return type === 'TV_SERIES' || type === 'MINI_SERIES' || urlKind === 'series';
}

function resolveCategory(
  activeCategory: MediaCategory,
  genres: string[],
  type?: string | null,
  urlKind?: 'film' | 'series' | null,
): MediaCategory {
  if (activeCategory === 'ANIME' || activeCategory === 'GAME' || activeCategory === 'BOOK') {
    return activeCategory;
  }
  if (genres.some((g) => g.includes('аниме') || g.includes('anime'))) {
    return 'ANIME';
  }
  if (isSeriesType(type, urlKind)) {
    return 'SERIES';
  }
  return 'MOVIE';
}

function buildKinopoiskUrl(id: string, isSeries: boolean): string {
  if (!/^\d+$/.test(id)) return '';
  return isSeries
    ? `https://www.kinopoisk.ru/series/${id}/`
    : `https://www.kinopoisk.ru/film/${id}/`;
}

function pickThemeFromGenres(genres: string[]): PosterTheme {
  const joined = genres.join(' ').toLowerCase();
  if (joined.includes('фантаст')) return 'space';
  if (joined.includes('фэнтези')) return 'violet';
  if (joined.includes('боевик') || joined.includes('криминал')) return 'crimson';
  if (joined.includes('триллер') || joined.includes('детектив')) return 'noir';
  if (joined.includes('приключ')) return 'amber';
  if (joined.includes('драма')) return 'ocean';
  return 'emerald';
}

function inferSagaName(titles: string[]): string {
  if (titles.length === 0) return 'Франшиза';
  const cleaned = titles.map((t) => t.split(/[:—-]/)[0].trim());
  const firstWords = cleaned[0].split(/\s+/);
  let common = '';
  for (let len = firstWords.length; len >= 1; len--) {
    const candidate = firstWords.slice(0, len).join(' ');
    if (cleaned.every((t) => t.toLowerCase().startsWith(candidate.toLowerCase()))) {
      common = candidate;
      break;
    }
  }
  return common || cleaned[0];
}

export class KinopoiskMetadataProvider implements MetadataProvider {
  private readonly apiKey: string;

  constructor(apiKey?: string) {
    this.apiKey = (apiKey ?? '').trim();
  }

  private async kpFetch<T>(path: string): Promise<T | null> {
    if (!this.apiKey) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(`${KINOPOISK_API_BASE}${path}`, {
        method: 'GET',
        headers: {
          'X-API-KEY': this.apiKey,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async fetchSequels(
    filmId: string,
    baseFilm: {
      title: string;
      originalTitle: string | null;
      releaseYear: number | null;
      posterUrl: string | null;
      genres: string[];
      isSeries: boolean;
    },
  ): Promise<{ sagaName: string | null; sagaParts: MetadataPartSuggestion[] }> {
    interface KpSequelItem {
      filmId: number;
      nameRu?: string | null;
      nameEn?: string | null;
      nameOriginal?: string | null;
      posterUrlPreview?: string | null;
      posterUrl?: string | null;
      relationType?: string;
    }

    const raw = await this.kpFetch<KpSequelItem[]>(
      `/api/v2.1/films/${encodeURIComponent(filmId)}/sequels_and_prequels`,
    );
    if (!Array.isArray(raw) || raw.length === 0) {
      return { sagaName: null, sagaParts: [] };
    }

    const relevant = raw.filter(
      (r) =>
        r.relationType === 'SEQUEL' ||
        r.relationType === 'PREQUEL' ||
        !r.relationType,
    );
    if (relevant.length === 0) {
      return { sagaName: null, sagaParts: [] };
    }

    const combined: MetadataPartSuggestion[] = [
      {
        externalId: filmId,
        title: baseFilm.title,
        originalTitle: baseFilm.originalTitle,
        releaseYear: baseFilm.releaseYear,
        posterUrl: baseFilm.posterUrl,
        externalUrl: buildKinopoiskUrl(filmId, baseFilm.isSeries),
        genres: baseFilm.genres,
        partOrder: 1,
      },
      ...relevant.map((item, idx) => ({
        externalId: String(item.filmId),
        title: item.nameRu || item.nameOriginal || item.nameEn || `Часть ${idx + 2}`,
        originalTitle: item.nameOriginal || item.nameEn || null,
        releaseYear: null,
        posterUrl: item.posterUrlPreview || item.posterUrl || null,
        externalUrl: buildKinopoiskUrl(String(item.filmId), baseFilm.isSeries),
        genres: baseFilm.genres,
        partOrder: idx + 2,
      })),
    ];

    const seen = new Set<string>();
    const uniqueParts = combined.filter((p) => {
      if (seen.has(p.externalId)) return false;
      seen.add(p.externalId);
      return true;
    });

    if (uniqueParts.length < 2) {
      return { sagaName: null, sagaParts: [] };
    }

    return {
      sagaName: inferSagaName(uniqueParts.map((p) => p.title)),
      sagaParts: uniqueParts.map((p, idx) => ({ ...p, partOrder: idx + 1 })),
    };
  }

  private async lookupByKinopoiskId(
    filmId: string,
    urlKind: 'film' | 'series' | null,
    activeCategory: MediaCategory,
  ): Promise<MetadataLookupResult | null> {
    if (this.apiKey) {
      interface KpFilmDetail {
        kinopoiskId: number;
        nameRu?: string | null;
        nameEn?: string | null;
        nameOriginal?: string | null;
        posterUrl?: string | null;
        posterUrlPreview?: string | null;
        ratingKinopoisk?: number | null;
        year?: number | null;
        type?: string;
        genres?: Array<{ genre: string }>;
      }

      const detail = await this.kpFetch<KpFilmDetail>(
        `/api/v2.2/films/${encodeURIComponent(filmId)}`,
      );
      if (detail && detail.kinopoiskId) {
        const genres = (detail.genres ?? [])
          .map((g) => g.genre.toLowerCase())
          .slice(0, 4);
        const isSeries = isSeriesType(detail.type, urlKind);
        const category = resolveCategory(activeCategory, genres, detail.type, urlKind);
        const title =
          detail.nameRu || detail.nameOriginal || detail.nameEn || `Фильм #${filmId}`;
        const originalTitle = detail.nameOriginal || detail.nameEn || null;
        const posterUrl = detail.posterUrlPreview || detail.posterUrl || null;

        const { sagaName, sagaParts } = await this.fetchSequels(String(detail.kinopoiskId), {
          title,
          originalTitle,
          releaseYear: detail.year ?? null,
          posterUrl,
          genres,
          isSeries,
        });

        return {
          externalId: String(detail.kinopoiskId),
          title,
          originalTitle,
          releaseYear: detail.year ?? null,
          genres,
          posterUrl,
          posterTheme: pickThemeFromGenres(genres),
          externalUrl: buildKinopoiskUrl(String(detail.kinopoiskId), isSeries),
          kpRating: detail.ratingKinopoisk ?? null,
          category,
          matchProbability: 100,
          source: 'kinopoisk_api',
          sagaName,
          sagaParts,
        };
      }
    }

    // URL/ID parsed without API key (no hardcoded catalog)
    const isSeries = urlKind === 'series';
    const category = resolveCategory(activeCategory, [], null, urlKind);
    return {
      externalId: filmId,
      title: `Кинопоиск #${filmId}`,
      originalTitle: null,
      releaseYear: null,
      genres: [],
      posterUrl: null,
      posterTheme: 'space',
      externalUrl: buildKinopoiskUrl(filmId, isSeries),
      kpRating: null,
      category,
      matchProbability: 100,
      source: 'url_parser',
      sagaName: null,
      sagaParts: [],
    };
  }

  async lookup(
    rawQuery: string,
    activeCategory: MediaCategory,
  ): Promise<{ results: MetadataLookupResult[]; apiConfigured: boolean }> {
    const query = rawQuery.trim();
    const apiConfigured = Boolean(this.apiKey);

    if (!query) {
      return { results: [], apiConfigured };
    }

    // 1. Direct Kinopoisk URL or numeric ID
    const urlMatch = query.match(KINOPOISK_URL_REGEX);
    if (urlMatch) {
      const kind = urlMatch[1].toLowerCase() === 'series' ? 'series' : 'film';
      const filmId = urlMatch[2];
      const item = await this.lookupByKinopoiskId(filmId, kind, activeCategory);
      return { results: item ? [item] : [], apiConfigured };
    }

    if (/^\d{3,9}$/.test(query)) {
      const item = await this.lookupByKinopoiskId(query, null, activeCategory);
      return { results: item ? [item] : [], apiConfigured };
    }

    // 2. Live Kinopoisk Unofficial API search by keyword (when key is configured)
    if (this.apiKey && query.length >= 2) {
      interface KpSearchResponse {
        films?: Array<{
          filmId: number;
          nameRu?: string | null;
          nameEn?: string | null;
          type?: string;
          year?: string | null;
          genres?: Array<{ genre: string }>;
          rating?: string | null;
          posterUrl?: string | null;
          posterUrlPreview?: string | null;
        }>;
      }

      const data = await this.kpFetch<KpSearchResponse>(
        `/api/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(query)}&page=1`,
      );
      if (data && Array.isArray(data.films) && data.films.length > 0) {
        const topFilms = data.films.slice(0, 5);
        const mapped = await Promise.all(
          topFilms.map(async (f, index) => {
            const genres = (f.genres ?? []).map((g) => g.genre.toLowerCase()).slice(0, 4);
            const parsedYear = f.year ? parseInt(f.year, 10) : null;
            const parsedRating = f.rating ? parseFloat(f.rating) : null;
            const isSeries = isSeriesType(f.type, null);
            const category = resolveCategory(activeCategory, genres, f.type, null);
            const title = f.nameRu || f.nameEn || `Фильм #${f.filmId}`;
            const posterUrl = f.posterUrlPreview || f.posterUrl || null;

            const sequels =
              index < 2
                ? await this.fetchSequels(String(f.filmId), {
                    title,
                    originalTitle: f.nameEn || null,
                    releaseYear: Number.isFinite(parsedYear) ? parsedYear : null,
                    posterUrl,
                    genres,
                    isSeries,
                  })
                : { sagaName: null, sagaParts: [] };

            const prob = Math.max(60, 98 - index * 7);
            return {
              externalId: String(f.filmId),
              title,
              originalTitle: f.nameEn || null,
              releaseYear: Number.isFinite(parsedYear) ? parsedYear : null,
              genres,
              posterUrl,
              posterTheme: pickThemeFromGenres(genres),
              externalUrl: buildKinopoiskUrl(String(f.filmId), isSeries),
              kpRating: Number.isFinite(parsedRating) ? parsedRating : null,
              category,
              matchProbability: prob,
              source: 'kinopoisk_api' as const,
              sagaName: sequels.sagaName,
              sagaParts: sequels.sagaParts,
            };
          }),
        );
        return { results: mapped, apiConfigured };
      }
    }

    return { results: [], apiConfigured };
  }
}
