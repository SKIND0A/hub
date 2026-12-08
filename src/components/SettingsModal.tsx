import { useEffect, useState } from 'react';
import {
  Check,
  Database,
  Download,
  HardDrive,
  LayoutGrid,
  List,
  Loader2,
  PanelLeft,
  PanelTop,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import { api, type DatabaseBackupInfo } from '../api/client';
import {
  DEFAULT_APPEARANCE,
  HEADER_STATS_OPTIONS,
  LAYOUT_OPTIONS,
  NAV_STYLE_OPTIONS,
  THEME_PRESETS,
  type AppearanceSettings,
  type LayoutMode,
  type NavStyle,
} from '../types/appearance';

interface SettingsModalProps {
  settings: AppearanceSettings;
  isAdmin?: boolean;
  onChange: (patch: Partial<AppearanceSettings>) => void;
  onReset: () => void;
  onClose: () => void;
}

const LAYOUT_ICONS: Record<LayoutMode, typeof Table2> = {
  table: Table2,
  grid: LayoutGrid,
  compact: List,
};

const NAV_ICONS: Record<NavStyle, typeof PanelTop> = {
  topbar: PanelTop,
  sidebar: PanelLeft,
};

export function SettingsModal({
  settings,
  isAdmin = false,
  onChange,
  onReset,
  onClose,
}: SettingsModalProps) {
  const [downloadingDb, setDownloadingDb] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [loadingBackups, setLoadingBackups] = useState(false);
  const [backups, setBackups] = useState<DatabaseBackupInfo[]>([]);
  const [busyBackupName, setBusyBackupName] = useState<string | null>(null);
  const [dbError, setDbError] = useState<string | null>(null);
  const [dbSuccess, setDbSuccess] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    if (!isAdmin) return;
    let cancelled = false;
    setLoadingBackups(true);
    api
      .adminListBackups()
      .then((res) => {
        if (!cancelled) setBackups(res.backups ?? []);
      })
      .catch(() => {
        // Ignore initial backup list error
      })
      .finally(() => {
        if (!cancelled) setLoadingBackups(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  const handleDownloadDatabase = async () => {
    setDownloadingDb(true);
    setDbError(null);
    setDbSuccess(null);
    try {
      await api.adminDownloadDatabase();
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Ошибка скачивания базы');
    } finally {
      setDownloadingDb(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setDbError(null);
    setDbSuccess(null);
    try {
      const res = await api.adminCreateBackup();
      setBackups(res.backups ?? []);
      setDbSuccess('Бэкап базы создан и сохранён в data/backups');
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Не удалось создать бэкап');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleDownloadBackup = async (name: string) => {
    setBusyBackupName(name);
    setDbError(null);
    try {
      await api.adminDownloadBackup(name);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Не удалось скачать бэкап');
    } finally {
      setBusyBackupName(null);
    }
  };

  const handleDeleteBackup = async (name: string) => {
    setBusyBackupName(name);
    setDbError(null);
    setDbSuccess(null);
    try {
      const res = await api.adminDeleteBackup(name);
      setBackups(res.backups ?? []);
    } catch (err) {
      setDbError(err instanceof Error ? err.message : 'Не удалось удалить бэкап');
    } finally {
      setBusyBackupName(null);
    }
  };

  const formatBytes = (bytes: number): string => {
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
    return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
  };

  const formatBackupDate = (iso: string): string => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const isDefault =
    settings.theme === DEFAULT_APPEARANCE.theme &&
    settings.layout === DEFAULT_APPEARANCE.layout &&
    settings.navStyle === DEFAULT_APPEARANCE.navStyle &&
    settings.headerStats === DEFAULT_APPEARANCE.headerStats &&
    settings.density === DEFAULT_APPEARANCE.density;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Настройки стиля и интерфейса"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-[460px] flex-col border-l border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] shadow-2xl">
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                Стиль и интерфейс
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Изменения применяются сразу в реальном времени
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть настройки"
            className="kh-btn-secondary flex h-8 w-8 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {/* 1. Theme Presets */}
          <section>
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Визуальная тема
              </h3>
              <span className="text-[11px] text-[var(--text-faint)]">
                {THEME_PRESETS.find((t) => t.id === settings.theme)?.name}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {THEME_PRESETS.map((preset) => {
                const active = settings.theme === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onChange({ theme: preset.id })}
                    className={`group flex flex-col overflow-hidden rounded-xl border text-left transition ${
                      active
                        ? 'border-[var(--accent)] ring-2 ring-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {/* Live Mini Wireframe Preview */}
                    <div
                      className="relative h-[74px] w-full p-2.5"
                      style={{ backgroundColor: preset.swatches.canvas }}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="h-2 w-8 rounded-full"
                            style={{ backgroundColor: preset.swatches.text, opacity: 0.85 }}
                          />
                          <span
                            className="h-1.5 w-4 rounded-full"
                            style={{ backgroundColor: preset.swatches.text, opacity: 0.3 }}
                          />
                        </div>
                        <span
                          className="h-2.5 w-6 rounded-sm"
                          style={{ backgroundColor: preset.swatches.accent }}
                        />
                      </div>

                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        <div
                          className="h-8 rounded-md border p-1.5"
                          style={{
                            backgroundColor: preset.swatches.surface,
                            borderColor: `${preset.swatches.text}1f`,
                          }}
                        >
                          <div
                            className="h-1.5 w-5 rounded-full"
                            style={{ backgroundColor: preset.swatches.accent, opacity: 0.8 }}
                          />
                          <div
                            className="mt-1.5 h-1.5 w-full rounded-full"
                            style={{ backgroundColor: preset.swatches.text, opacity: 0.25 }}
                          />
                        </div>
                        <div
                          className="col-span-2 h-8 rounded-md border p-1.5"
                          style={{
                            backgroundColor: preset.swatches.surface,
                            borderColor: `${preset.swatches.text}1f`,
                          }}
                        >
                          <div
                            className="h-1.5 w-12 rounded-full"
                            style={{ backgroundColor: preset.swatches.text, opacity: 0.65 }}
                          />
                          <div className="mt-1.5 flex gap-1">
                            <span
                              className="h-1.5 w-4 rounded-full"
                              style={{ backgroundColor: preset.swatches.accent }}
                            />
                            <span
                              className="h-1.5 w-6 rounded-full"
                              style={{ backgroundColor: preset.swatches.text, opacity: 0.22 }}
                            />
                          </div>
                        </div>
                      </div>

                      {active && (
                        <span
                          className="absolute bottom-2 right-2 flex h-5 w-5 items-center justify-center rounded-full shadow"
                          style={{
                            backgroundColor: preset.swatches.accent,
                            color: preset.isDark ? '#0b0e14' : '#ffffff',
                          }}
                        >
                          <Check className="h-3 w-3 stroke-[3]" />
                        </span>
                      )}
                    </div>

                    <div className="flex-1 bg-[var(--bg-subtle)] px-3 py-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {preset.name}
                        </span>
                        <span className="text-[10px] font-medium text-[var(--text-faint)]">
                          {preset.isDark ? 'Тёмная' : 'Светлая'}
                        </span>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--text-muted)]">
                        {preset.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Catalog Layout */}
          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Отображение каталога
            </h3>
            <div className="space-y-2">
              {LAYOUT_OPTIONS.map((opt) => {
                const Icon = LAYOUT_ICONS[opt.id];
                const active = settings.layout === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ layout: opt.id })}
                    className={`flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left transition ${
                      active
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
                        active
                          ? 'border-[var(--accent-border)] bg-[var(--bg-surface-solid)] text-[var(--accent-text)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-input)] text-[var(--text-muted)]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[var(--text-primary)]">
                        {opt.name}
                      </div>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                        {opt.description}
                      </p>
                    </div>
                    {active && (
                      <Check className="h-4 w-4 shrink-0 text-[var(--accent-text)]" />
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Navigation Architecture */}
          <section>
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Навигация
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {NAV_STYLE_OPTIONS.map((opt) => {
                const Icon = NAV_ICONS[opt.id];
                const active = settings.navStyle === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ navStyle: opt.id })}
                    className={`flex flex-col rounded-xl border p-3 text-left transition ${
                      active
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon
                        className={`h-4 w-4 ${
                          active ? 'text-[var(--accent-text)]' : 'text-[var(--text-muted)]'
                        }`}
                      />
                      {active && <Check className="h-3.5 w-3.5 text-[var(--accent-text)]" />}
                    </div>
                    <span className="mt-2 text-xs font-bold text-[var(--text-primary)]">
                      {opt.name}
                    </span>
                    <span className="mt-0.5 text-[11px] leading-snug text-[var(--text-muted)]">
                      {opt.description}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Top Widgets Mode */}
          <section>
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Статистика и рулетка сверху
            </h3>
            <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
              {HEADER_STATS_OPTIONS.map((opt) => {
                const active = settings.headerStats === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ headerStats: opt.id })}
                    className={`rounded-lg px-2.5 py-2 text-center text-xs font-semibold transition ${
                      active
                        ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--accent-border)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.name}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
              {HEADER_STATS_OPTIONS.find((o) => o.id === settings.headerStats)?.description}
            </p>
          </section>

          {/* 5. Density */}
          <section>
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Плотность отступов
            </h3>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1">
              {(
                [
                  { id: 'comfortable', label: 'Комфортная' },
                  { id: 'compact', label: 'Плотная' },
                ] as const
              ).map((opt) => {
                const active = settings.density === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChange({ density: opt.id })}
                    className={`rounded-lg px-3 py-2 text-center text-xs font-semibold transition ${
                      active
                        ? 'bg-[var(--bg-surface-solid)] text-[var(--text-primary)] shadow-sm ring-1 ring-[var(--accent-border)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 6. Database Export & Backups (Admin Only) */}
          {isAdmin && (
            <section className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-4 space-y-3.5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent-text)]">
                  <Database className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                    База данных и бэкапы
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-muted)]">
                    Автобэкапы создаются каждые 6 часов в{' '}
                    <span className="font-mono-num">data/backups</span> (хранятся последние 20
                    копий). Можно также создать копию вручную или скачать текущую базу.
                  </p>

                  {dbError && (
                    <p className="mt-2 text-[11px] font-medium text-[var(--danger-text)]">
                      {dbError}
                    </p>
                  )}
                  {dbSuccess && (
                    <p className="mt-2 text-[11px] font-medium text-[var(--success-text)]">
                      {dbSuccess}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={creatingBackup}
                      onClick={() => void handleCreateBackup()}
                      className="kh-btn-accent inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                    >
                      {creatingBackup ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Plus className="h-3.5 w-3.5" />
                      )}
                      {creatingBackup ? 'Создаю...' : 'Создать бэкап'}
                    </button>

                    <button
                      type="button"
                      disabled={downloadingDb}
                      onClick={() => void handleDownloadDatabase()}
                      className="kh-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                    >
                      {downloadingDb ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Download className="h-3.5 w-3.5" />
                      )}
                      {downloadingDb ? 'Собираю...' : 'Скачать sqlite.db'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Stored Server Backups List */}
              <div className="border-t border-[var(--border-divider)] pt-3">
                <div className="mb-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[var(--text-secondary)]">
                    <HardDrive className="h-3.5 w-3.5" />
                    Сохранённые копии ({backups.length})
                  </span>
                  {loadingBackups && <Loader2 className="h-3 w-3 animate-spin" />}
                </div>

                {backups.length === 0 ? (
                  <p className="text-[11px] text-[var(--text-faint)]">
                    Копий пока нет — нажмите «Создать бэкап» или дождитесь автобэкапа.
                  </p>
                ) : (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                    {backups.map((b) => {
                      const isAuto = b.name.includes('-auto');
                      const isBusy = busyBackupName === b.name;
                      return (
                        <div
                          key={b.name}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-solid)] px-2.5 py-1.5"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-mono-num text-[11px] font-semibold text-[var(--text-primary)]">
                                {formatBackupDate(b.createdAt)}
                              </span>
                              <span className="text-[10px] font-medium text-[var(--accent-text)]">
                                {isAuto ? '· авто' : '· вручную'}
                              </span>
                            </div>
                            <p className="truncate font-mono-num text-[10px] text-[var(--text-muted)]">
                              {formatBytes(b.sizeBytes)} · {b.name}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDownloadBackup(b.name)}
                              title={`Скачать ${b.name}`}
                              aria-label={`Скачать ${b.name}`}
                              className="kh-btn-secondary flex h-7 w-7 items-center justify-center disabled:opacity-50"
                            >
                              {isBusy ? (
                                <Loader2 className="h-3 w-3 animate-spin" />
                              ) : (
                                <Download className="h-3 w-3" />
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleDeleteBackup(b.name)}
                              title={`Удалить ${b.name}`}
                              aria-label={`Удалить ${b.name}`}
                              className="kh-btn-secondary flex h-7 w-7 items-center justify-center hover:border-[var(--danger-border)] hover:text-[var(--danger-icon)] disabled:opacity-50"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-6 py-4">
          <button
            type="button"
            disabled={isDefault}
            onClick={onReset}
            className="kh-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold disabled:opacity-40 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Сбросить
          </button>

          <button
            type="button"
            onClick={onClose}
            className="kh-btn-primary px-5 py-2 text-xs font-bold whitespace-nowrap"
          >
            Готово
          </button>
        </div>
      </div>
    </div>
  );
}
