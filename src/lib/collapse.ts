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
export function settleCollapseTarget(collapse: number, velocityPerSec: number): number {
  if (collapse < MELAR * 0.34) return MELAR;
  if (collapse < 0) return velocityPerSec < -1.2 ? MELAR : 0;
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
 * Spring physics collapse bersama (agenda, grid, tombol kembali, Back):
 * kaku 210 / redaman 24 seperti preview yang di-ACC, momentum dari
 * kecepatan jari, reduced-motion = instan.
 */
export function useCollapseSpring(
  collapse: number,
  setCollapse: (value: number) => void,
  setDragging: (dragging: boolean) => void
): (target: number, velocityPerSec?: number) => void {
  const rafRef = useRef<number | null>(null);
  const collapseRef = useRef(collapse);
  collapseRef.current = collapse;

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
        setCollapse(target);
        setDragging(false);
        return;
      }
      let value = collapseRef.current;
      let vel = Math.max(-5, Math.min(5, velocityPerSec));
      let last = performance.now();
      setDragging(true);
      const step = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
        last = now;
        const accel = 210 * (target - value) - 24 * vel;
        vel += accel * dt;
        value += vel * dt;
        if (Math.abs(target - value) < 0.001 && Math.abs(vel) < 0.01) {
          rafRef.current = null;
          setCollapse(target);
          setDragging(false);
          return;
        }
        setCollapse(Math.max(MELAR - 0.04, Math.min(1.08, value)));
        rafRef.current = requestAnimationFrame(step);
      };
      rafRef.current = requestAnimationFrame(step);
    },
    [setCollapse, setDragging]
  );
}

/**
 * Unified vertical swipe handler for the lower area of Month View
 * (agenda, holidays, Islamic notes). Transitions seamlessly between
 * page scrolling and calendar collapse/normal/stretch when scrollY === 0.
 */
export function useVerticalCollapseSwipe(
  collapse: number,
  onCollapseChange: (collapse: number, dragging: boolean) => void,
  onSpringCollapse: (target: number, velocityPerSec?: number) => void,
  onHaptic?: () => void
) {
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
  const collapseRef = useRef(collapse);
  collapseRef.current = collapse;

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
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      if (!drag.mode) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
        if (Math.abs(dx) > Math.abs(dy)) {
          dragRef.current = null;
          return;
        }
        if (drag.inDrawerEdge && dx > 12) {
          dragRef.current = null;
          return;
        }
        movedRef.current = true;
        const shouldScroll =
          (dy > 0 && window.scrollY > 1) ||
          (dy < 0 && collapseRef.current >= 0.99);
        drag.mode = shouldScroll ? 'scroll' : 'collapse';
        drag.lastY = e.clientY;
        try { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); } catch { /* pointer sintetis */ }
        if (drag.mode === 'collapse') {
          onCollapseChange(collapseRef.current, true);
        }
      }
      if (drag.mode === 'scroll') {
        const step = drag.lastY - e.clientY;
        drag.lastY = e.clientY;
        // Pulling down past scrollTop === 0 flows directly into expanding/stretching calendar
        if (step < 0 && window.scrollY <= 1) {
          drag.mode = 'collapse';
          drag.startY = e.clientY;
          drag.startCollapse = collapseRef.current;
          drag.samples = [{ t: performance.now(), collapse: collapseRef.current }];
          onCollapseChange(collapseRef.current, true);
          return;
        }
        // Pulling up continues scrolling smoothly
        window.scrollBy(0, step);
        return;
      }
      const step = drag.lastY - e.clientY;
      drag.lastY = e.clientY;
      // Once collapsed fully to 1 week, continuing to pull up flows smoothly into scrolling
      if (step > 0 && collapseRef.current >= 0.99 && (drag.pending ?? collapseRef.current) >= 0.99) {
        drag.mode = 'scroll';
        onSpringCollapse(1, 0);
        window.scrollBy(0, step);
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
          if (drag.pending !== null) onCollapseChange(drag.pending, true);
        });
      }
    },
    [onCollapseChange, onSpringCollapse]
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
        if (drag.pending !== null) onCollapseChange(drag.pending, true);
        const target = settleCollapseTarget(current, velocity);
        if (target !== drag.startCollapse) onHaptic?.();
        onSpringCollapse(target, velocity);
      }
      window.setTimeout(() => {
        movedRef.current = false;
      }, 60);
    },
    [onCollapseChange, onSpringCollapse, onHaptic]
  );

  const onClickCapture = useCallback((e: React.MouseEvent) => {
    if (movedRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  }, []);

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp,
    onPointerCancel: onPointerUp,
    onClickCapture,
  };
}

