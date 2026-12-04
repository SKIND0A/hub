import { useEffect, useState } from 'react';
import type { IconType } from '../types/media';

export const USER_ICON_OPTIONS: Array<{ value: IconType; label: string }> = [
  { value: 'green_check_box', label: 'Квадрат с галочкой' },
  { value: 'blue_check_box', label: 'Круг с галочкой' },
  { value: 'green_check', label: 'Галочка' },
  { value: 'green_star', label: 'Звёздочка' },
  { value: 'crown', label: 'Корона' },
  { value: 'flame', label: 'Пламя' },
  { value: 'bolt', label: 'Молния' },
  { value: 'heart', label: 'Сердце' },
  { value: 'diamond', label: 'Кристалл' },
  { value: 'shield', label: 'Щит' },
  { value: 'moon', label: 'Полумесяц' },
  { value: 'sun', label: 'Солнце' },
  { value: 'gamepad', label: 'Геймпад' },
  { value: 'film', label: 'Киноплёнка' },
  { value: 'music', label: 'Музыка' },
  { value: 'rocket', label: 'Ракета' },
];

export const USER_COLOR_SWATCHES: string[] = [
  '#22C55E',
  '#10B981',
  '#14B8A6',
  '#06B6D4',
  '#38BDF8',
  '#3B82F6',
  '#6366F1',
  '#8B5CF6',
  '#A855F7',
  '#EC4899',
  '#FB7185',
  '#EF4444',
  '#F97316',
  '#F59E0B',
  '#EAB308',
  '#84CC16',
];

export function isSafeAvatarUrl(url?: string | null): url is string {
  if (!url) return false;
  return url.startsWith('/api/users/') || url.startsWith('blob:');
}

interface UserIconProps {
  iconType: IconType;
  accentColor: string;
  avatarUrl?: string | null;
  displayName?: string;
  size?: number;
  className?: string;
}

export function UserSignatureIcon({
  iconType,
  accentColor,
  avatarUrl,
  displayName,
  size = 15,
  className = '',
}: UserIconProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  if (isSafeAvatarUrl(avatarUrl) && !imgFailed) {
    const avatarSize = size < 15 ? 16 : size;
    return (
      <img
        src={avatarUrl}
        alt={displayName ? `Аватар ${displayName}` : ''}
        width={avatarSize}
        height={avatarSize}
        loading="lazy"
        onError={() => setImgFailed(true)}
        style={{ width: avatarSize, height: avatarSize }}
        className={`shrink-0 rounded-full object-cover ring-1 ring-white/20 ${className}`}
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      {iconType === 'green_check_box' && (
        <>
          <rect
            x="1.75"
            y="1.75"
            width="14.5"
            height="14.5"
            rx="3.5"
            stroke={accentColor}
            strokeWidth="1.8"
            fill={`${accentColor}1f`}
          />
          <path
            d="M5.4 9.2L7.9 11.7L12.8 6.5"
            stroke={accentColor}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {iconType === 'blue_check_box' && (
        <>
          <circle
            cx="9"
            cy="9"
            r="7.2"
            stroke={accentColor}
            strokeWidth="1.8"
            fill={`${accentColor}24`}
          />
          <path
            d="M5.6 9.3L8 11.7L12.6 6.6"
            stroke={accentColor}
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}

      {iconType === 'green_check' && (
        <path
          d="M3.5 9.5L7.3 13.3L14.8 5.2"
          stroke={accentColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {iconType === 'green_star' && (
        <path
          d="M9 2.5V15.5M3.3 5.8L14.7 12.2M14.7 5.8L3.3 12.2"
          stroke={accentColor}
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      )}

      {iconType === 'crown' && (
        <path
          d="M2.5 13.5L3.8 5.8L7 8.8L9 4.5L11 8.8L14.2 5.8L15.5 13.5H2.5Z"
          stroke={accentColor}
          strokeWidth="1.7"
          strokeLinejoin="round"
          fill={`${accentColor}28`}
        />
      )}

      {iconType === 'flame' && (
        <path
          d="M9.6 2.2C9.6 2.2 13.8 5.3 13.8 9.6C13.8 12.6 11.7 15.2 9 15.2C6.3 15.2 4.2 13 4.2 10.2C4.2 8.2 5.4 6.5 6.4 5.5C6.4 7.2 7.4 8 7.4 8C7.4 5.5 9.6 2.2 9.6 2.2Z"
          stroke={accentColor}
          strokeWidth="1.7"
          strokeLinejoin="round"
          fill={`${accentColor}28`}
        />
      )}

      {iconType === 'bolt' && (
        <path
          d="M10.2 2L4.2 10H8.8L7.8 16L13.8 8H9.2L10.2 2Z"
          stroke={accentColor}
          strokeWidth="1.7"
          strokeLinejoin="round"
          fill={`${accentColor}28`}
        />
      )}

      {iconType === 'heart' && (
        <path
          d="M9 14.8C9 14.8 3 11.1 3 6.8C3 4.8 4.5 3.4 6.3 3.4C7.5 3.4 8.4 4.1 9 5C9.6 4.1 10.5 3.4 11.7 3.4C13.5 3.4 15 4.8 15 6.8C15 11.1 9 14.8 9 14.8Z"
          stroke={accentColor}
          strokeWidth="1.7"
          strokeLinejoin="round"
          fill={`${accentColor}2b`}
        />
      )}

      {iconType === 'diamond' && (
        <path
          d="M9 2.2L15 9L9 15.8L3 9L9 2.2Z"
          stroke={accentColor}
          strokeWidth="1.7"
          strokeLinejoin="round"
          fill={`${accentColor}28`}
        />
      )}

      {iconType === 'shield' && (
        <path
          d="M9 2.2L14.5 4.4V8.8C14.5 12.2 12.1 14.7 9 15.8C5.9 14.7 3.5 12.2 3.5 8.8V4.4L9 2.2Z"
          stroke={accentColor}
          strokeWidth="1.7"
          strokeLinejoin="round"
          fill={`${accentColor}24`}
        />
      )}

      {iconType === 'moon' && (
        <path
          d="M13.8 11.6A5.6 5.6 0 0 1 6.4 4.2A5.8 5.8 0 1 0 13.8 11.6Z"
          stroke={accentColor}
          strokeWidth="1.7"
          strokeLinejoin="round"
          fill={`${accentColor}28`}
        />
      )}

      {iconType === 'sun' && (
        <>
          <circle
            cx="9"
            cy="9"
            r="3.2"
            stroke={accentColor}
            strokeWidth="1.7"
            fill={`${accentColor}2c`}
          />
          <path
            d="M9 2.2V3.8M9 14.2V15.8M2.2 9H3.8M14.2 9H15.8M4.2 4.2L5.3 5.3M12.7 12.7L13.8 13.8M13.8 4.2L12.7 5.3M5.3 12.7L4.2 13.8"
            stroke={accentColor}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </>
      )}

      {iconType === 'gamepad' && (
        <>
          <rect
            x="2.2"
            y="5.2"
            width="13.6"
            height="8.4"
            rx="4"
            stroke={accentColor}
            strokeWidth="1.65"
            fill={`${accentColor}22`}
          />
          <path
            d="M6.2 7.8V11M4.6 9.4H7.8"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeLinecap="round"
          />
          <circle cx="11.6" cy="8.5" r="0.9" fill={accentColor} />
          <circle cx="13.2" cy="10.2" r="0.9" fill={accentColor} />
        </>
      )}

      {iconType === 'film' && (
        <>
          <rect
            x="2.4"
            y="3.2"
            width="13.2"
            height="11.6"
            rx="2"
            stroke={accentColor}
            strokeWidth="1.65"
            fill={`${accentColor}20`}
          />
          <path
            d="M5.6 3.5V14.5M12.4 3.5V14.5M2.6 7H5.5M2.6 11H5.5M12.5 7H15.4M12.5 11H15.4"
            stroke={accentColor}
            strokeWidth="1.4"
          />
        </>
      )}

      {iconType === 'music' && (
        <>
          <path
            d="M7.2 13V4.8L14.2 3.4V11.6"
            stroke={accentColor}
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="5.4" cy="13.2" r="2" stroke={accentColor} strokeWidth="1.6" fill={`${accentColor}2a`} />
          <circle cx="12.4" cy="11.8" r="2" stroke={accentColor} strokeWidth="1.6" fill={`${accentColor}2a`} />
        </>
      )}

      {iconType === 'rocket' && (
        <>
          <path
            d="M10.5 2.5C12.8 3.2 14.8 5.2 15.2 7.8L10.2 12.8L5.2 7.8L10.5 2.5Z"
            stroke={accentColor}
            strokeWidth="1.65"
            strokeLinejoin="round"
            fill={`${accentColor}26`}
          />
          <path
            d="M5.2 7.8L2.8 8.6L4.6 10.6M10.2 12.8L9.4 15.2L7.4 13.4M3.5 14.5L6.2 11.8"
            stroke={accentColor}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      )}
    </svg>
  );
}
