import type {
  MediaCategory,
  MetadataLookupResult,
  MetadataPartSuggestion,
  PosterTheme,
} from '../../domain/entities.js';
import type {
  MetadataCache,
  MetadataProvider,
  SequelsLookupInput,
  SequelsLookupResult,
} from '../../domain/ports.js';

const KINOPOISK_API_BASE = 'https://kinopoiskapiunofficial.tech';
const WIKIDATA_API_BASE = 'https://www.wikidata.org/w/api.php';
const USER_AGENT = 'Kinohub/1.0 (https://github.com/SKIND0A/content_hub)';
const KINOPOISK_URL_REGEX =
  /(?:https?:\/\/)?(?:www\.|hd\.)?kinopoisk\.ru\/(film|series)\/(\d+)/i;

// Cache TTLs
const SEARCH_TTL_KP_MS = 24 * 60 * 60 * 1000;      // 24h for Kinopoisk API search results
const SEARCH_TTL_WIKI_MS = 6 * 60 * 60 * 1000;     // 6h for Wikidata fallback results
const DETAIL_TTL_KP_MS = 7 * 24 * 60 * 60 * 1000;  // 7d for direct ID via Kinopoisk API
const DETAIL_TTL_WIKI_MS = 12 * 60 * 60 * 1000;    // 12h for direct ID via Wikidata
const SEQUELS_TTL_HIT_MS = 7 * 24 * 60 * 60 * 1000; // 7d when saga parts exist
const SEQUELS_TTL_EMPTY_MS = 24 * 60 * 60 * 1000;  // 24h when no sequels found

// Cooldowns when Kinopoisk API hits quota/rate limit
const COOLDOWN_QUOTA_MS = 15 * 60 * 1000; // HTTP 402 (daily quota exhausted)
const COOLDOWN_RATE_MS = 2 * 60 * 1000;   // HTTP 429 (too many requests)
const COOLDOWN_AUTH_MS = 10 * 60 * 1000;  // HTTP 401/403 (bad key)

// Wikidata P31 (instance of) QIDs
const SERIES_QIDS = new Set([
  'Q5398426',  // television series
  'Q1259759',  // miniseries
  'Q581714',   // animated television series
  'Q63952888', // anime television series
  'Q526877',   // web series
  'Q15416',    // television program
  'Q21191270', // television series episode / season
]);

const ANIME_QIDS = new Set([
  'Q63952888', // anime television series
  'Q1107',     // anime
  'Q20650540', // anime film
  'Q220898',   // original video animation (OVA)
  'Q1047299',  // original net animation (ONA)
]);

const GENRE_NORMALIZATION_RULES: Array<[RegExp, string]> = [
  [/аниме|anime/i, 'аниме'],
  [/мульт|анимац/i, 'мультфильм'],
  [/научн.*фантаст|фантаст|sci-fi|science fiction/i, 'фантастика'],
  [/фэнтези|fantasy/i, 'фэнтези'],
  [/боевик|экшен|экшн|action/i, 'боевик'],
  [/триллер|thriller/i, 'триллер'],
  [/приключ|adventure/i, 'приключения'],
  [/комед|comedy/i, 'комедия'],
  [/ужас|хоррор|horror/i, 'ужасы'],
  [/детектив|mystery|detective/i, 'детектив'],
  [/криминал|гангстер|crime/i, 'криминал'],
  [/мелодрам|романт|romance/i, 'мелодрама'],
  [/драм|drama/i, 'драма'],
  [/биограф|biograph/i, 'биография'],
  [/истор|histor/i, 'история'],
  [/военн|war/i, 'военный'],
  [/семейн|детск|family/i, 'семейный'],
  [/документал|documentary/i, 'документальный'],
  [/мистик|сверхъестеств|supernatural/i, 'мистика'],
  [/вестерн|western/i, 'вестерн'],
  [/спорт|sport/i, 'спорт'],
  [/мюзикл|музык|music/i, 'музыка'],
];

interface WdClaimValue {
  id?: string;
  time?: string;
}

interface WdClaim {
  mainsnak?: {
    datavalue?: {
      value?: string | WdClaimValue;
    };
  };
}

interface WdEntity {
  id: string;
  labels?: Record<string, { value: string }>;
  claims?: Record<string, WdClaim[]>;
}

interface WdSearchHit {
  title: string;
}

interface CachedEntry<T> {
  value: T;
  expiresAt: number;
}

interface KpFetchOutcome<T> {
  data: T | null;
  limitReached: boolean;
}

function isSeriesType(type?: string | null, urlKind?: 'film' | 'series' | null): boolean {
  return type === 'TV_SERIES' || type === 'MINI_SERIES' || urlKind === 'series';
}

function buildKinopoiskUrl(id: string, isSeries: boolean): string {
  if (!/^\d+$/.test(id)) return '';
  return isSeries
    ? `https://www.kinopoisk.ru/series/${id}/`
    : `https://www.kinopoisk.ru/film/${id}/`;
}

function buildDirectPosterUrl(id: string): string | null {
  if (!/^\d+$/.test(id)) return null;
  return `https://st.kp.yandex.net/images/film_iphone/iphone360_${id}.jpg`;
}

function normalizeGenreLabel(raw: string): string {
  const lower = raw.trim().toLowerCase();
  if (!lower) return '';
  for (const [pattern, normalized] of GENRE_NORMALIZATION_RULES) {
    if (pattern.test(lower)) return normalized;
  }
  return lower
    .replace(/\b(художественный|телевизионный|полнометражный)\b/g, '')
    .replace(/\b(фильм|телесериал|сериал|кино)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function pickThemeFromGenres(genres: string[]): PosterTheme {
  const joined = genres.join(' ').toLowerCase();
  if (joined.includes('фантаст')) return 'space';
  if (joined.includes('фэнтези') || joined.includes('аниме')) return 'violet';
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

function extractStringClaims(entity: WdEntity, prop: string): string[] {
  const claims = entity.claims?.[prop] ?? [];
  const values: string[] = [];
  for (const c of claims) {
    const val = c.mainsnak?.datavalue?.value;
    if (typeof val === 'string' && val.trim()) {
      values.push(val.trim());
    }
  }
  return values;
}

function extractEntityIdClaims(entity: WdEntity, prop: string): string[] {
  const claims = entity.claims?.[prop] ?? [];
  const ids: string[] = [];
  for (const c of claims) {
    const val = c.mainsnak?.datavalue?.value;
    if (val && typeof val === 'object' && typeof val.id === 'string') {
      ids.push(val.id);
    }
  }
  return ids;
}

function extractReleaseYear(entity: WdEntity): number | null {
  for (const prop of ['P577', 'P580']) {
    const claims = entity.claims?.[prop] ?? [];
    const years: number[] = [];
    for (const c of claims) {
      const val = c.mainsnak?.datavalue?.value;
      if (val && typeof val === 'object' && typeof val.time === 'string') {
        const match = val.time.match(/^[+-]?(\d{4})-/);
        if (match) {
          const y = parseInt(match[1], 10);
          if (y >= 1880 && y <= 2100) years.push(y);
        }
      }
    }
    if (years.length > 0) {
      return Math.min(...years);
    }
  }
  return null;
}

function resolveCategory(
  activeCategory: MediaCategory,
  genres: string[],
  p31Ids: string[],
  isSeries: boolean,
): MediaCategory {
  if (
    activeCategory === 'ANIME' ||
    activeCategory === 'CARTOON' ||
    activeCategory === 'GAME' ||
    activeCategory === 'BOOK'
  ) {
    return activeCategory;
  }
  const isAnime =
    p31Ids.some((id) => ANIME_QIDS.has(id)) ||
    genres.some((g) => g.includes('аниме') || g.includes('anime'));
  if (isAnime) {
    return 'ANIME';
  }
  if (isSeries) {
    return 'SERIES';
  }
  return 'MOVIE';
}

function sanitizeCirrusQuery(raw: string): string {
  return raw
    .replace(/["'\\:*?()[\]{}<>|]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class KinopoiskMetadataProvider implements MetadataProvider {
  private readonly apiKey: string;
  private readonly cache?: MetadataCache;
  private readonly labelCache = new Map<string, string>();
  private readonly ratingCache = new Map<string, CachedEntry<number | null>>();
  private readonly memoryFallbackCache = new Map<string, CachedEntry<unknown>>();
  private kpCooldownUntil = 0;

  constructor(apiKey?: string, cache?: MetadataCache) {
    this.apiKey = (apiKey ?? '').trim();
    this.cache = cache;
  }

  private getCached<T>(key: string): T | null {
    if (this.cache) {
      const hit = this.cache.get<T>(key);
      if (hit) return hit.value;
    }
    const mem = this.memoryFallbackCache.get(key);
    if (mem && mem.expiresAt > Date.now()) {
      return mem.value as T;
    }
    return null;
  }

  private setCached<T>(key: string, value: T, source: string, ttlMs: number): void {
    if (this.cache) {
      try {
        this.cache.set(key, value, source, ttlMs);
      } catch {
        // Non-fatal if cache write fails
      }
    }
    this.memoryFallbackCache.set(key, { value, expiresAt: Date.now() + Math.min(ttlMs, 10 * 60_000) });
  }

  private canUseKinopoiskApi(): boolean {
    return Boolean(this.apiKey) && Date.now() >= this.kpCooldownUntil;
  }

  private async kpFetch<T>(path: string): Promise<KpFetchOutcome<T>> {
    if (!this.canUseKinopoiskApi()) {
      return { data: null, limitReached: Boolean(this.apiKey) };
    }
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

      if (res.status === 402) {
        this.kpCooldownUntil = Date.now() + COOLDOWN_QUOTA_MS;
        return { data: null, limitReached: true };
      }
      if (res.status === 429) {
        this.kpCooldownUntil = Date.now() + COOLDOWN_RATE_MS;
        return { data: null, limitReached: true };
      }
      if (res.status === 401 || res.status === 403) {
        this.kpCooldownUntil = Date.now() + COOLDOWN_AUTH_MS;
        return { data: null, limitReached: true };
      }
      if (!res.ok) {
        return { data: null, limitReached: false };
      }

      return { data: (await res.json()) as T, limitReached: false };
    } catch {
      return { data: null, limitReached: false };
    } finally {
      clearTimeout(timer);
    }
  }

  private async fetchJson<T>(url: string, timeoutMs = 6000): Promise<T | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          'User-Agent': USER_AGENT,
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

  private async fetchDirectKpRating(kpId: string): Promise<number | null> {
    if (!/^\d+$/.test(kpId)) return null;
    const now = Date.now();
    const cached = this.ratingCache.get(kpId);
    if (cached && cached.expiresAt > now) {
      return cached.value;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const res = await fetch(`https://rating.kinopoisk.ru/${kpId}.xml`, {
        method: 'GET',
        headers: { 'User-Agent': USER_AGENT },
        signal: controller.signal,
      });
      if (!res.ok) {
        this.ratingCache.set(kpId, { value: null, expiresAt: now + 10 * 60_000 });
        return null;
      }
      const xml = await res.text();
      const match = xml.match(/<kp_rating[^>]*>([\d.]+)<\/kp_rating>/i);
      const parsed = match ? parseFloat(match[1]) : NaN;
      const rounded = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 10) / 10 : null;
      this.ratingCache.set(kpId, { value: rounded, expiresAt: now + 60 * 60_000 });
      return rounded;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  private async cirrusSearchQids(srsearch: string, limit: number): Promise<string[]> {
    interface CirrusResponse {
      query?: { search?: WdSearchHit[] };
    }
    const url =
      `${WIKIDATA_API_BASE}?action=query&list=search` +
      `&srsearch=${encodeURIComponent(srsearch)}` +
      `&srlimit=${limit}&format=json`;
    const data = await this.fetchJson<CirrusResponse>(url);
    return (data?.query?.search ?? [])
      .map((hit) => hit.title)
      .filter((id) => /^Q\d+$/.test(id));
  }

  private async wbSearchQids(query: string, lang: 'ru' | 'en', limit: number): Promise<string[]> {
    interface WbSearchResponse {
      search?: Array<{ id: string }>;
    }
    const url =
      `${WIKIDATA_API_BASE}?action=wbsearchentities` +
      `&search=${encodeURIComponent(query)}` +
      `&language=${lang}&uselang=ru&type=item&limit=${limit}&format=json`;
    const data = await this.fetchJson<WbSearchResponse>(url);
    return (data?.search ?? [])
      .map((item) => item.id)
      .filter((id) => /^Q\d+$/.test(id));
  }

  private async fetchEntities(qids: string[]): Promise<Record<string, WdEntity>> {
    const unique = Array.from(new Set(qids.filter((q) => /^Q\d+$/.test(q)))).slice(0, 40);
    if (unique.length === 0) return {};

    interface EntitiesResponse {
      entities?: Record<string, WdEntity>;
    }
    const url =
      `${WIKIDATA_API_BASE}?action=wbgetentities` +
      `&ids=${encodeURIComponent(unique.join('|'))}` +
      `&props=labels|claims&languages=ru|en&format=json`;
    const data = await this.fetchJson<EntitiesResponse>(url);
    return data?.entities ?? {};
  }

  private async resolveLabels(qids: string[]): Promise<Map<string, string>> {
    const missing = Array.from(
      new Set(qids.filter((q) => /^Q\d+$/.test(q) && !this.labelCache.has(q))),
    );
    if (missing.length > 0) {
      interface LabelsResponse {
        entities?: Record<string, WdEntity>;
      }
      const chunks: string[][] = [];
      for (let i = 0; i < missing.length; i += 40) {
        chunks.push(missing.slice(i, i + 40));
      }
      await Promise.all(
        chunks.map(async (chunk) => {
          const url =
            `${WIKIDATA_API_BASE}?action=wbgetentities` +
            `&ids=${encodeURIComponent(chunk.join('|'))}` +
            `&props=labels&languages=ru|en&format=json`;
          const data = await this.fetchJson<LabelsResponse>(url);
          for (const qid of chunk) {
            const ent = data?.entities?.[qid];
            const label = ent?.labels?.ru?.value || ent?.labels?.en?.value || '';
            if (label) {
              this.labelCache.set(qid, label);
            }
          }
        }),
      );
    }
    return this.labelCache;
  }

  // --- Kinopoisk API primary search & detail ---

  private async searchViaKinopoiskApi(
    query: string,
    activeCategory: MediaCategory,
  ): Promise<MetadataLookupResult[] | null> {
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

    const { data } = await this.kpFetch<KpSearchResponse>(
      `/api/v2.1/films/search-by-keyword?keyword=${encodeURIComponent(query)}&page=1`,
    );
    if (!data || !Array.isArray(data.films) || data.films.length === 0) {
      return null;
    }

    const topFilms = data.films.slice(0, 6);
    // Note: ZERO sequel calls here — sequels load lazily on item click to save API quota!
    return topFilms.map((f, index) => {
      const genres = (f.genres ?? []).map((g) => g.genre.toLowerCase()).slice(0, 4);
      const parsedYear = f.year ? parseInt(f.year, 10) : null;
      const parsedRating = f.rating ? parseFloat(f.rating) : null;
      const isSeries = isSeriesType(f.type, null);
      const category = resolveCategory(activeCategory, genres, [], isSeries);
      const title = f.nameRu || f.nameEn || `Фильм #${f.filmId}`;
      const posterUrl = f.posterUrlPreview || f.posterUrl || buildDirectPosterUrl(String(f.filmId));

      return {
        externalId: String(f.filmId),
        title,
        originalTitle: f.nameEn && f.nameEn !== title ? f.nameEn : null,
        releaseYear: Number.isFinite(parsedYear) ? parsedYear : null,
        genres,
        posterUrl,
        posterTheme: pickThemeFromGenres(genres),
        externalUrl: buildKinopoiskUrl(String(f.filmId), isSeries),
        kpRating: Number.isFinite(parsedRating) ? parsedRating : null,
        category,
        matchProbability: Math.max(60, 98 - index * 7),
        source: 'kinopoisk_api' as const,
        sagaName: null,
        sagaParts: [],
      };
    });
  }

  private async lookupIdViaKinopoiskApi(
    filmId: string,
    urlKind: 'film' | 'series' | null,
    activeCategory: MediaCategory,
  ): Promise<MetadataLookupResult | null> {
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

    const { data: detail } = await this.kpFetch<KpFilmDetail>(
      `/api/v2.2/films/${encodeURIComponent(filmId)}`,
    );
    if (!detail || !detail.kinopoiskId) {
      return null;
    }

    const genres = (detail.genres ?? []).map((g) => g.genre.toLowerCase()).slice(0, 4);
    const isSeries = isSeriesType(detail.type, urlKind);
    const category = resolveCategory(activeCategory, genres, [], isSeries);
    const title = detail.nameRu || detail.nameOriginal || detail.nameEn || `Фильм #${filmId}`;
    const originalTitle = detail.nameOriginal || detail.nameEn || null;
    const posterUrl =
      detail.posterUrlPreview || detail.posterUrl || buildDirectPosterUrl(String(detail.kinopoiskId));

    return {
      externalId: String(detail.kinopoiskId),
      title,
      originalTitle: originalTitle && originalTitle !== title ? originalTitle : null,
      releaseYear: detail.year ?? null,
      genres,
      posterUrl,
      posterTheme: pickThemeFromGenres(genres),
      externalUrl: buildKinopoiskUrl(String(detail.kinopoiskId), isSeries),
      kpRating: detail.ratingKinopoisk ?? null,
      category,
      matchProbability: 100,
      source: 'kinopoisk_api',
      sagaName: null,
      sagaParts: [],
    };
  }

  // --- Wikidata fallback search & detail ---

  private async mapWikidataEntitiesToResults(
    orderedQids: string[],
    entities: Record<string, WdEntity>,
    activeCategory: MediaCategory,
    urlKind: 'film' | 'series' | null,
    limit: number,
  ): Promise<MetadataLookupResult[]> {
    const valid: Array<{
      ent: WdEntity;
      kpId: string;
      p31: string[];
      genreQids: string[];
    }> = [];
    const seenKp = new Set<string>();

    for (const qid of orderedQids) {
      if (valid.length >= limit) break;
      const ent = entities[qid];
      if (!ent) continue;
      const kpId = extractStringClaims(ent, 'P2603').find((v) => /^\d+$/.test(v));
      if (!kpId || seenKp.has(kpId)) continue;
      seenKp.add(kpId);

      valid.push({
        ent,
        kpId,
        p31: extractEntityIdClaims(ent, 'P31'),
        genreQids: extractEntityIdClaims(ent, 'P136').slice(0, 6),
      });
    }

    if (valid.length === 0) return [];

    const labelQids: string[] = [];
    for (const item of valid) {
      labelQids.push(...item.genreQids);
    }
    const labels = await this.resolveLabels(labelQids);

    return Promise.all(
      valid.map(async (item, index) => {
        const rawGenres = item.genreQids
          .map((gq) => normalizeGenreLabel(labels.get(gq) ?? ''))
          .filter(Boolean);
        const genres = Array.from(new Set(rawGenres)).slice(0, 4);

        const isSeries =
          urlKind === 'series' || item.p31.some((id) => SERIES_QIDS.has(id));
        const category = resolveCategory(activeCategory, genres, item.p31, isSeries);
        const ruLabel = item.ent.labels?.ru?.value?.trim();
        const enLabel = item.ent.labels?.en?.value?.trim();
        const title = ruLabel || enLabel || `Кинопоиск #${item.kpId}`;
        const originalTitle = enLabel && enLabel !== title ? enLabel : null;
        const releaseYear = extractReleaseYear(item.ent);
        const kpRating = await this.fetchDirectKpRating(item.kpId);

        return {
          externalId: item.kpId,
          title,
          originalTitle,
          releaseYear,
          genres,
          posterUrl: buildDirectPosterUrl(item.kpId),
          posterTheme: pickThemeFromGenres(genres),
          externalUrl: buildKinopoiskUrl(item.kpId, isSeries),
          kpRating,
          category,
          matchProbability: Math.max(60, 98 - index * 7),
          source: 'wikidata_parser' as const,
          sagaName: null,
          sagaParts: [],
        };
      }),
    );
  }

  private async searchViaWikidata(
    query: string,
    activeCategory: MediaCategory,
  ): Promise<MetadataLookupResult[]> {
    const safeQuery = sanitizeCirrusQuery(query);
    let qids = safeQuery
      ? await this.cirrusSearchQids(`haswbstatement:P2603 ${safeQuery}`, 10)
      : [];

    if (qids.length < 3) {
      const hasLatin = /[a-z]/i.test(query);
      const [ruHits, enHits] = await Promise.all([
        this.wbSearchQids(query, 'ru', 8),
        hasLatin ? this.wbSearchQids(query, 'en', 6) : Promise.resolve([]),
      ]);
      qids = Array.from(new Set([...qids, ...ruHits, ...enHits]));
    }

    if (qids.length === 0) return [];

    const entities = await this.fetchEntities(qids);
    return this.mapWikidataEntitiesToResults(qids, entities, activeCategory, null, 6);
  }

  private async lookupIdViaWikidata(
    filmId: string,
    urlKind: 'film' | 'series' | null,
    activeCategory: MediaCategory,
  ): Promise<MetadataLookupResult> {
    const qids = await this.cirrusSearchQids(`haswbstatement:P2603=${filmId}`, 2);
    if (qids.length > 0) {
      const entities = await this.fetchEntities(qids);
      const mapped = await this.mapWikidataEntitiesToResults(
        qids,
        entities,
        activeCategory,
        urlKind,
        1,
      );
      if (mapped.length > 0) {
        return { ...mapped[0], matchProbability: 100 };
      }
    }

    const isSeries = urlKind === 'series';
    const category = resolveCategory(activeCategory, [], [], isSeries);
    const kpRating = await this.fetchDirectKpRating(filmId);

    return {
      externalId: filmId,
      title: `Кинопоиск #${filmId}`,
      originalTitle: null,
      releaseYear: null,
      genres: [],
      posterUrl: buildDirectPosterUrl(filmId),
      posterTheme: 'space',
      externalUrl: buildKinopoiskUrl(filmId, isSeries),
      kpRating,
      category,
      matchProbability: 100,
      source: 'url_parser',
      sagaName: null,
      sagaParts: [],
    };
  }

  // --- Lazy Sequels / Saga lookup (called ONLY on item click) ---

  private async fetchSequelsViaKinopoiskApi(
    input: SequelsLookupInput,
  ): Promise<SequelsLookupResult | null> {
    interface KpSequelItem {
      filmId: number;
      nameRu?: string | null;
      nameEn?: string | null;
      nameOriginal?: string | null;
      posterUrlPreview?: string | null;
      posterUrl?: string | null;
      relationType?: string;
    }

    const { data: raw, limitReached } = await this.kpFetch<KpSequelItem[]>(
      `/api/v2.1/films/${encodeURIComponent(input.externalId)}/sequels_and_prequels`,
    );
    if (limitReached || raw === null) {
      return null;
    }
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

    const isSeries = Boolean(input.isSeries);
    const genres = input.genres ?? [];
    const combined: MetadataPartSuggestion[] = [
      {
        externalId: input.externalId,
        title: input.title,
        originalTitle: input.originalTitle ?? null,
        releaseYear: input.releaseYear ?? null,
        posterUrl: input.posterUrl ?? buildDirectPosterUrl(input.externalId),
        externalUrl: buildKinopoiskUrl(input.externalId, isSeries),
        genres,
        partOrder: 1,
      },
      ...relevant.map((item, idx) => ({
        externalId: String(item.filmId),
        title: item.nameRu || item.nameOriginal || item.nameEn || `Часть ${idx + 2}`,
        originalTitle: item.nameOriginal || item.nameEn || null,
        releaseYear: null,
        posterUrl:
          item.posterUrlPreview || item.posterUrl || buildDirectPosterUrl(String(item.filmId)),
        externalUrl: buildKinopoiskUrl(String(item.filmId), isSeries),
        genres,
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

  private async fetchSequelsViaWikidata(
    input: SequelsLookupInput,
  ): Promise<SequelsLookupResult> {
    const qids = await this.cirrusSearchQids(`haswbstatement:P2603=${input.externalId}`, 2);
    if (qids.length === 0) {
      return { sagaName: null, sagaParts: [] };
    }
    const entities = await this.fetchEntities(qids);
    const ent = entities[qids[0]];
    if (!ent) {
      return { sagaName: null, sagaParts: [] };
    }

    const sagaQid = extractEntityIdClaims(ent, 'P179')[0];
    if (!sagaQid) {
      return { sagaName: null, sagaParts: [] };
    }

    const [labels, partQids] = await Promise.all([
      this.resolveLabels([sagaQid]),
      this.cirrusSearchQids(`haswbstatement:P179=${sagaQid} haswbstatement:P2603`, 12),
    ]);
    if (partQids.length < 2) {
      return { sagaName: null, sagaParts: [] };
    }

    const partEntities = await this.fetchEntities(partQids);
    const rawParts: Array<{
      kpId: string;
      title: string;
      originalTitle: string | null;
      releaseYear: number | null;
      isSeries: boolean;
    }> = [];

    const seenKp = new Set<string>();
    const defaultIsSeries = Boolean(input.isSeries);
    for (const qid of partQids) {
      const pEnt = partEntities[qid];
      if (!pEnt) continue;
      const kpId = extractStringClaims(pEnt, 'P2603').find((v) => /^\d+$/.test(v));
      if (!kpId || seenKp.has(kpId)) continue;
      seenKp.add(kpId);

      const p31 = extractEntityIdClaims(pEnt, 'P31');
      const isSeries = p31.some((id) => SERIES_QIDS.has(id)) || defaultIsSeries;
      const ru = pEnt.labels?.ru?.value?.trim();
      const en = pEnt.labels?.en?.value?.trim();
      const title = ru || en || `Часть #${kpId}`;
      const originalTitle = en && en !== title ? en : null;
      rawParts.push({
        kpId,
        title,
        originalTitle,
        releaseYear: extractReleaseYear(pEnt),
        isSeries,
      });
    }

    if (rawParts.length < 2) {
      return { sagaName: null, sagaParts: [] };
    }

    rawParts.sort((a, b) => (a.releaseYear ?? 9999) - (b.releaseYear ?? 9999));

    const fallbackGenres = input.genres ?? [];
    const sagaParts: MetadataPartSuggestion[] = rawParts.map((p, idx) => ({
      externalId: p.kpId,
      title: p.title,
      originalTitle: p.originalTitle,
      releaseYear: p.releaseYear,
      posterUrl: buildDirectPosterUrl(p.kpId),
      externalUrl: buildKinopoiskUrl(p.kpId, p.isSeries),
      genres: fallbackGenres,
      partOrder: idx + 1,
    }));

    const sagaLabel = labels.get(sagaQid) ?? input.title;
    const cleanSagaName = sagaLabel
      .replace(/\s*\((серия фильмов|франшиза|киносерия|трилогия|серия)\)\s*/gi, '')
      .trim();

    return {
      sagaName: cleanSagaName || inferSagaName(rawParts.map((p) => p.title)),
      sagaParts,
    };
  }

  async lookupSequels(input: SequelsLookupInput): Promise<SequelsLookupResult> {
    const filmId = input.externalId.trim();
    if (!/^\d{1,12}$/.test(filmId)) {
      return { sagaName: null, sagaParts: [] };
    }

    const cacheKey = `sequels:v2:${filmId}`;
    const cached = this.getCached<SequelsLookupResult>(cacheKey);
    if (cached) {
      return cached;
    }

    // 1. Primary: Kinopoisk Unofficial API
    if (this.canUseKinopoiskApi()) {
      const kpSequels = await this.fetchSequelsViaKinopoiskApi({ ...input, externalId: filmId });
      if (kpSequels !== null) {
        const ttl = kpSequels.sagaParts.length > 1 ? SEQUELS_TTL_HIT_MS : SEQUELS_TTL_EMPTY_MS;
        this.setCached(cacheKey, kpSequels, 'kinopoisk_api', ttl);
        return kpSequels;
      }
    }

    // 2. Fallback: Wikidata P179 saga parts
    const wikiSequels = await this.fetchSequelsViaWikidata({ ...input, externalId: filmId });
    const ttl = wikiSequels.sagaParts.length > 1 ? SEQUELS_TTL_HIT_MS : SEQUELS_TTL_EMPTY_MS;
    this.setCached(cacheKey, wikiSequels, 'wikidata_parser', ttl);
    return wikiSequels;
  }

  private async lookupByKinopoiskId(
    filmId: string,
    urlKind: 'film' | 'series' | null,
    activeCategory: MediaCategory,
  ): Promise<MetadataLookupResult> {
    const cacheKey = `id:v2:${activeCategory}:${urlKind ?? 'any'}:${filmId}`;
    const cached = this.getCached<MetadataLookupResult>(cacheKey);
    if (cached) {
      return cached;
    }

    // 1. Primary: Kinopoisk Unofficial API
    if (this.canUseKinopoiskApi()) {
      const fromKp = await this.lookupIdViaKinopoiskApi(filmId, urlKind, activeCategory);
      if (fromKp) {
        this.setCached(cacheKey, fromKp, 'kinopoisk_api', DETAIL_TTL_KP_MS);
        return fromKp;
      }
    }

    // 2. Fallback: Wikidata + direct Kinopoisk poster/rating
    const fromWiki = await this.lookupIdViaWikidata(filmId, urlKind, activeCategory);
    if (fromWiki.source === 'wikidata_parser') {
      this.setCached(cacheKey, fromWiki, 'wikidata_parser', DETAIL_TTL_WIKI_MS);
    }
    return fromWiki;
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
      return { results: [item], apiConfigured };
    }

    if (/^\d{3,9}$/.test(query)) {
      const item = await this.lookupByKinopoiskId(query, null, activeCategory);
      return { results: [item], apiConfigured };
    }

    if (query.length < 2) {
      return { results: [], apiConfigured };
    }

    // 2. Persistent SQLite cache check (0 external requests!)
    const cacheKey = `search:v2:${activeCategory}:${query.toLowerCase()}`;
    const cached = this.getCached<MetadataLookupResult[]>(cacheKey);
    if (cached) {
      return { results: cached, apiConfigured };
    }

    // 3. Primary: Kinopoisk Unofficial API (1 single call, no eager sequels!)
    if (this.canUseKinopoiskApi()) {
      const kpResults = await this.searchViaKinopoiskApi(query, activeCategory);
      if (kpResults && kpResults.length > 0) {
        this.setCached(cacheKey, kpResults, 'kinopoisk_api', SEARCH_TTL_KP_MS);
        return { results: kpResults, apiConfigured };
      }
    }

    // 4. Fallback: Wikidata parser when API quota/limits reached, key missing, or empty result
    const wikiResults = await this.searchViaWikidata(query, activeCategory);
    if (wikiResults.length > 0) {
      this.setCached(cacheKey, wikiResults, 'wikidata_parser', SEARCH_TTL_WIKI_MS);
    }

    return { results: wikiResults, apiConfigured };
  }
}
