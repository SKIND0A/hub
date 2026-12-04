import { useEffect, useState } from 'react';
import { Check, KeyRound, RotateCcw, Trash2, UserPlus, X } from 'lucide-react';
import { api } from '../api/client';
import type { IconType, PublicUser } from '../types/media';
import { USER_COLOR_SWATCHES, USER_ICON_OPTIONS, UserSignatureIcon } from './UserBadge';

interface ManageUsersModalProps {
  users: PublicUser[];
  onClose: () => void;
  onUpdated: () => void;
}

export function ManageUsersModal({
  users,
  onClose,
  onUpdated,
}: ManageUsersModalProps) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [iconType, setIconType] = useState<IconType>('green_check_box');
  const [accentColor, setAccentColor] = useState('#38bdf8');
  const [nameColor, setNameColor] = useState<string | null>(null);

  const [editingPassId, setEditingPassId] = useState<string | null>(null);
  const [newPassValue, setNewPassValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.adminCreateUser({
        username: username.trim().replace(/^@+/, ''),
        displayName: displayName.trim(),
        password,
        iconType,
        accentColor,
        nameColor,
      });
      setUsername('');
      setDisplayName('');
      setPassword('');
      setNameColor(null);
      setSuccessMsg('Участник добавлен');
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать участника');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePassword = async (userId: string) => {
    if (newPassValue.length < 4) {
      setError('Пароль должен содержать минимум 4 символа');
      return;
    }
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.adminSetPassword(userId, newPassValue);
      setEditingPassId(null);
      setNewPassValue('');
      setSuccessMsg('Пароль обновлён');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось обновить пароль');
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (userId: string) => {
    setBusy(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await api.adminDeleteUser(userId);
      setConfirmDeleteId(null);
      setSuccessMsg('Аккаунт удалён');
      onUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить аккаунт');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Управление аккаунтами"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-surface flex max-h-[92vh] w-full max-w-[660px] flex-col overflow-hidden bg-[var(--bg-surface-solid)] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
              Аккаунты клуба
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Назначайте ники, пароли, иконки и цвета участникам вручную
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="kh-btn-secondary flex h-8 w-8 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-6 overflow-y-auto px-6 py-5">
          {error && (
            <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-text)]">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="rounded-xl border border-[var(--success-border)] bg-[var(--success-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--success-text)]">
              {successMsg}
            </div>
          )}

          {/* Existing Users & Password Assignment */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold text-[var(--text-secondary)]">
              Текущие участники ({users.length})
            </h3>
            <div className="space-y-2">
              {users.map((u) => {
                const isAdmin = u.username.toLowerCase() === 'serega';
                const isEditingPass = editingPassId === u.id;
                const isConfirmDelete = confirmDeleteId === u.id;

                return (
                  <div key={u.id} className="kh-panel px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <UserSignatureIcon
                          iconType={u.iconType}
                          accentColor={u.accentColor}
                          avatarUrl={u.avatarUrl}
                          displayName={u.displayName}
                          size={20}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="truncate text-sm font-semibold text-[var(--text-primary)]"
                              style={u.nameColor ? { color: u.nameColor } : undefined}
                            >
                              {u.displayName}
                            </span>
                            <span className="font-mono-num text-xs text-[var(--text-muted)]">
                              @{u.username}
                            </span>
                            {isAdmin && (
                              <span className="text-[11px] font-medium text-[var(--accent-text)]">
                                · админ
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPassId(isEditingPass ? null : u.id);
                            setNewPassValue('');
                            setError(null);
                          }}
                          className="kh-btn-secondary inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Пароль
                        </button>

                        {!isAdmin &&
                          (isConfirmDelete ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() => void handleDelete(u.id)}
                                aria-label="Подтвердить удаление"
                                className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] p-1.5 text-[var(--danger-text)] hover:brightness-110"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                aria-label="Отменить удаление"
                                className="kh-btn-secondary p-1.5"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(u.id)}
                              aria-label={`Удалить ${u.displayName}`}
                              className="kh-btn-secondary p-1.5 hover:border-[var(--danger-border)] hover:text-[var(--danger-icon)]"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ))}
                      </div>
                    </div>

                    {isEditingPass && (
                      <div className="mt-3 flex items-center gap-2 border-t border-[var(--border-divider)] pt-2.5">
                        <input
                          type="password"
                          value={newPassValue}
                          onChange={(e) => setNewPassValue(e.target.value)}
                          placeholder="Новый пароль (от 4 символов)"
                          className="kh-input flex-1 px-3 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSavePassword(u.id)}
                          className="kh-btn-primary px-3 py-1.5 text-xs font-bold disabled:opacity-60 whitespace-nowrap"
                        >
                          Сохранить
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Add New Member Form */}
          <form onSubmit={handleCreate} className="kh-panel space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                <UserPlus className="h-4 w-4 text-[var(--accent-text)]" />
                Добавить нового участника
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1 text-xs font-semibold">
                <UserSignatureIcon iconType={iconType} accentColor={accentColor} size={15} />
                <span
                  className="text-[var(--text-primary)]"
                  style={nameColor ? { color: nameColor } : undefined}
                >
                  {displayName.trim() || 'Саша'}
                </span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">
                  Ник (логин)
                </label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="alex"
                  className="kh-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">
                  Имя в таблице
                </label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Саша"
                  className="kh-input w-full px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-[var(--text-muted)]">
                  Пароль
                </label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Назначьте пароль"
                  className="kh-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            {/* Default Icon Picker (16 icons) */}
            <div className="space-y-2">
              <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                Значок по умолчанию
              </span>
              <div className="grid grid-cols-8 gap-1.5">
                {USER_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.label}
                    onClick={() => setIconType(opt.value)}
                    className={`flex h-8 items-center justify-center rounded-lg border transition ${
                      iconType === opt.value
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-input)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <UserSignatureIcon
                      iconType={opt.value}
                      accentColor={accentColor}
                      size={15}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Icon Color Palette */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  Цвет значка
                </span>
                <label className="kh-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-2 py-1 text-[11px] font-medium">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => setAccentColor(e.target.value)}
                    aria-label="Свой цвет значка"
                    className="h-4 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span>Палитра</span>
                </label>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {USER_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Цвет значка ${hex}`}
                    onClick={() => setAccentColor(hex.toLowerCase())}
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      accentColor.toLowerCase() === hex.toLowerCase()
                        ? 'scale-110 border-[var(--text-primary)]'
                        : 'border-transparent hover:scale-110'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {/* Name Color Palette */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-divider)] pt-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                  Цвет имени:
                </span>
                <label className="kh-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-2 py-1 text-[11px] font-medium">
                  <input
                    type="color"
                    value={nameColor || '#38bdf8'}
                    onChange={(e) => setNameColor(e.target.value)}
                    aria-label="Выбрать цвет имени"
                    className="h-4 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span>{nameColor ? nameColor.toUpperCase() : 'Выбрать'}</span>
                </label>
                {nameColor && (
                  <button
                    type="button"
                    onClick={() => setNameColor(null)}
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Стандартный
                  </button>
                )}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="kh-btn-primary px-4 py-2 text-xs font-bold disabled:opacity-60"
              >
                Создать аккаунт
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
