import type { MediaCategory } from '../types/media';

const SAGA_CATEGORY_PREFIX: Record<MediaCategory, string> = {
  MOVIE: 'Сага о фильме',
  SERIES: 'Сага о сериале',
  CARTOON: 'Сага о мультфильме',
  ANIME: 'Сага об аниме',
  GAME: 'Сага об игре',
  BOOK: 'Сага о книгах',
};

export function titleAlreadyMentionsSaga(title: string): boolean {
  return /^\s*сага\b/i.test(title);
}

export function getSagaCategoryPrefix(category: MediaCategory): string {
  return SAGA_CATEGORY_PREFIX[category] ?? 'Сага';
}

export function formatSagaHeading(
  category: MediaCategory,
  title: string,
): {
  eyebrow: string;
  titleText: string;
  fullText: string;
} {
  const cleanTitle = title.trim();
  if (titleAlreadyMentionsSaga(cleanTitle)) {
    return {
      eyebrow: 'Сага',
      titleText: cleanTitle,
      fullText: cleanTitle,
    };
  }
  const eyebrow = getSagaCategoryPrefix(category);
  const quoted = `«${cleanTitle}»`;
  return {
    eyebrow,
    titleText: quoted,
    fullText: `${eyebrow} ${quoted}`,
  };
}
