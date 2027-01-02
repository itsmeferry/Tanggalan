import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import {
  Bell,
  Calculator,
  Calendar as CalendarIcon,
  CalendarDays,
  CalendarRange,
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
  /** Directly updates GPU transform/scrim opacity inside rAF without React re-renders. */
  setDragProgress: (progress: number | null) => void;
  /** Synchronously cancels pending rAF and snaps drawer open/closed with zero React wait. */
  snapTo: (targetOpen: boolean) => void;
}

interface AppDrawerProps {
  open: boolean;
  onSetOpen: (open: boolean) => void;
  activeTab: DrawerTab;
  calendars: LocalCalendar[];
  trashCount: number;
  syncSubtitle: string;
  syncing?: boolean;
  visibleCategories: Record<string, boolean>;
  showHolidays: boolean;
  hapticsEnabled: boolean;
  onClose: () => void;
  onNavigate: (tab: DrawerTab) => void;
  onSyncNow?: () => void;
  onToggleCategory: (category: EventCategory) => void;
  onToggleHolidays: () => void;
}

const SNAP_TRANSFORM = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
const SCRIM_OPACITY = 'opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)';
const MAX_SCRIM_ALPHA = 0.52;

/**
 * TGL-057 / TGL-063 / TGL-064: Zero-ghosting, 1-swipe App Drawer:
 * - Sibling `.t-drawer-scrim` handles opacity fade (0 -> 0.52);
 *   `.t-drawer-panel` is ALWAYS solid opacity: 1 and moves strictly via translate3d.
 * - Pure non-passive `touchstart`/`touchmove`/`touchend`/`touchcancel` on `<aside>`.
 * - Temporarily disables `mask-image` on `.t-drawer-scroll` (`.is-drawer-moving`) during motion.
 * - Hides `visibility` / `pointer-events` strictly after `transitionend` completes.
 */
export const AppDrawer = forwardRef<AppDrawerHandle, AppDrawerProps>(({
  open,
  onSetOpen,
  activeTab,
  calendars,
  trashCount,
  syncSubtitle,
  syncing = false,
  visibleCategories,
  showHolidays,
  hapticsEnabled,
  onClose,
  onNavigate,
  onSyncNow,
  onToggleCategory,
  onToggleHolidays,
}, ref) => {
  const [categoriesOpen, setCategoriesOpen] = useState<boolean>(() => {
    try { return window.localStorage.getItem('tanggalan_drawer_categories_open') !== '0'; }
    catch { return true; }
  });
  // TGL-075: Gear icon hidden by default, smoothly revealed when pulling down at top.
  const [gearVisible, setGearVisible] = useState(false);
  const pullStartRef = useRef<{ x: number; y: number; atTop: boolean } | null>(null);

  useEffect(() => {
    if (!open) {
      setGearVisible(false);
    }
  }, [open]);

  const rootRef = useRef<HTMLDivElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef<number>(0);
  const hideTimerRef = useRef<number>(0);
  const progressRef = useRef<number>(open ? 1 : 0);
  const pendingProgressRef = useRef<number>(open ? 1 : 0);
  const targetOpenRef = useRef<boolean>(open);
  const openPropRef = useRef<boolean>(open);
  const onSetOpenRef = useRef(onSetOpen);
  const draggingRef = useRef<boolean>(false);
  openPropRef.current = open;
  onSetOpenRef.current = onSetOpen;

  const setMoving = (moving: boolean) => {
    scrollRef.current?.classList.toggle('is-drawer-moving', moving);
    scrollRef.current?.classList.toggle('is-dragging', moving);
  };

  const applyVisibilityClosed = () => {
    const root = rootRef.current;
    if (root && !targetOpenRef.current && !draggingRef.current) {
      root.style.visibility = 'hidden';
      root.style.pointerEvents = 'none';
    }
    setMoving(false);
  };

  const applyVisual = (progress: number, instant: boolean) => {
    const p = Math.max(0, Math.min(1, progress));
    progressRef.current = p;
    pendingProgressRef.current = p;
    const root = rootRef.current;
    const scrim = scrimRef.current;
    const panel = panelRef.current;
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = 0;
    }
    if (root) {
      if (p > 0.001 || targetOpenRef.current || draggingRef.current) {
        root.style.visibility = 'visible';
        root.style.pointerEvents = 'auto';
      }
    }
    if (panel) {
      panel.style.transition = instant ? 'none' : SNAP_TRANSFORM;
      panel.style.transform = `translate3d(${(p - 1) * 100}%, 0, 0)`;
    }
    if (scrim) {
      scrim.style.transition = instant ? 'none' : SCRIM_OPACITY;
      scrim.style.opacity = String((p * MAX_SCRIM_ALPHA).toFixed(3));
    }
    if (!instant && p === 0 && !targetOpenRef.current) {
      hideTimerRef.current = window.setTimeout(applyVisibilityClosed, 260);
    }
    if (!instant && p === 1 && targetOpenRef.current) {
      hideTimerRef.current = window.setTimeout(() => setMoving(false), 260);
    }
  };

  const snapToInternal = (targetOpen: boolean) => {
    draggingRef.current = false;
    targetOpenRef.current = targetOpen;
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    setMoving(true);
    applyVisual(targetOpen ? 1 : 0, false);
  };

  // Sync open prop changes (e.g. gear/menu tap or Escape/Back)
  useEffect(() => {
    if (draggingRef.current) return;
    targetOpenRef.current = open;
    if (rafRef.current) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    const targetP = open ? 1 : 0;
    if (Math.abs(progressRef.current - targetP) > 0.005) {
      setMoving(true);
    }
    applyVisual(targetP, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Clean visibility & pointer-events on panel transitionend
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const onEnd = (e: TransitionEvent) => {
      if (e.target !== panel || e.propertyName !== 'transform') return;
      if (hideTimerRef.current) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = 0;
      }
      if (!targetOpenRef.current && !draggingRef.current) {
        applyVisibilityClosed();
      } else {
        setMoving(false);
      }
    };
    panel.addEventListener('transitionend', onEnd);
    return () => {
      panel.removeEventListener('transitionend', onEnd);
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
      if (rafRef.current) window.cancelAnimationFrame(rafRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useImperativeHandle(ref, () => ({
    setDragProgress: (progress: number | null) => {
      if (progress === null) {
        snapToInternal(openPropRef.current);
        return;
      }
      draggingRef.current = true;
      targetOpenRef.current = progress > 0.5;
      setMoving(true);
      pendingProgressRef.current = progress;
      if (!rafRef.current) {
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = 0;
          applyVisual(pendingProgressRef.current, true);
        });
      }
    },
    snapTo: (targetOpen: boolean) => {
      snapToInternal(targetOpen);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  // TGL-063: Pure non-passive touch listeners directly on `<aside>` for 1-swipe close
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    let sw: {
      id: number;
      startX: number;
      startY: number;
      startProgress: number;
      lastX: number;
      lastT: number;
      vel: number;
      captured: boolean;
    } | null = null;

    const findTouch = (list: TouchList, id: number): Touch | null => {
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier === id) return list[i];
      }
      return null;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (!openPropRef.current || e.touches.length !== 1) return;
      const t = e.touches[0];
      sw = {
        id: t.identifier,
        startX: t.clientX,
        startY: t.clientY,
        startProgress: progressRef.current,
        lastX: t.clientX,
        lastT: performance.now(),
        vel: 0,
        captured: false,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!sw) return;
      const t = findTouch(e.touches, sw.id);
      if (!t) return;
      const dx = t.clientX - sw.startX;
      const dy = t.clientY - sw.startY;
      if (!sw.captured) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
          sw = null;
          return;
        }
        if (dx > -8 || Math.abs(dx) <= Math.abs(dy) * 1.05) return;
        sw.captured = true;
        draggingRef.current = true;
        setMoving(true);
      }
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      if (now > sw.lastT) {
        sw.vel = (t.clientX - sw.lastX) / (now - sw.lastT);
      }
      sw.lastX = t.clientX;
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
    };

    const settle = (e: TouchEvent, isCancel: boolean) => {
      if (!sw) return;
      const ended = findTouch(e.changedTouches, sw.id);
      if (!ended && e.touches.length > 0 && !isCancel) return;
      const cur = sw;
      sw = null;
      if (!cur.captured) return;
      const endX = ended ? ended.clientX : cur.lastX;
      const dx = endX - cur.startX;
      const shouldClose = isCancel
        ? dx < -28 || cur.vel < -0.2
        : dx < -48 || cur.vel < -0.25 || progressRef.current <= 0.52;
      const nextOpen = !shouldClose;
      snapToInternal(nextOpen);
      if (nextOpen !== openPropRef.current) {
        onSetOpenRef.current(nextOpen);
      }
    };

    const onTouchEnd = (e: TouchEvent) => settle(e, false);
    const onTouchCancel = (e: TouchEvent) => settle(e, true);

    panel.addEventListener('touchstart', onTouchStart, { passive: true });
    panel.addEventListener('touchmove', onTouchMove, { passive: false });
    panel.addEventListener('touchend', onTouchEnd, { passive: true });
    panel.addEventListener('touchcancel', onTouchCancel, { passive: true });
    return () => {
      panel.removeEventListener('touchstart', onTouchStart);
      panel.removeEventListener('touchmove', onTouchMove);
      panel.removeEventListener('touchend', onTouchEnd);
      panel.removeEventListener('touchcancel', onTouchCancel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  const menuRow = (
    label: string,
    note: string,
    icon: React.ReactNode,
    tab: DrawerTab,
    onCustomClick?: () => void
  ) => {
    const active = !onCustomClick && activeTab === tab;
    return (
      <button
        key={tab}
        type="button"
        className={`t-drawer-row${active ? ' is-active' : ''}`}
        aria-current={active ? 'page' : undefined}
        onClick={() => {
          if (onCustomClick) {
            triggerHaptic('tick', hapticsEnabled);
            onCustomClick();
            return;
          }
          go(tab);
        }}
      >
        <span className="t-drawer-row-icon" aria-hidden="true">
          {icon}
        </span>
        <span className="t-drawer-row-grow">
          {label}
          <small>{note}</small>
        </span>
      </button>
    );
  };

  const handleScrollTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t) return;
    pullStartRef.current = {
      x: t.clientX,
      y: t.clientY,
      atTop: e.currentTarget.scrollTop <= 2,
    };
  };

  const handleScrollTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = pullStartRef.current;
    const t = e.touches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (start.atTop && dy > 18 && Math.abs(dy) > Math.abs(dx) * 1.15) {
      if (!gearVisible) setGearVisible(true);
    } else if (dy < -16 && gearVisible && e.currentTarget.scrollTop > 6) {
      setGearVisible(false);
    }
  };

  const handleScrollTouchEnd = () => {
    pullStartRef.current = null;
  };

  const handleScrollEvent = (e: React.UIEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollTop > 18 && gearVisible) {
      setGearVisible(false);
    }
  };

  const handleScrollWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.currentTarget.scrollTop <= 2 && e.deltaY < -14 && !gearVisible) {
      setGearVisible(true);
    } else if (e.deltaY > 14 && e.currentTarget.scrollTop > 12 && gearVisible) {
      setGearVisible(false);
    }
  };

  return (
    <div
      ref={rootRef}
      className="t-drawer-root"
      role="dialog"
      aria-modal={open ? 'true' : undefined}
      aria-hidden={!open}
      aria-label="Menu navigasi"
      style={{
        visibility: open ? 'visible' : 'hidden',
        pointerEvents: open ? 'auto' : 'none',
      }}
    >
      <div
        ref={scrimRef}
        className="t-drawer-scrim"
        style={{ opacity: open ? MAX_SCRIM_ALPHA : 0 }}
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        className="t-drawer-panel t-drawer-redesign"
        style={{
          transform: open ? 'translate3d(0, 0, 0)' : 'translate3d(-100%, 0, 0)',
          opacity: 1,
        }}
      >
        <div className={`t-drawer-head is-gear-only${gearVisible ? ' is-gear-revealed' : ''}`}>
          <button
            type="button"
            className="t-drawer-gear"
            aria-label="Pengaturan"
            tabIndex={gearVisible ? 0 : -1}
            onClick={() => go('settings')}
          >
            <Settings size={21} />
          </button>
        </div>

        <div
          ref={scrollRef}
          className="t-drawer-scroll"
          onTouchStart={handleScrollTouchStart}
          onTouchMove={handleScrollTouchMove}
          onTouchEnd={handleScrollTouchEnd}
          onTouchCancel={handleScrollTouchEnd}
          onScroll={handleScrollEvent}
          onWheel={handleScrollWheel}
        >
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
            {menuRow(
              'Sinkronkan sekarang',
              syncing ? 'Menyinkronkan…' : syncSubtitle,
              <RefreshCw size={19} className={syncing ? 't-sync-spin' : ''} />,
              'sync',
              onSyncNow
            )}
          </div>
        </div>

        <div className="t-drawer-footer">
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
