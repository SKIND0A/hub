import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Palette, RotateCcw, Save, Trash2, UserCircle2, X } from 'lucide-react';
import { api } from '../api/client';
import type { IconType, PublicUser } from '../types/media';
import { USER_COLOR_SWATCHES, USER_ICON_OPTIONS, UserSignatureIcon } from './UserBadge';

interface ProfileModalProps {
  user: PublicUser;
  onClose: () => void;
  onSaved: (updated: PublicUser) => void;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

async function processAvatarFile(file: File): Promise<{ previewUrl: string; base64: string }> {
  const isPng = file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
  const isJpg =
    file.type === 'image/jpeg' ||
    file.name.toLowerCase().endsWith('.jpg') ||
    file.name.toLowerCase().endsWith('.jpeg');

  if (!isPng && !isJpg) {
    throw new Error('Выберите изображение в формате PNG или JPG');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Исходный файл слишком большой (максимум 10 МБ)');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Не удалось прочитать изображение'));
      el.src = objectUrl;
    });

    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const sx = Math.max(0, Math.floor((img.naturalWidth - side) / 2));
    const sy = Math.max(0, Math.floor((img.naturalHeight - side) / 2));

    const targetSize = 256;
    const canvas = document.createElement('canvas');
    canvas.width = targetSize;
    canvas.height = targetSize;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Браузер не поддерживает обработку изображения');
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

    const outMime = isPng ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Не удалось сжать изображение'))),
        outMime,
        0.9,
      );
    });

    const base64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          const commaIdx = reader.result.indexOf(',');
          resolve(commaIdx >= 0 ? reader.result.slice(commaIdx + 1) : reader.result);
        } else {
          reject(new Error('Не удалось закодировать изображение'));
        }
      };
      reader.onerror = () => reject(new Error('Ошибка чтения файла'));
      reader.readAsDataURL(blob);
    });

    const previewUrl = URL.createObjectURL(blob);
    return { previewUrl, base64 };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function ProfileModal({ user, onClose, onSaved }: ProfileModalProps) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [iconType, setIconType] = useState<IconType>(user.iconType);
  const [accentColor, setAccentColor] = useState(user.accentColor);
  const [accentHexInput, setAccentHexInput] = useState(user.accentColor.toUpperCase());

  const [nameColor, setNameColor] = useState<string | null>(user.nameColor);
  const [nameHexInput, setNameHexInput] = useState((user.nameColor || '#38BDF8').toUpperCase());

  const [pendingAvatarBase64, setPendingAvatarBase64] = useState<string | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
      }
    };
  }, [pendingAvatarPreview]);

  const effectiveAvatarUrl = removeAvatar
    ? null
    : pendingAvatarPreview ?? user.avatarUrl;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    try {
      const { previewUrl, base64 } = await processAvatarFile(file);
      if (pendingAvatarPreview) {
        URL.revokeObjectURL(pendingAvatarPreview);
      }
      setPendingAvatarPreview(previewUrl);
      setPendingAvatarBase64(base64);
      setRemoveAvatar(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить файл');
    }
  };

  const handleRemoveAvatar = () => {
    if (pendingAvatarPreview) {
      URL.revokeObjectURL(pendingAvatarPreview);
    }
    setPendingAvatarPreview(null);
    setPendingAvatarBase64(null);
    setRemoveAvatar(true);
  };

  const applyAccentColor = (hex: string) => {
    setAccentColor(hex);
    setAccentHexInput(hex.toUpperCase());
  };

  const applyNameColor = (hex: string) => {
    setNameColor(hex);
    setNameHexInput(hex.toUpperCase());
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim();
    if (cleanName.length < 2 || cleanName.length > 32) {
      setError('Имя должно содержать от 2 до 32 символов');
      return;
    }
    if (!HEX_RE.test(accentColor)) {
      setError('Некорректный HEX-цвет значка');
      return;
    }
    if (nameColor !== null && !HEX_RE.test(nameColor)) {
      setError('Некорректный HEX-цвет имени');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const payload: {
        displayName: string;
        iconType: IconType;
        accentColor: string;
        nameColor: string | null;
        avatarBase64?: string | null;
        removeAvatar?: boolean;
      } = {
        displayName: cleanName,
        iconType,
        accentColor,
        nameColor,
      };
      if (removeAvatar) {
        payload.removeAvatar = true;
      } else if (pendingAvatarBase64) {
        payload.avatarBase64 = pendingAvatarBase64;
      }

      const res = await api.updateProfile(payload);
      onSaved(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось сохранить профиль');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--bg-overlay)] p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Настройки профиля"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-surface flex max-h-[92vh] w-full max-w-[600px] flex-col overflow-hidden bg-[var(--bg-surface-solid)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <UserCircle2 className="h-5 w-5 text-[var(--accent-text)]" />
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-[var(--text-primary)]">
                Мой профиль
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Аватарка, цвет имени и значок по умолчанию во всех таблицах
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть профиль"
            className="kh-btn-secondary flex h-8 w-8 items-center justify-center"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="space-y-5 overflow-y-auto px-6 py-5">
            {error && (
              <div className="rounded-xl border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-xs font-medium text-[var(--danger-text)]">
                {error}
              </div>
            )}

            {/* Live Preview + Avatar Upload */}
            <div className="kh-panel flex flex-wrap items-center justify-between gap-4 p-4">
              <div className="flex items-center gap-3.5">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[var(--border-strong)] bg-[var(--bg-input)]">
                  <UserSignatureIcon
                    iconType={iconType}
                    accentColor={accentColor}
                    avatarUrl={effectiveAvatarUrl}
                    displayName={displayName}
                    size={effectiveAvatarUrl ? 56 : 28}
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className="truncate text-base font-bold text-[var(--text-primary)]"
                      style={nameColor ? { color: nameColor } : undefined}
                    >
                      {displayName.trim() || user.displayName}
                    </span>
                    <span className="font-mono-num text-xs text-[var(--text-muted)]">
                      @{user.username}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2 text-[11px] text-[var(--text-muted)]">
                    <span>В таблице:</span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-score)] px-2 py-0.5 font-mono-num text-xs font-bold text-[var(--text-primary)]">
                      <UserSignatureIcon
                        iconType={iconType}
                        accentColor={accentColor}
                        avatarUrl={effectiveAvatarUrl}
                        displayName={displayName}
                        size={14}
                      />
                      10
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,.png,.jpg,.jpeg"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="kh-btn-secondary inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                >
                  <ImagePlus className="h-3.5 w-3.5 text-[var(--accent-text)]" />
                  {effectiveAvatarUrl ? 'Сменить PNG / JPG' : 'Загрузить PNG / JPG'}
                </button>
                {effectiveAvatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    title="Удалить аватарку и вернуть значок"
                    className="kh-btn-secondary inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium hover:border-[var(--danger-border)] hover:text-[var(--danger-icon)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Убрать
                  </button>
                )}
              </div>
            </div>

            {/* Display Name */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                Имя в таблице
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="kh-input w-full px-3.5 py-2 text-sm"
              />
            </div>

            {/* Name Color — Full Palette */}
            <div className="kh-panel space-y-3 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Palette className="h-4 w-4 text-[var(--accent-text)]" />
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Цвет имени (вся палитра)
                  </span>
                </div>
                {nameColor && (
                  <button
                    type="button"
                    onClick={() => setNameColor(null)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)] transition hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Сбросить на стандартный
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <label className="kh-btn-secondary inline-flex cursor-pointer items-center gap-2 px-2.5 py-1.5 text-xs font-medium">
                  <input
                    type="color"
                    value={nameColor || '#38bdf8'}
                    onChange={(e) => applyNameColor(e.target.value)}
                    aria-label="Выбрать цвет имени из палитры"
                    className="h-5 w-6 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span>Выбрать оттенок</span>
                </label>

                <input
                  type="text"
                  value={nameColor ? nameHexInput : ''}
                  placeholder="По умолчанию"
                  maxLength={7}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setNameHexInput(val);
                    if (val === '') {
                      setNameColor(null);
                    } else if (HEX_RE.test(val)) {
                      setNameColor(val.toLowerCase());
                    }
                  }}
                  className="kh-input w-28 px-2.5 py-1.5 font-mono-num text-xs"
                />

                <span
                  className="ml-auto truncate text-sm font-bold text-[var(--text-primary)]"
                  style={nameColor ? { color: nameColor } : undefined}
                >
                  {displayName.trim() || user.displayName}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                {USER_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Цвет имени ${hex}`}
                    onClick={() => applyNameColor(hex.toLowerCase())}
                    className={`h-5 w-5 rounded-full border-2 transition-transform ${
                      nameColor?.toLowerCase() === hex.toLowerCase()
                        ? 'scale-110 border-[var(--text-primary)]'
                        : 'border-transparent hover:scale-110'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {/* Default Icon & Icon Color */}
            <div className="kh-panel space-y-3 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Значок по умолчанию
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {effectiveAvatarUrl
                    ? 'Используется, если убрать аватарку'
                    : 'Отображается везде вместо аватарки'}
                </span>
              </div>

              <div className="grid grid-cols-8 gap-1.5">
                {USER_ICON_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    title={opt.label}
                    onClick={() => setIconType(opt.value)}
                    className={`flex h-9 items-center justify-center rounded-lg border transition ${
                      iconType === opt.value
                        ? 'border-[var(--accent-border)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-input)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <UserSignatureIcon
                      iconType={opt.value}
                      accentColor={accentColor}
                      size={16}
                    />
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <label className="kh-btn-secondary inline-flex cursor-pointer items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium">
                  <input
                    type="color"
                    value={accentColor}
                    onChange={(e) => applyAccentColor(e.target.value)}
                    aria-label="Выбрать цвет значка из палитры"
                    className="h-4 w-5 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                  <span>Цвет значка</span>
                </label>

                <input
                  type="text"
                  value={accentHexInput}
                  maxLength={7}
                  onChange={(e) => {
                    const val = e.target.value.toUpperCase();
                    setAccentHexInput(val);
                    if (HEX_RE.test(val)) {
                      setAccentColor(val.toLowerCase());
                    }
                  }}
                  className="kh-input w-24 px-2.5 py-1 font-mono-num text-xs"
                />

                <div className="flex flex-wrap items-center gap-1.5">
                  {USER_COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Цвет значка ${hex}`}
                      onClick={() => applyAccentColor(hex.toLowerCase())}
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
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 border-t border-[var(--border-subtle)] px-6 py-3.5">
            <button
              type="button"
              onClick={onClose}
              className="kh-btn-secondary px-4 py-2 text-xs font-semibold"
            >
              Отмена
            </button>
            <button
              type="submit"
              disabled={saving}
              className="kh-btn-primary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Сохранение…' : 'Сохранить профиль'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
