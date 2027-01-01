import React from 'react';
import {
  Bell,
  Calculator,
  Calendar as CalendarIcon,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronUp,
  LayoutGrid,
  ListTodo,
  Palette,
  RefreshCw,
  Settings,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { EVENT_CATEGORY_META, type EventCategory } from '../lib/events';
import { triggerHaptic } from '../lib/haptics';

export type DrawerTab =
  | 'calendar'
  | 'year'
  | 'week'
  | 'day'
  | 'schedule'
  | 'reminders'
  | 'holidays'
  | 'tools'
  | 'settings';

interface AppDrawerProps {
  open: boolean;
  activeTab: DrawerTab;
  visibleCategories: Record<EventCategory, boolean>;
  showHolidays: boolean;
  hapticsEnabled: boolean;
  onClose: () => void;
  onNavigate: (tab: DrawerTab) => void;
  onToggleCategory: (category: EventCategory) => void;
  onToggleHolidays: () => void;
}

const CATEGORIES = Object.keys(EVENT_CATEGORY_META) as EventCategory[];

/**
 * Left navigation drawer: view list, local calendar groups with real
 * show/hide filtering, and Tanggalan's own menus. Sampah/Sinkronkan/Kelola kalender are shown disabled with an honest "tahap berikutnya" label instead
 * of pretending to work.
 */
export const AppDrawer: React.FC<AppDrawerProps> = ({
  open,
  activeTab,
  visibleCategories,
  showHolidays,
  hapticsEnabled,
  onClose,
  onNavigate,
  onToggleCategory,
  onToggleHolidays,
}) => {
  if (!open) return null;

  const go = (tab: DrawerTab) => {
    triggerHaptic('tick', hapticsEnabled);
    onNavigate(tab);
    onClose();
  };

  const viewRow = (
    label: string,
    icon: React.ReactNode,
    tab: DrawerTab | null,
    note?: string
  ) => {
    const active = tab !== null && activeTab === tab;
    const disabled = tab === null;
    return (
      <button
        key={label}
        type="button"
        className={`t-drawer-row${active ? ' is-active' : ''}${disabled ? ' is-disabled' : ''}`}
        aria-current={active ? 'page' : undefined}
        aria-disabled={disabled || undefined}
        onClick={() => {
          if (tab) go(tab);
        }}
      >
        <span className="t-drawer-row-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="t-drawer-row-grow">
          {label}
          {note && <small>{note}</small>}
        </span>
      </button>
    );
  };

  const menuRow = (label: string, note: string, icon: React.ReactNode, tab: DrawerTab) => (
    <button
      key={label}
      type="button"
      className={`t-drawer-row${activeTab === tab ? ' is-active' : ''}`}
      aria-current={activeTab === tab ? 'page' : undefined}
      onClick={() => go(tab)}
    >
      <span className="t-drawer-row-icon" aria-hidden="true">
        {icon}
      </span>
      <span className="t-drawer-row-grow">
        {label}
        <small>{note}</small>
      </span>
      <span aria-hidden="true">›</span>
    </button>
  );

  return (
    <div
      className="t-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Menu Tanggalan"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="t-drawer-panel">
        <div className="t-drawer-head">
          <span className="font-display font-extrabold text-lg" style={{ color: 'var(--t-primary)' }}>
            Tanggalan
          </span>
          <button
            type="button"
            className="t-drawer-gear"
            aria-label="Pengaturan"
            onClick={() => go('settings')}
          >
            <Settings size={22} />
          </button>
        </div>

        <div className="t-drawer-sep" aria-hidden="true" />

        <nav aria-label="Tampilan kalender">
          {viewRow('Tahun', <LayoutGrid size={21} />, 'year')}
          {viewRow('Bulan', <CalendarIcon size={21} />, 'calendar')}
          {viewRow('Minggu', <CalendarRange size={21} />, 'week')}
          {viewRow('Hari', <CalendarDays size={21} />, 'day')}
          {viewRow('Jadwal', <ListTodo size={21} />, 'schedule')}
          {viewRow('Pengingat', <Bell size={21} />, 'reminders')}
        </nav>

        <div className="t-drawer-sep" aria-hidden="true" />

        <div className="t-drawer-group-head">
          <span>Ponsel saya</span>
          <ChevronUp size={18} aria-hidden="true" />
        </div>

        <div role="group" aria-label="Kalender lokal">
          {CATEGORIES.map((category) => {
            const meta = EVENT_CATEGORY_META[category];
            const visible = visibleCategories[category];
            return (
              <button
                key={category}
                type="button"
                className="t-drawer-row"
                aria-pressed={visible}
                onClick={() => {
                  triggerHaptic('tick', hapticsEnabled);
                  onToggleCategory(category);
                }}
              >
                <span
                  className="t-drawer-check"
                  style={
                    visible
                      ? { backgroundColor: meta.color, borderColor: meta.color, color: '#FFFFFF' }
                      : { borderColor: meta.color, color: 'transparent' }
                  }
                  aria-hidden="true"
                >
                  <Check size={14} strokeWidth={3.2} />
                </span>
                <span className="t-drawer-row-grow">{meta.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            className="t-drawer-row"
            aria-pressed={showHolidays}
            onClick={() => {
              triggerHaptic('tick', hapticsEnabled);
              onToggleHolidays();
            }}
          >
            <span
              className="t-drawer-check"
              style={
                showHolidays
                  ? {
                      backgroundColor: 'var(--t-holiday-ink)',
                      borderColor: 'var(--t-holiday-ink)',
                      color: '#FFFFFF',
                    }
                  : { borderColor: 'var(--t-holiday-ink)', color: 'transparent' }
              }
              aria-hidden="true"
            >
              <Check size={14} strokeWidth={3.2} />
            </span>
            <span className="t-drawer-row-grow">Libur</span>
          </button>
        </div>

        <div className="t-drawer-sep" aria-hidden="true" />

        <div role="group" aria-label="Menu Tanggalan">
          {menuRow('Libur & Long Weekend', 'ID · MY · SG', <Sparkles size={21} />, 'holidays')}
          {menuRow('Tools', 'Weton, selamatan, selisih tanggal', <Calculator size={21} />, 'tools')}
          {menuRow('Tema & Ikon', 'Di dalam Pengaturan', <Palette size={21} />, 'settings')}
          {menuRow('Pengaturan', 'Bahasa, Hijriah, notifikasi', <Settings size={21} />, 'settings')}
        </div>

        <div className="t-drawer-sep" aria-hidden="true" />

        <div aria-label="Belum tersedia">
          <div className="t-drawer-row is-disabled" aria-disabled="true">
            <span className="t-drawer-row-icon" aria-hidden="true">
              <Trash2 size={21} />
            </span>
            <span className="t-drawer-row-grow">
              Sampah
              <small>Tahap berikutnya</small>
            </span>
          </div>
          <div className="t-drawer-row is-disabled" aria-disabled="true">
            <span className="t-drawer-row-icon" aria-hidden="true">
              <RefreshCw size={21} />
            </span>
            <span className="t-drawer-row-grow">
              Sinkronkan sekarang
              <small>Tahap berikutnya</small>
            </span>
          </div>
        </div>

        <div className="t-drawer-manage is-disabled" aria-disabled="true">
          Kelola kalender · tahap berikutnya
        </div>
      </aside>
    </div>
  );
};
