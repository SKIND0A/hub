import type { MediaItemWithDetails } from '../types/media';

export const WATCHABLE_CATEGORIES = new Set(['MOVIE', 'SERIES', 'ANIME', 'CARTOON']);

export function formatLinkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    return `${parsed.host.replace(/^www\./, '')}${parsed.pathname.replace(/\/$/, '')}`;
  } catch {
    return url;
  }
}

export function isSafeLink(url: string | null): url is string {
  if (!url) return false;
  return /^https?:\/\//i.test(url);
}

export function buildKinokinoWatchUrl(item: MediaItemWithDetails): string | null {
  if (!WATCHABLE_CATEGORIES.has(item.category)) {
    return null;
  }

  const candidateUrl = item.externalUrl ?? item.parts[0]?.externalUrl ?? null;
  if (isSafeLink(candidateUrl)) {
    try {
      const parsed = new URL(candidateUrl);
      const host = parsed.hostname.toLowerCase();
      if (host === 'kinopoisk.ru' || host.endsWith('.kinopoisk.ru')) {
        parsed.protocol = 'https:';
        parsed.hostname = 'www.kinokino.vip';
        return parsed.toString();
      }
      if (host === 'kinokino.vip' || host.endsWith('.kinokino.vip')) {
        return parsed.toString();
      }
    } catch {
      // Fall through to externalId check
    }
  }

  const candidateId = item.externalId ?? item.parts[0]?.externalId ?? null;
  if (candidateId && /^\d+$/.test(candidateId.trim())) {
    const kind = item.category === 'SERIES' ? 'series' : 'film';
    return `https://www.kinokino.vip/${kind}/${candidateId.trim()}/`;
  }

  return null;
}

export function pluralizeParts(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} часть`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} части`;
  return `${n} частей`;
}

export function getEffectiveReleaseYear(item: MediaItemWithDetails): number | null {
  if (!item.isGroup) {
    return item.releaseYear ?? null;
  }
  const partYears = item.parts
    .map((p) => p.releaseYear)
    .filter((y): y is number => typeof y === 'number' && y >= 1880 && y <= 2100);
  if (partYears.length > 0) {
    return Math.min(...partYears);
  }
  return item.releaseYear ?? null;
}

export function formatSagaYear(item: MediaItemWithDetails): string | null {
  const partYears = item.parts
    .map((p) => p.releaseYear)
    .filter((y): y is number => typeof y === 'number' && y >= 1880 && y <= 2100);

  if (partYears.length > 0) {
    const minYear = Math.min(...partYears);
    const maxYear = Math.max(...partYears);
    return minYear === maxYear ? String(minYear) : `${minYear}–${maxYear}`;
  }
  return item.releaseYear ? String(item.releaseYear) : null;
}
