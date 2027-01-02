import { useCallback, useEffect, useRef } from 'react';

/**
 * Sumbu collapse kalender Bulan:
 *   MELAR (-0.55) = 6 baris merenggang penuh, pill event per hari terlihat, MENETAP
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
    if (startCollapse >= 0.5) {
      return delta < -threshold || velocityPerSec < -0.35 ? 0 : 1;
    }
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
 * TGL-064: Zero-rerender spring physics collapse tuned for 60Hz & 120Hz displays.
 * - Uses performance.now() with dt clamped <= 0.032s so motion speed is identical on 60Hz and 120Hz.
 * - Calls `onFrame` (direct DOM mutation via CSS custom properties) inside rAF with 0 React re-renders.
 * - Calls `onSettle` strictly ONCE when settled at MELAR, 0, or 1.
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
        const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
        last = now;
        const accel = 220 * (target - value) - 25 * vel;
        vel += accel * dt;
        value += vel * dt;
        if (Math.abs(target - value) < 0.002 && Math.abs(vel) < 0.015) {
          rafRef.current = null;
          collapseRef.current = target;
          onFrame(target, false);
          onSettle(target);
          return;
        }
        const clamped = Math.max(MELAR - 0.04, Math.min(1.06, value));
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
 * TGL-062: Pure touch-only vertical swipe handler (`touchstart`/`touchmove`/`touchend`/`touchcancel`)
 * for the lower area of Month View (agenda, holidays, Islamic notes).
 * - Zero pointer* event mixing to prevent double events or fake pointercancel.
 * - Zero window.scrollBy calls so native scrolling never conflicts with JS collapse.
 * - Yields rightward drags inside x <= 64px immediately to AppDrawer.
 */
export function useVerticalCollapseSwipe(
  collapseRef: React.MutableRefObject<number>,
  onCollapseFrame: (collapse: number, dragging: boolean) => void,
  onSpringCollapse: (target: number, velocityPerSec?: number) => void,
  onHaptic?: () => void
) {
  const zoneRef = useRef<HTMLDivElement | null>(null);
  const movedRef = useRef(false);
  const frameRef = useRef(onCollapseFrame);
  const springRef = useRef(onSpringCollapse);
  const hapticRef = useRef(onHaptic);
  frameRef.current = onCollapseFrame;
  springRef.current = onSpringCollapse;
  hapticRef.current = onHaptic;

  useEffect(() => {
    const el = zoneRef.current;
    if (!el) return;

    let drag: {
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
    } | null = null;

    const findTouch = (list: TouchList, id: number): Touch | null => {
      for (let i = 0; i < list.length; i++) {
        if (list[i].identifier === id) return list[i];
      }
      return null;
    };

    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      movedRef.current = false;
      drag = {
        id: t.identifier,
        startX: t.clientX,
        startY: t.clientY,
        lastY: t.clientY,
        startCollapse: collapseRef.current,
        inDrawerEdge: t.clientX <= 64,
        mode: null,
        samples: [{ t: performance.now(), collapse: collapseRef.current }],
        raf: null,
        pending: null,
      };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!drag) return;
      const t = findTouch(e.touches, drag.id);
      if (!t) return;
      const dx = t.clientX - drag.startX;
      const dy = t.clientY - drag.startY;
      // Yield rightward edge swipes immediately to AppDrawer
      if (!drag.mode && drag.inDrawerEdge && dx > 4 && dx > Math.abs(dy)) {
        drag = null;
        return;
      }
      if (!drag.mode) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          drag = null;
          return;
        }
        const atTop = window.scrollY <= 2;
        const shouldScroll =
          (dy > 0 && !atTop) ||
          (dy < 0 && collapseRef.current >= 0.99);
        if (shouldScroll) {
          drag.mode = 'scroll';
          drag.lastY = t.clientY;
          return;
        }
        movedRef.current = true;
        drag.mode = 'collapse';
        drag.startY = t.clientY;
        drag.lastY = t.clientY;
        drag.startCollapse = collapseRef.current;
        frameRef.current(collapseRef.current, true);
      }
      if (drag.mode === 'scroll') {
        const step = drag.lastY - t.clientY;
        drag.lastY = t.clientY;
        if (step < 0 && window.scrollY <= 2) {
          drag.mode = 'collapse';
          drag.startY = t.clientY;
          drag.startCollapse = collapseRef.current;
          drag.samples = [{ t: performance.now(), collapse: collapseRef.current }];
          movedRef.current = true;
          frameRef.current(collapseRef.current, true);
          if (e.cancelable) e.preventDefault();
        }
        return;
      }
      const step = drag.lastY - t.clientY;
      drag.lastY = t.clientY;
      if (step > 0 && collapseRef.current >= 0.99 && (drag.pending ?? collapseRef.current) >= 0.99) {
        drag.mode = 'scroll';
        springRef.current(1, 0);
        return;
      }
      if (e.cancelable) e.preventDefault();
      const raw = drag.startCollapse + (drag.startY - t.clientY) / COLLAPSE_PX;
      const next = rubberBandCollapse(raw);
      drag.pending = next;
      drag.samples.push({ t: performance.now(), collapse: next });
      if (drag.samples.length > 6) drag.samples.shift();
      if (drag.raf === null) {
        drag.raf = requestAnimationFrame(() => {
          if (!drag) return;
          drag.raf = null;
          if (drag.pending !== null) {
            collapseRef.current = drag.pending;
            frameRef.current(drag.pending, true);
          }
        });
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!drag) return;
      const ended = findTouch(e.changedTouches, drag.id);
      if (!ended && e.touches.length > 0) return;
      const d = drag;
      drag = null;
      if (d.raf !== null) cancelAnimationFrame(d.raf);
      if (d.mode === 'collapse') {
        const now = performance.now();
        const recent = d.samples.filter((s) => now - s.t < 110);
        let velocity = 0;
        if (recent.length >= 2) {
          const first = recent[0];
          const lastS = recent[recent.length - 1];
          const dt = (lastS.t - first.t) / 1000;
          if (dt > 0.01) velocity = (lastS.collapse - first.collapse) / dt;
        }
        velocity = Math.max(-4, Math.min(4, velocity));
        const current = d.pending ?? collapseRef.current;
        collapseRef.current = current;
        frameRef.current(current, true);
        const target = settleCollapseTarget(current, velocity, d.startCollapse);
        if (target !== d.startCollapse) hapticRef.current?.();
        springRef.current(target, velocity);
      }
      window.setTimeout(() => {
        movedRef.current = false;
      }, 60);
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: false });
    el.addEventListener('touchend', onTouchEnd, { passive: true });
    el.addEventListener('touchcancel', onTouchEnd, { passive: true });
    return () => {
      if (drag?.raf) cancelAnimationFrame(drag.raf);
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
      el.removeEventListener('touchend', onTouchEnd);
      el.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [collapseRef]);

  const onClickCapture = useCallback((e: React.MouseEvent) => {
    if (movedRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  return {
    zoneRef,
    handlers: {
      onClickCapture,
    },
  };
}
