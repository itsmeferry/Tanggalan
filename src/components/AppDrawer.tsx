import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  Bell,
  Calculator,
  Calendar as CalendarIcon,
  CalendarDays,
  CalendarRange,
  Check,
  ChevronUp,
  Flag,
  LayoutGrid,
  ListTodo,
  Palette,
  RefreshCw,
  Settings,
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

export interface AppDrawerHandle {
  /** Directly updates GPU transform/opacity inside rAF without triggering React re-renders. */
  setDragProgress: (progress: number | null) => void;
}

interface AppDrawerProps {
  open: boolean;
  onSetOpen: (open: boolean) => void;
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

const SNAP_TRANSITION = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
const SCRIM_TRANSITION = 'opacity 260ms cubic-bezier(0.22, 1, 0.36, 1)';

/**
 * GPU-accelerated left navigation drawer (TGL-038):
 * - Always mounted off-screen via translate3d(-100%, 0, 0) for instant zero-jank drag open
 * - Drag updates style.transform & scrim opacity directly via useRef + requestAnimationFrame
 * - Handles pointerup, pointercancel, AND lostpointercapture so drawer NEVER sticks mid-screen
 */
export const AppDrawer = forwardRef<AppDrawerHandle, AppDrawerProps>(({
  open,
  onSetOpen,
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
}, ref) => {
  const [categoriesOpen, setCategoriesOpen] = useState<boolean>(() => {
    try { return window.localStorage.getItem('tanggalan_drawer_categories_open') !== '0'; }
    catch { return true; }
  });

  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number>(0);
  const progressRef = useRef<number>(open ? 1 : 0);
  const swipeRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    startProgress: number;
    lastX: number;
    lastT: number;
    vel: number;
    captured: boolean;
  } | null>(null);

  const applyVisual = (progress: number, instant: boolean) => {
    const p = Math.max(0, Math.min(1, progress));
    progressRef.current = p;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (panel) {
      panel.style.transition = instant ? 'none' : SNAP_TRANSITION;
      panel.style.transform = `translate3d(${(p - 1) * 100}%, 0, 0)`;
    }
    if (backdrop) {
      backdrop.style.transition = instant ? 'none' : SCRIM_TRANSITION;
      backdrop.style.opacity = String(p);
      backdrop.style.pointerEvents = p > 0.01 ? 'auto' : 'none';
      backdrop.style.visibility = p > 0.001 ? 'visible' : 'hidden';
    }
  };

  // Sync settled prop changes to DOM transform smoothly
  React.useLayoutEffect(() => {
    if (swipeRef.current?.captured) return;
    const target = open ? 1 : 0;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (panel) {
      panel.style.transition = SNAP_TRANSITION;
      panel.style.transform = `translate3d(${(target - 1) * 100}%, 0, 0)`;
    }
    if (backdrop) {
      backdrop.style.transition = SCRIM_TRANSITION;
      backdrop.style.opacity = String(target);
      backdrop.style.pointerEvents = open ? 'auto' : 'none';
      backdrop.style.visibility = open ? 'visible' : 'hidden';
    }
    progressRef.current = target;
  }, [open]);

  useImperativeHandle(ref, () => ({
    setDragProgress: (progress: number | null) => {
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      if (progress === null) {
        applyVisual(open ? 1 : 0, false);
        return;
      }
      rafRef.current = window.requestAnimationFrame(() => {
        rafRef.current = 0;
        applyVisual(progress, true);
      });
    },
  }), [open]);

  React.useEffect(() => {
    return () => {
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const finishDrag = (shouldSnap: boolean, targetOpen: boolean) => {
    const sw = swipeRef.current;
    swipeRef.current = null;
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (sw && sw.captured) {
      try {
        panelRef.current?.releasePointerCapture(sw.id);
      } catch {
        // Already released by OS
      }
    }
    const nextOpen = shouldSnap ? targetOpen : open;
    applyVisual(nextOpen ? 1 : 0, false);
    if (nextOpen !== open) {
      onSetOpen(nextOpen);
    }
  };

  const swipeHandlers = {
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (!open) return;
      swipeRef.current = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startProgress: progressRef.current,
        lastX: e.clientX,
        lastT: performance.now(),
        vel: 0,
        captured: false,
      };
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      const sw = swipeRef.current;
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.startX;
      const dy = e.clientY - sw.startY;
      if (!sw.captured) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
          swipeRef.current = null;
          return;
        }
        if (dx > -8 || Math.abs(dx) < Math.abs(dy)) return;
        sw.captured = true;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Safe fallback
        }
      }
      const now = performance.now();
      if (now > sw.lastT) sw.vel = (e.clientX - sw.lastX) / (now - sw.lastT);
      sw.lastX = e.clientX;
      sw.lastT = now;
      const panelWidth = Math.min(window.innerWidth * 0.86, 340);
      const next = Math.max(0, Math.min(1, sw.startProgress + dx / panelWidth));
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = 0;
          applyVisual(next, true);
        });
      }
    },
    onPointerUp: (e: React.PointerEvent<HTMLElement>) => {
      const sw = swipeRef.current;
      if (!sw || e.pointerId !== sw.id) return;
      if (!sw.captured) {
        swipeRef.current = null;
        return;
      }
      const projected = progressRef.current + sw.vel * 0.16;
      finishDrag(true, projected > 0.5);
    },
    onPointerCancel: () => {
      const sw = swipeRef.current;
      if (!sw) return;
      finishDrag(true, progressRef.current > 0.5);
    },
    onLostPointerCapture: () => {
      const sw = swipeRef.current;
      if (!sw) return;
      finishDrag(true, progressRef.current > 0.5);
    },
  };

  const toggleCategories = () => {
    setCategoriesOpen((prev) => {
      try { window.localStorage.setItem('tanggalan_drawer_categories_open', prev ? '0' : '1'); } catch { /* abaikan */ }
      return !prev;
    });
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
      ref={backdropRef}
      className="t-drawer-backdrop is-gpu-layer"
      role="dialog"
      aria-modal={open ? 'true' : undefined}
      aria-hidden={!open}
      aria-label="Menu Tanggalan"
      style={{
        opacity: open ? 1 : 0,
        pointerEvents: open ? 'auto' : 'none',
        visibility: open ? 'visible' : 'hidden',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        ref={panelRef}
        className="t-drawer-panel is-gpu-layer"
        style={{
          transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(-100%, 0, 0)',
          touchAction: 'pan-y',
        }}
        {...swipeHandlers}
      >
        <div className="t-drawer-head">
          <span className="font-display font-extrabold text-lg" style={{ color: 'var(--t-primary-ink)' }}>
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
});
AppDrawer.displayName = 'AppDrawer';
