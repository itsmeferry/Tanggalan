import React, { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import {
  Bell,
  Calculator,
  Calendar as CalendarIcon,
  CalendarDays,
  CalendarRange,
  ChevronRight,
  Flag,
  LayoutGrid,
  ListTodo,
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
  | 'sync'
  | 'manage'
  | 'settings';

export interface AppDrawerHandle {
  /** Directly updates GPU transform/opacity inside rAF without triggering React re-renders. */
  setDragProgress: (progress: number | null) => void;
  /** Synchronously cancels pending rAF and snaps drawer open/closed without conflicting with useLayoutEffect. */
  snapTo: (targetOpen: boolean) => void;
}

interface AppDrawerProps {
  open: boolean;
  onSetOpen: (open: boolean) => void;
  activeTab: DrawerTab;
  calendars: LocalCalendar[];
  trashCount: number;
  syncSubtitle: string;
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
 * TGL-057 / TGL-059: Redesigned borderless Good-Shadow App Drawer:
 * - No "Tanggalan" wordmark on top-left; Settings gear anchored cleanly top-right
 * - Removed redundant "Tema & Ikon" and "Pengaturan" menu rows
 * - Zero horizontal divider lines; grouped in soft tonal cards with generous spacing
 * - GPU-accelerated translate3d + scrim opacity with latest-frame rAF, touch lock, and synchronous snapTo
 */
export const AppDrawer = forwardRef<AppDrawerHandle, AppDrawerProps>(({
  open,
  onSetOpen,
  activeTab,
  calendars,
  trashCount,
  syncSubtitle,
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
  const scrollRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const progressRef = useRef<number>(open ? 1 : 0);
  const pendingProgressRef = useRef<number>(open ? 1 : 0);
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

  const setDragLock = (locked: boolean) => {
    const panel = panelRef.current;
    const scroll = scrollRef.current;
    if (panel) {
      panel.style.touchAction = locked ? 'none' : 'pan-y';
    }
    if (scroll) {
      scroll.classList.toggle('is-dragging', locked);
    }
  };

  const applyVisual = (progress: number, instant: boolean) => {
    const p = Math.max(0, Math.min(1, progress));
    progressRef.current = p;
    pendingProgressRef.current = p;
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

  React.useLayoutEffect(() => {
    if (swipeRef.current?.captured) return;
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setDragLock(false);
    const target = open ? 1 : 0;
    applyVisual(target, false);
  }, [open]);

  useImperativeHandle(ref, () => ({
    setDragProgress: (progress: number | null) => {
      if (progress === null) {
        if (rafRef.current) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = 0;
        }
        applyVisual(open ? 1 : 0, false);
        return;
      }
      pendingProgressRef.current = progress;
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = 0;
          applyVisual(pendingProgressRef.current, true);
        });
      }
    },
    snapTo: (targetOpen: boolean) => {
      swipeRef.current = null;
      if (rafRef.current) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      }
      setDragLock(false);
      applyVisual(targetOpen ? 1 : 0, false);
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
    setDragLock(false);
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
        setDragLock(true);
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
      pendingProgressRef.current = next;
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = 0;
          applyVisual(pendingProgressRef.current, true);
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
      const dx = e.clientX - sw.startX;
      const shouldClose = dx < -42 || sw.vel < -0.25 || progressRef.current + sw.vel * 0.16 <= 0.5;
      finishDrag(true, !shouldClose);
    },
    onPointerCancel: () => {
      const sw = swipeRef.current;
      if (!sw) return;
      if (!sw.captured) {
        swipeRef.current = null;
        return;
      }
      const dx = sw.lastX - sw.startX;
      const shouldClose = dx < -28 || sw.vel < -0.2;
      finishDrag(true, !shouldClose);
    },
    onLostPointerCapture: () => {
      const sw = swipeRef.current;
      if (!sw) return;
      if (!sw.captured) {
        swipeRef.current = null;
        return;
      }
      const dx = sw.lastX - sw.startX;
      const shouldClose = dx < -28 || sw.vel < -0.2;
      finishDrag(true, !shouldClose);
    },
  };

  const toggleCategories = () => {
    triggerHaptic('tick', hapticsEnabled);
    setCategoriesOpen((prev) => {
      try { window.localStorage.setItem('tanggalan_drawer_categories_open', prev ? '0' : '1'); } catch { /* ignore */ }
      return !prev;
    });
  };

  const go = (tab: DrawerTab) => {
    triggerHaptic('tick', hapticsEnabled);
    onNavigate(tab);
    onClose();
  };

  const viewRow = (label: string, icon: React.ReactNode, tab: DrawerTab) => {
    const active = activeTab === tab;
    return (
      <button
        key={tab}
        type="button"
        className={`t-drawer-row${active ? ' is-active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={() => go(tab)}
      >
        <span className="t-drawer-row-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="t-drawer-row-grow">{label}</span>
      </button>
    );
  };

  const menuRow = (label: string, note: string, icon: React.ReactNode, tab: DrawerTab) => {
    const active = activeTab === tab;
    return (
      <button
        key={tab}
        type="button"
        className={`t-drawer-row${active ? ' is-active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={() => go(tab)}
      >
        <span className="t-drawer-row-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="t-drawer-row-grow">
          {label}
          <small>{note}</small>
        </span>
        <ChevronRight size={17} className="t-drawer-trailing" aria-hidden="true" />
      </button>
    );
  };

  return (
    <div
      ref={backdropRef}
      className="t-drawer-backdrop is-gpu-layer"
      role="dialog"
      aria-modal={open ? 'true' : undefined}
      aria-hidden={!open}
      aria-label="Menu navigasi"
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
        className="t-drawer-panel is-gpu-layer t-drawer-redesign"
        style={{
          transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(-100%, 0, 0)',
          touchAction: 'pan-y',
        }}
        {...swipeHandlers}
      >
        <div className="t-drawer-head is-gear-only">
          <button
            type="button"
            className="t-drawer-gear"
            aria-label="Pengaturan"
            onClick={() => go('settings')}
          >
            <Settings size={21} />
          </button>
        </div>

        <div ref={scrollRef} className="t-drawer-scroll">
          {/* Group 1: Tampilan Kalender */}
          <nav className="t-drawer-card" aria-label="Tampilan kalender">
            {viewRow('Tahun', <LayoutGrid size={19} />, 'year')}
            {viewRow('Bulan', <CalendarIcon size={19} />, 'calendar')}
            {viewRow('Minggu', <CalendarRange size={19} />, 'week')}
            {viewRow('Hari', <CalendarDays size={19} />, 'day')}
            {viewRow('Jadwal', <ListTodo size={19} />, 'schedule')}
            {viewRow('Pengingat', <Bell size={19} />, 'reminders')}
          </nav>

          {/* Group 2: Ponsel saya (kalender lokal, tanpa checkmark) */}
          <div className="t-drawer-card">
            <button
              type="button"
              className="t-drawer-group-head t-drawer-group-toggle"
              aria-expanded={categoriesOpen}
              aria-controls="t-drawer-categories"
              onClick={toggleCategories}
            >
              <span>Ponsel saya</span>
              <span
                className={`t-drawer-chevron-pill${categoriesOpen ? ' is-open' : ''}`}
                aria-hidden="true"
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M6 9.5l6 6 6-6" />
                </svg>
              </span>
            </button>

            <div
              id="t-drawer-categories"
              className={`t-drawer-collapse${categoriesOpen ? ' is-open' : ''}`}
              aria-hidden={!categoriesOpen}
            >
              <div className="t-drawer-collapse-inner" role="group" aria-label="Kalender lokal">
                {calendars.map((cal) => {
                  const visible = visibleCategories[cal.id] !== false;
                  return (
                    <button
                      key={cal.id}
                      type="button"
                      className={`t-drawer-row t-drawer-cal-row${visible ? '' : ' is-muted'}`}
                      aria-pressed={visible}
                      onClick={() => {
                        triggerHaptic('tick', hapticsEnabled);
                        onToggleCategory(cal.id);
                      }}
                    >
                      <span
                        className="t-drawer-swatch"
                        style={{
                          backgroundColor: visible ? cal.color : 'var(--t-surface-muted)',
                          boxShadow: visible ? `0 2px 8px ${cal.color}55` : 'none',
                        }}
                        aria-hidden="true"
                      />
                      <span className="t-drawer-row-grow">{cal.label}</span>
                      <span className={`t-drawer-state-pill${visible ? ' is-on' : ''}`}>
                        {visible ? 'Aktif' : 'Sembunyi'}
                      </span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`t-drawer-row t-drawer-cal-row${showHolidays ? '' : ' is-muted'}`}
                  aria-pressed={showHolidays}
                  onClick={() => {
                    triggerHaptic('tick', hapticsEnabled);
                    onToggleHolidays();
                  }}
                >
                  <span
                    className="t-drawer-swatch"
                    style={{
                      backgroundColor: showHolidays ? 'var(--t-holiday-ink)' : 'var(--t-surface-muted)',
                    }}
                    aria-hidden="true"
                  />
                  <span className="t-drawer-row-grow">Libur</span>
                  <span className={`t-drawer-state-pill${showHolidays ? ' is-on' : ''}`}>
                    {showHolidays ? 'Aktif' : 'Sembunyi'}
                  </span>
                </button>
              </div>
            </div>
          </div>

          {/* Group 3: Fitur */}
          <div className="t-drawer-card" role="group" aria-label="Fitur">
            {menuRow('Libur & Long Weekend', 'ID · MY · SG', <Flag size={19} />, 'holidays')}
            {menuRow('Tools', 'Weton, selamatan, selisih tanggal', <Calculator size={19} />, 'tools')}
          </div>

          {/* Group 4: Data */}
          <div className="t-drawer-card" role="group" aria-label="Data">
            {menuRow(
              'Sampah',
              trashCount > 0 ? `${trashCount} peristiwa · 30 hari` : 'Kosong · 30 hari',
              <Trash2 size={19} />,
              'trash'
            )}
            {menuRow('Sinkronkan sekarang', syncSubtitle, <RefreshCw size={19} />, 'sync')}
          </div>

          <button
            type="button"
            className={`t-drawer-manage${activeTab === 'manage' ? ' is-active' : ''}`}
            aria-current={activeTab === 'manage' ? 'page' : undefined}
            onClick={() => go('manage')}
          >
            Kelola kalender
          </button>
        </div>
      </aside>
    </div>
  );
});
AppDrawer.displayName = 'AppDrawer';
