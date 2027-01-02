import React from 'react';
import {
  Bookmark,
  Briefcase,
  Cake,
  CalendarHeart,
  Coffee,
  Gift,
  Heart,
  Leaf,
  Moon,
  PartyPopper,
  Pin,
  Star,
  Users,
} from 'lucide-react';

export interface EventAccentIconOption {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number; className?: string; 'aria-hidden'?: boolean }>;
}

export const EVENT_ICON_PREFIX = 'icon:';

export const EVENT_ACCENT_ICONS: EventAccentIconOption[] = [
  { id: 'icon:pin', label: 'Pin', icon: Pin },
  { id: 'icon:star', label: 'Bintang', icon: Star },
  { id: 'icon:heart', label: 'Hati', icon: Heart },
  { id: 'icon:moon', label: 'Bulan', icon: Moon },
  { id: 'icon:briefcase', label: 'Kerja', icon: Briefcase },
  { id: 'icon:users', label: 'Keluarga', icon: Users },
  { id: 'icon:cake', label: 'Ulang tahun', icon: Cake },
  { id: 'icon:party', label: 'Perayaan', icon: PartyPopper },
  { id: 'icon:gift', label: 'Hadiah', icon: Gift },
  { id: 'icon:coffee', label: 'Santai', icon: Coffee },
  { id: 'icon:leaf', label: 'Alam', icon: Leaf },
  { id: 'icon:bookmark', label: 'Tanda', icon: Bookmark },
  { id: 'icon:calendar-heart', label: 'Spesial', icon: CalendarHeart },
];

const ICON_MAP = new Map<string, EventAccentIconOption['icon']>(
  EVENT_ACCENT_ICONS.map((item) => [item.id, item.icon])
);

export function isVectorAccentToken(value?: string | null): boolean {
  return Boolean(value && value.startsWith(EVENT_ICON_PREFIX));
}

/**
 * Returns text prefix safe for plain-text surfaces (ICS, share text, search).
 * Legacy emoji strings are preserved verbatim; vector tokens (`icon:*`) return empty string.
 */
export function getPlainEmojiPrefix(value?: string | null): string {
  if (!value || isVectorAccentToken(value)) return '';
  return `${value} `;
}

export const EventAccentIcon: React.FC<{
  value?: string | null;
  size?: number;
  className?: string;
}> = ({ value, size = 14, className }) => {
  if (!value) return null;
  const IconComp = ICON_MAP.get(value);
  if (IconComp) {
    return (
      <IconComp
        size={size}
        strokeWidth={2.2}
        className={`t-event-accent-svg${className ? ` ${className}` : ''}`}
        aria-hidden={true}
      />
    );
  }
  if (isVectorAccentToken(value)) return null;
  return (
    <span className={className} aria-hidden="true">
      {value}{' '}
    </span>
  );
};
