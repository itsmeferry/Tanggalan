import { useCallback, useEffect, useRef } from 'react';

/**
 * Sumbu collapse kalender Bulan:
 *   MELAR (-0.55) = cell melar penuh, pill event per hari terlihat, MENETAP
 *   0             = bulan penuh normal
 *   1             = menciut ke minggu terpilih (agenda naik)
 */
export const MELAR = -0.55;
/** Jarak jari (px) untuk collapse 0 -> 1; melar penuh = 0.55 x ini. */
export const COLLAPSE_PX = 250;

/** Rubber-band elastis di kedua ujung, bukan berhenti mendadak. */
export function rubberBandCollapse(raw: number): number {
  if (raw < MELAR) return MELAR + (raw - MELAR) * 0.32;
  if (raw > 1) return 1 + (raw - 1) * 0.32;
  return raw;
}

/**
 * Target snap setelah drag dilepas. Melewati ambang melar (~34% progres)
 * keadaan melar MENETAP dan tidak kembali sendiri; kembali normal hanya
 * dengan tarik ke atas / tombol kembali / Back. Tarikan kecil di bawah
 * ambang spring kembali normal.
 */
export function settleCollapseTarget(
  collapse: number,
  velocityPerSec: number,
  startCollapse?: number
): number {
  if (collapse < MELAR * 0.34) return MELAR;
  if (collapse < 0) return velocityPerSec < -1.2 ? MELAR : 0;
  if (typeof startCollapse === 'number') {
    const threshold = 36 / COLLAPSE_PX;
    const delta = collapse - startCollapse;
    // Hysteresis from collapsed (week) -> normal (month)
    if (startCollapse >= 0.5) {
      return delta < -threshold || velocityPerSec < -0.35 ? 0 : 1;
    }
    // Hysteresis from normal (month) -> collapsed (week)
    if (startCollapse >= -0.05) {
      return delta > threshold || velocityPerSec > 0.35 ? 1 : 0;
    }
  }
  const projected = collapse + velocityPerSec * 0.16;
  return projected > 0.5 ? 1 : 0;
}

/** Progres melar 0..1 dari nilai collapse negatif. */
export function stretchProgress(collapse: number): number {
  return Math.max(0, Math.min(1, -collapse / -MELAR));
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * TGL-061: Zero-rerender spring physics collapse.
 * `onFrame` mutates CSS custom properties directly inside rAF (0 React re-renders during drag/spring).
 * `onSettle` commits React state strictly ONCE when the spring finishes at MELAR, 0, or 1.
 */
export function useCollapseSpring(
  collapseRef: React.MutableRefObject<number>,
  onFrame: (value: number, dragging: boolean) => void,
  onSettle: (target: number) => void
): (target: number, velocityPerSec?: number) => void {
  const rafRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    },
    []
  );

  return useCallback(
    (target: number, velocityPerSec = 0) => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (prefersReducedMotion()) {
        collapseRef.current = target;
        onFrame(target, false);
        onSettle(target);
        return;
      }
      let value = collapseRef.current;
      let vel = Math.max(-5, Math.min(5, velocityPerSec));
      let last = performance.now();
      onFrame(value, true);
      const step = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        const accel = 210 * (target - value) - 24 * vel;
        vel += accel * dt;
        value += vel * dt;
        if (Math.abs(target - value) < 0.002 && Math.abs(vel) < 0.015) {
          rafRef.current = null;
          collapseRef.current = target;
          onFrame(target, false);
          onSettle(target);
          return;
        }
        const clamped = Math.max(MELAR - 0.04, Math.min(1.08, value));
        collapseRef.current = clamped;
        onFrame(clamped, true);
        rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [collapseRef, onFrame, onSettle]
  );
}

/**
 * TGL-061: Unified vertical swipe handler for the lower area of Month View
 * (agenda, holidays, Islamic notes).
 * - Uses direct DOM frame updates (`onCollapseFrame`) without React re-renders per frame.
 * - Does NOT call window.scrollBy so native scrolling never doubles with JS scrolling.
 * - Attaches a non-passive `touchmove` listener via `zoneRef` so pulling down at scrollY <= 2
 *   or dragging collapse transitions cleanly without WebView overscroll stealing the gesture.
 */
export function useVerticalCollapseSwipe(
  collapseRef: React.MutableRefObject<number>,
  onCollapseFrame: (collapse: number, dragging: boolean) => void,
  onSpringCollapse: (target: number, velocityPerSec?: number) => void,
  onHaptic?: () => void
) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    id: number;
    startX: number;
    startY: number;
    lastY: number;
    startCollapse: number;
    inDrawerEdge: boolean;
    mode: 'collapse' | 'scroll' | null;
    samples: { t: number; collapse: number }[];
    raf: number | null;
    pending: number | null;
  } | null>(null);
  const movedRef = useRef(false);

  // Non-passive touchmove guard: blocks native pull-to-refresh / overscroll only when
  // dragging vertically inside collapse range (or pulling down while scrollY <= 2).
  useEffect(() => {
    const el = zoneRef.current;
    if (!el) return;
    let startX = 0;
    let startY = 0;
    let lockedMode: 'collapse' | 'scroll' | 'horizontal' | null = null;
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      lockedMode = null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - startX;
      const dy = t.clientY - startY;
      if (!lockedMode) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          lockedMode = 'horizontal';
          return;
        }
        // If pulling down at top of scroll OR calendar is not fully collapsed, JS handles collapse
        const atTop = window.scrollY <= 2;
        if ((dy > 0 && atTop) || (dy < 0 && collapseRef.current < 0.99)) {
          lockedMode = 'collapse';
        } else {
          lockedMode = 'scroll';
        }
      }
      if (lockedMode === 'collapse' && e.cancelable) {
        e.preventDefault();
      }
    };
    const onTouchEnd = () => {
      lockedMode = null;
    };
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [collapseRef]);

  useEffect(
    () => () => {
      if (dragRef.current?.raf) cancelAnimationFrame(dragRef.current.raf);
    },
    []
  );

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    movedRef.current = false;
    dragRef.current = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastY: e.clientY,
      startCollapse: collapseRef.current,
      inDrawerEdge: e.clientX <= 92,
      mode: null,
      samples: [{ t: performance.now(), collapse: collapseRef.current }],
      raf: null,
      pending: null,
    };
  }, [collapseRef]);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      // TGL-060: Immediately yield rightward edge swipes to AppDrawer before capturing pointer
      if (!drag.mode && drag.inDrawerEdge && dx > 4 && dx > Math.abs(dy)) {
        dragRef.current = null;
        return;
      }
      if (!drag.mode) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          dragRef.current = null;
          return;
        }
        const atTop = window.scrollY <= 2;
        const shouldScroll =
          (dy > 0 && !atTop) ||
          (dy < 0 && collapseRef.current >= 0.99);
        if (shouldScroll) {
          // Let native scroll handle it cleanly (no JS window.scrollBy double-scroll!)
          drag.mode = 'scroll';
          drag.lastY = e.clientY;
          return;
        }
        movedRef.current = true;
        drag.mode = 'collapse';
        drag.startY = e.clientY;
        drag.lastY = e.clientY;
        drag.startCollapse = collapseRef.current;
        try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer sintetis */ }
        onCollapseFrame(collapseRef.current, true);
      }
      if (drag.mode === 'scroll') {
        const step = drag.lastY - e.clientY;
        drag.lastY = e.clientY;
        // Pulling down once scrollTop reaches 0 hands off smoothly into expanding/stretching calendar
        if (step < 0 && window.scrollY <= 2) {
          drag.mode = 'collapse';
          drag.startY = e.clientY;
          drag.startCollapse = collapseRef.current;
          drag.samples = [{ t: performance.now(), collapse: collapseRef.current }];
          movedRef.current = true;
          try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer sintetis */ }
          onCollapseFrame(collapseRef.current, true);
        }
        return;
      }
      const step = drag.lastY - e.clientY;
      drag.lastY = e.clientY;
      // Once fully collapsed, let subsequent upward pulls hand off cleanly to native scroll
      if (step > 0 && collapseRef.current >= 0.99 && (drag.pending ?? collapseRef.current) >= 0.99) {
        drag.mode = 'scroll';
        try { (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId); } catch { /* ignore */ }
        onSpringCollapse(1, 0);
        return;
      }
      const raw = drag.startCollapse + (drag.startY - e.clientY) / COLLAPSE_PX;
      const next = rubberBandCollapse(raw);
      drag.pending = next;
      drag.samples.push({ t: performance.now(), collapse: next });
      if (drag.samples.length > 6) drag.samples.shift();
      if (drag.raf === null) {
        drag.raf = requestAnimationFrame(() => {
          drag.raf = null;
          if (drag.pending !== null) {
            collapseRef.current = drag.pending;
            onCollapseFrame(drag.pending, true);
          }
        });
      }
    },
    [collapseRef, onCollapseFrame, onSpringCollapse]
  );

  const onPointerUp = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.id) return;
      dragRef.current = null;
      if (drag.raf !== null) cancelAnimationFrame(drag.raf);
      if (drag.mode === 'collapse') {
        const now = performance.now();
        const recent = drag.samples.filter((s) => now - s.t < 110);
        let velocity = 0;
        if (recent.length >= 2) {
          const first = recent[0];
          const lastS = recent[recent.length - 1];
          const dt = (lastS.t - first.t) / 1000;
          if (dt > 0.01) velocity = (lastS.collapse - first.collapse) / dt;
        }
        velocity = Math.max(-4, Math.min(4, velocity));
        const current = drag.pending ?? collapseRef.current;
        collapseRef.current = current;
        onCollapseFrame(current, true);
        const target = settleCollapseTarget(current, velocity, drag.startCollapse);
        if (target !== drag.startCollapse) onHaptic?.();
        onSpringCollapse(target, velocity);
      }
      window.setTimeout(() => {
        movedRef.current = false;
      }, 60);
    },
    [collapseRef, onCollapseFrame, onSpringCollapse, onHaptic]
  );

  const onClickCapture = useCallback((e: React.MouseEvent) => {
    if (movedRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  return {
    zoneRef,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel: onPointerUp,
      onClickCapture,
    },
  };
}

