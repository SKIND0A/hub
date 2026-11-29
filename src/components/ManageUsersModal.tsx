import { useEffect, useState } from 'react';
import { Check, KeyRound, Trash2, UserPlus, X } from 'lucide-react';
import { api } from '../api/client';
import type { IconType, PublicUser } from '../types/media';
import { UserSignatureIcon } from './UserBadge';

interface ManageUsersModalProps {
  users: PublicUser[];
  onClose: () => void;
  onUpdated: () => void;
}

const ICON_OPTIONS: Array<{ value: IconType; label: string }> = [
  { value: 'green_check_box', label: 'Квадрат с галочкой' },
  { value: 'blue_check_box', label: 'Синий квадрат' },
  { value: 'green_check', label: 'Галочка' },
  { value: 'green_star', label: 'Звёздочка' },
];

const COLOR_SWATCHES = [
  '#22C55E',
  '#3B82F6',
  '#10B981',
  '#4ADE80',
  '#38BDF8',
  '#F59E0B',
  '#A78BFA',
  '#FB7185',
];

export function ManageUsersModal({
  users,
  onClose,
  onUpdated,
}: ManageUsersModalProps) {
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [iconType, setIconType] = useState<IconType>('green_check_box');
  const [accentColor, setAccentColor] = useState('#38BDF8');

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
      });
      setUsername('');
      setDisplayName('');
      setPassword('');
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Управление аккаунтами"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-surface flex max-h-[90vh] w-full max-w-[620px] flex-col overflow-hidden rounded-2xl shadow-2xl shadow-black/80">
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div>
            <h2 className="text-lg font-extrabold tracking-tight text-white">
              Аккаунты клуба
            </h2>
            <p className="text-xs text-slate-400">
              Назначайте ники и пароли участникам вручную
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-slate-400 transition hover:border-white/25 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5 space-y-6">
          {error && (
            <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200">
              {error}
            </div>
          )}
          {successMsg && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-medium text-emerald-200">
              {successMsg}
            </div>
          )}

          {/* Existing Users & Password Assignment */}
          <div>
            <h3 className="mb-2.5 text-xs font-semibold text-slate-300">
              Текущие участники ({users.length})
            </h3>
            <div className="space-y-2">
              {users.map((u) => {
                const isAdmin = u.username.toLowerCase() === 'serega';
                const isEditingPass = editingPassId === u.id;
                const isConfirmDelete = confirmDeleteId === u.id;

                return (
                  <div
                    key={u.id}
                    className="rounded-xl border border-white/10 bg-[#0b1018]/80 px-3.5 py-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <UserSignatureIcon
                          iconType={u.iconType}
                          accentColor={u.accentColor}
                          size={16}
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate text-sm font-semibold text-white">
                              {u.displayName}
                            </span>
                            <span className="font-mono-num text-xs text-slate-400">
                              @{u.username}
                            </span>
                            {isAdmin && (
                              <span className="text-[11px] font-medium text-cyan-300">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200 whitespace-nowrap"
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
                                className="rounded-lg border border-rose-400/50 bg-rose-500/20 p-1.5 text-rose-200 hover:bg-rose-500/35"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                aria-label="Отменить удаление"
                                className="rounded-lg border border-white/10 bg-white/[0.04] p-1.5 text-slate-400 hover:text-white"
                              >
                                <X className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(u.id)}
                              aria-label={`Удалить ${u.displayName}`}
                              className="rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-slate-400 transition hover:border-rose-400/40 hover:text-rose-300"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          ))}
                      </div>
                    </div>

                    {isEditingPass && (
                      <div className="mt-3 flex items-center gap-2 border-t border-white/8 pt-2.5">
                        <input
                          type="password"
                          value={newPassValue}
                          onChange={(e) => setNewPassValue(e.target.value)}
                          placeholder="Новый пароль (от 4 символов)"
                          className="flex-1 rounded-lg border border-white/10 bg-[#0d1118] px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleSavePassword(u.id)}
                          className="rounded-lg bg-cyan-300 px-3 py-1.5 text-xs font-bold text-[#07131a] transition hover:bg-cyan-200 disabled:opacity-60 whitespace-nowrap"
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
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3.5"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <UserPlus className="h-4 w-4 text-cyan-300" />
              Добавить нового участника
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Ник (логин)</label>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="alex"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Имя в таблице</label>
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Саша"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Пароль</label>
                <input
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Назначьте пароль"
                  className="w-full rounded-xl border border-white/10 bg-[#0d1118] px-3 py-2 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400/60"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                {ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.label}
                    onClick={() => setIconType(opt.value)}
                    className={`flex h-8 w-8 items-center justify-center rounded-lg border transition ${
                      iconType === opt.value
                        ? 'border-cyan-400/60 bg-cyan-400/15'
                        : 'border-white/10 bg-[#0d1118] hover:border-white/25'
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

              <div className="flex items-center gap-1.5">
                {COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Цвет ${hex}`}
                    onClick={() => setAccentColor(hex)}
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      accentColor === hex
                        ? 'scale-110 border-white'
                        : 'border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                disabled={busy}
                className="rounded-xl bg-cyan-300 px-4 py-2 text-xs font-bold text-[#07131a] transition hover:bg-cyan-200 disabled:opacity-60"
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
