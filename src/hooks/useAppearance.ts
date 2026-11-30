import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_APPEARANCE,
  THEME_PRESETS,
  type AppearanceSettings,
  type DensityMode,
  type HeaderStatsMode,
  type LayoutMode,
  type NavStyle,
  type ThemeId,
} from '../types/appearance';

const STORAGE_KEY = 'kinohub_appearance_v1';

const VALID_THEMES = new Set<ThemeId>(['cosmos', 'cinema', 'paper', 'emerald']);
const VALID_LAYOUTS = new Set<LayoutMode>(['table', 'grid', 'compact']);
const VALID_NAVS = new Set<NavStyle>(['topbar', 'sidebar']);
const VALID_STATS = new Set<HeaderStatsMode>(['full', 'compact', 'hidden']);
const VALID_DENSITIES = new Set<DensityMode>(['comfortable', 'compact']);

function loadStoredAppearance(): AppearanceSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_APPEARANCE;
    const parsed = JSON.parse(raw) as Partial<AppearanceSettings>;
    return {
      theme: parsed.theme && VALID_THEMES.has(parsed.theme) ? parsed.theme : DEFAULT_APPEARANCE.theme,
      layout: parsed.layout && VALID_LAYOUTS.has(parsed.layout) ? parsed.layout : DEFAULT_APPEARANCE.layout,
      navStyle: parsed.navStyle && VALID_NAVS.has(parsed.navStyle) ? parsed.navStyle : DEFAULT_APPEARANCE.navStyle,
      headerStats:
        parsed.headerStats && VALID_STATS.has(parsed.headerStats)
          ? parsed.headerStats
          : DEFAULT_APPEARANCE.headerStats,
      density:
        parsed.density && VALID_DENSITIES.has(parsed.density)
          ? parsed.density
          : DEFAULT_APPEARANCE.density,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function applyAppearanceToDocument(settings: AppearanceSettings): void {
  const root = document.documentElement;
  const themeMeta = THEME_PRESETS.find((t) => t.id === settings.theme) ?? THEME_PRESETS[0];

  root.dataset.theme = settings.theme;
  root.dataset.density = settings.density;

  if (themeMeta.isDark) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
}

export function useAppearance() {
  const [settings, setSettings] = useState<AppearanceSettings>(() => loadStoredAppearance());

  useEffect(() => {
    applyAppearanceToDocument(settings);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota / private-mode errors
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppearanceSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_APPEARANCE);
  }, []);

  return {
    settings,
    updateSettings,
    resetSettings,
  };
}
