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
  Flag,
  Trash2,
} from 'lucide-react';
import type { EventCategory, LocalCalendar } from '../lib/events';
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
  | 'trash'
  | 'manage'
  | 'settings';

interface AppDrawerProps {
  open: boolean;
  /** 0..1 while finger-dragging open/closed; null = settled. */
  dragProgress?: number | null;
  onSwipeProgress?: (progress: number | null) => void;
  onSwipeEnd?: (open: boolean) => void;
  activeTab: DrawerTab;
  calendars: LocalCalendar[];
  trashCount: number;
  visibleCategories: Record<string, boolean>;
  showHolidays: boolean;
  hapticsEnabled: boolean;
  onClose: () => void;
  onNavigate: (tab: DrawerTab) => void;
  onToggleCategory: (category: EventCategory) => void;
  onToggleHolidays: () => void;
}


/**
 * Left navigation drawer: view list, local calendar groups with real
 * show/hide filtering, and Tanggalan's own menus including Sampah and
 * Kelola kalender. Sinkronkan stays disabled with an honest
 * "tahap berikutnya" label instead of pretending to work.
 */
export const AppDrawer: React.FC<AppDrawerProps> = ({
  open,
  dragProgress = null,
  onSwipeProgress,
  onSwipeEnd,
  activeTab,
  calendars,
  trashCount,
  visibleCategories,
  showHolidays,
  hapticsEnabled,
  onClose,
  onNavigate,
  onToggleCategory,
  onToggleHolidays,
}) => {
  const [categoriesOpen, setCategoriesOpen] = React.useState<boolean>(() => {
    try { return window.localStorage.getItem('tanggalan_drawer_categories_open') !== '0'; }
    catch { return true; }
  });
  const toggleCategories = () => {
    setCategoriesOpen((prev) => {
      try { window.localStorage.setItem('tanggalan_drawer_categories_open', prev ? '0' : '1'); } catch { /* abaikan */ }
      return !prev;
    });
  };
  const swipeRef = React.useRef<{ startX: number; startY: number; startProgress: number; lastX: number; lastT: number; vel: number; captured: boolean } | null>(null);
  if (!open && dragProgress === null) return null;
  const progress = dragProgress ?? 1;
  const panelWidth = Math.min(window.innerWidth * 0.86, 340);
  const swipeHandlers = {
    onPointerDown: (e: React.PointerEvent) => {
      swipeRef.current = { startX: e.clientX, startY: e.clientY, startProgress: progress, lastX: e.clientX, lastT: performance.now(), vel: 0, captured: false };
    },
    onPointerMove: (e: React.PointerEvent) => {
      const sw = swipeRef.current;
      if (!sw || !onSwipeProgress) return;
      if (!sw.captured) {
        if (Math.abs(e.clientX - sw.startX) < 10 || Math.abs(e.clientX - sw.startX) < Math.abs(e.clientY - sw.startY)) return;
        sw.captured = true;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      }
      const now = performance.now();
      if (now > sw.lastT) sw.vel = (e.clientX - sw.lastX) / (now - sw.lastT);
      sw.lastX = e.clientX; sw.lastT = now;
      const next = Math.max(0, Math.min(1, sw.startProgress + (e.clientX - sw.startX) / panelWidth));
      onSwipeProgress(next);
    },
    onPointerUp: () => {
      const sw = swipeRef.current;
      swipeRef.current = null;
      if (!sw || !onSwipeEnd || !sw.captured) return;
      const projected = progress + sw.vel * 0.18;
      onSwipeEnd(projected > 0.45);
    },
    onPointerCancel: () => { swipeRef.current = null; onSwipeEnd?.(open); },
  };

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

  const menuRow = (label: string, note: string, icon: React.ReactNode, tab: DrawerTab, highlight = true) => (
    <button
      key={label}
      type="button"
      className={`t-drawer-row${highlight && activeTab === tab ? ' is-active' : ''}`}
      aria-current={highlight && activeTab === tab ? 'page' : undefined}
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
      style={{
        backgroundColor: `rgba(0, 0, 0, ${0.45 * progress})`,
        animation: dragProgress !== null ? 'none' : undefined,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Menu Tanggalan"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="t-drawer-panel"
        style={{
          transform: `translateX(${(progress - 1) * 100}%)`,
          transition: dragProgress !== null ? 'none' : 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
          animation: 'none',
          touchAction: 'pan-y',
        }}
        {...swipeHandlers}
      >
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

        <button
          type="button"
          className="t-drawer-group-head t-drawer-group-toggle"
          aria-expanded={categoriesOpen}
          aria-controls="t-drawer-categories"
          onClick={toggleCategories}
        >
          <span>Ponsel saya</span>
          <span
            className="t-drawer-chevron"
            style={{ transform: categoriesOpen ? 'rotate(0deg)' : 'rotate(180deg)' }}
            aria-hidden="true"
          >
            <ChevronUp size={20} />
          </span>
        </button>

        <div
          id="t-drawer-categories"
          className={`t-drawer-collapse${categoriesOpen ? ' is-open' : ''}`}
          aria-hidden={!categoriesOpen}
        >
        <div className="t-drawer-collapse-inner" role="group" aria-label="Kalender lokal">
          {calendars.map((cal) => {
            const category = cal.id;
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
                      ? { backgroundColor: cal.color, borderColor: cal.color, color: '#FFFFFF' }
                      : { borderColor: cal.color, color: 'transparent' }
                  }
                  aria-hidden="true"
                >
                  <Check size={14} strokeWidth={3.2} />
                </span>
                <span className="t-drawer-row-grow">{cal.label}</span>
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
        </div>

        <div className="t-drawer-sep" aria-hidden="true" />

        <div role="group" aria-label="Menu Tanggalan">
          {menuRow('Libur & Long Weekend', 'ID · MY · SG', <Flag size={21} />, 'holidays')}
          {menuRow('Tools', 'Weton, selamatan, selisih tanggal', <Calculator size={21} />, 'tools')}
          {menuRow('Tema & Ikon', 'Di dalam Pengaturan', <Palette size={21} />, 'settings', false)}
          {menuRow('Pengaturan', 'Bahasa, Hijriah, notifikasi', <Settings size={21} />, 'settings')}
        </div>

        <div className="t-drawer-sep" aria-hidden="true" />

        <div aria-label="Sampah dan sinkronisasi">
          {menuRow(
            'Sampah',
            trashCount > 0 ? `${trashCount} peristiwa · 30 hari` : 'Kosong · 30 hari',
            <Trash2 size={21} />,
            'trash'
          )}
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

        <button
          type="button"
          className={`t-drawer-manage${activeTab === 'manage' ? ' is-active' : ''}`}
          aria-current={activeTab === 'manage' ? 'page' : undefined}
          onClick={() => go('manage')}
        >
          Kelola kalender
        </button>
      </aside>
    </div>
  );
};
