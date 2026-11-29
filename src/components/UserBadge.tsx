import type { IconType } from '../types/media';

interface UserIconProps {
  iconType: IconType;
  accentColor: string;
  size?: number;
  className?: string;
}

export function UserSignatureIcon({
  iconType,
  accentColor,
  size = 15,
  className = '',
}: UserIconProps) {
  if (iconType === 'green_check_box' || iconType === 'blue_check_box') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 18 18"
        fill="none"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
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
      </svg>
    );
  }

  if (iconType === 'green_check') {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 18 18"
        fill="none"
        className={`shrink-0 ${className}`}
        aria-hidden="true"
      >
        <path
          d="M3.5 9.5L7.3 13.3L14.8 5.2"
          stroke={accentColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  // green_star (snowflake / 6-point asterisk)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <path
        d="M9 2.5V15.5M3.3 5.8L14.7 12.2M14.7 5.8L3.3 12.2"
        stroke={accentColor}
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  );
}
