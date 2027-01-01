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
