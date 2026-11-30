export type ThemeId = 'cosmos' | 'cinema' | 'paper' | 'emerald';
export type LayoutMode = 'table' | 'grid' | 'compact';
export type NavStyle = 'topbar' | 'sidebar';
export type HeaderStatsMode = 'full' | 'compact' | 'hidden';
export type DensityMode = 'comfortable' | 'compact';

export interface AppearanceSettings {
  theme: ThemeId;
  layout: LayoutMode;
  navStyle: NavStyle;
  headerStats: HeaderStatsMode;
  density: DensityMode;
}

export const DEFAULT_APPEARANCE: AppearanceSettings = {
  theme: 'cosmos',
  layout: 'table',
  navStyle: 'topbar',
  headerStats: 'full',
  density: 'comfortable',
};

export interface ThemePresetMeta {
  id: ThemeId;
  name: string;
  subtitle: string;
  isDark: boolean;
  swatches: {
    canvas: string;
    surface: string;
    accent: string;
    text: string;
  };
}

export const THEME_PRESETS: ThemePresetMeta[] = [
  {
    id: 'cosmos',
    name: 'Космос',
    subtitle: 'Глубокий тёмный и холодный циан',
    isDark: true,
    swatches: {
      canvas: '#0b0e14',
      surface: '#141c28',
      accent: '#67e8f9',
      text: '#edf2f7',
    },
  },
  {
    id: 'cinema',
    name: 'Кинозал',
    subtitle: 'Тёплый бархат, золото и книжная типографика',
    isDark: true,
    swatches: {
      canvas: '#100c0a',
      surface: '#1b1512',
      accent: '#e5a93c',
      text: '#f5efe6',
    },
  },
  {
    id: 'paper',
    name: 'Бумага',
    subtitle: 'Светлая редакционная тема высокого контраста',
    isDark: false,
    swatches: {
      canvas: '#f5f3ee',
      surface: '#ffffff',
      accent: '#1d4ed8',
      text: '#14181f',
    },
  },
  {
    id: 'emerald',
    name: 'Изумруд',
    subtitle: 'Строгий графит, тонкие линии и мятный акцент',
    isDark: true,
    swatches: {
      canvas: '#0b0e0d',
      surface: '#121816',
      accent: '#34d399',
      text: '#ebf5f0',
    },
  },
];

export const LAYOUT_OPTIONS: Array<{
  id: LayoutMode;
  name: string;
  description: string;
}> = [
  {
    id: 'table',
    name: 'Таблица',
    description: 'Классическая матрица оценок всех друзей',
  },
  {
    id: 'grid',
    name: 'Галерея постеров',
    description: 'Крупные обложки с быстрыми оценками',
  },
  {
    id: 'compact',
    name: 'Компактный список',
    description: 'Плотные строки — больше тайтлов на экране',
  },
];

export const NAV_STYLE_OPTIONS: Array<{
  id: NavStyle;
  name: string;
  description: string;
}> = [
  {
    id: 'topbar',
    name: 'Верхняя панель',
    description: 'Горизонтальные вкладки и широкая рабочая область',
  },
  {
    id: 'sidebar',
    name: 'Боковое меню',
    description: 'Навигация по разделам в левой колонке',
  },
];

export const HEADER_STATS_OPTIONS: Array<{
  id: HeaderStatsMode;
  name: string;
  description: string;
}> = [
  {
    id: 'full',
    name: 'Полный',
    description: 'Карточки статистики и большая рулетка',
  },
  {
    id: 'compact',
    name: 'Компактный',
    description: 'Одна аккуратная строка со статистикой и рулеткой',
  },
  {
    id: 'hidden',
    name: 'Скрыть',
    description: 'Максимум места для фильмов и оценок',
  },
];
