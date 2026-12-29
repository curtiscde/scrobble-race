'use client';

import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { shade } from '@/lib/race/color';
import { MONTHS } from '@/lib/race/constants';
import type { Frame } from '@/lib/race/frames';
import { computeRows } from '@/lib/race/interpolate';

/** The elements the animation writes to directly, outside React. */
export interface RaceRefs {
  rows: RefObject<HTMLDivElement | null>;
  month: RefObject<HTMLSpanElement | null>;
  year: RefObject<HTMLSpanElement | null>;
  total: RefObject<HTMLSpanElement | null>;
  scrub: RefObject<HTMLInputElement | null>;
}

interface RowEls {
  el: HTMLDivElement;
  rank: HTMLDivElement;
  fill: HTMLDivElement;
  count: HTMLDivElement;
}

function createRow(name: string, color: string): RowEls {
  const div = (className: string) => {
    const d = document.createElement('div');
    d.className = className;
    return d;
  };
  const el = div('row');
  const rank = div('rank');
  const track = div('track');
  const fill = div('fill');
  const label = div('name');
  const count = div('count');
  fill.style.background = `linear-gradient(90deg, ${color}, ${shade(color, -14)})`;
  label.textContent = name;
  track.append(fill, label);
  el.append(rank, track, count);
  return { el, rank, fill, count };
}

/**
 * Drives the race with requestAnimationFrame, writing bars straight to the
 * page through refs so React doesn't re-render 60 times a second.
 */
export function useRaceAnimation(
  frames: Frame[],
  msPerStep: number,
  colorFor: (name: string) => string,
  refs: RaceRefs,
) {
  const [playing, setPlaying] = useState(true);
  const playingRef = useRef(true);
  const frameIdx = useRef(0);
  const pool = useRef(new Map<string, RowEls>());
  const latest = useRef({ frames, msPerStep, colorFor, refs });
  useLayoutEffect(() => {
    latest.current = { frames, msPerStep, colorFor, refs };
  });

  const draw = useCallback(() => {
    const { frames, colorFor, refs } = latest.current;
    const view = computeRows(frames, frameIdx.current);
    const rows = refs.rows.current;
    if (!view || !rows) return;

    const rowH = parseFloat(
      getComputedStyle(document.documentElement).getPropertyValue('--rowH'),
    );
    const active = new Set<string>();
    for (const row of view.rows) {
      active.add(row.name);
      let r = pool.current.get(row.name);
      if (!r) {
        r = createRow(row.name, colorFor(row.name));
        rows.appendChild(r.el);
        pool.current.set(row.name, r);
      }
      r.el.style.transform = `translateY(${row.rank * rowH}px)`;
      r.el.style.opacity = String(row.opacity);
      r.el.classList.toggle('leader', row.rank === 0);
      r.rank.textContent = row.label;
      r.fill.style.width = `${row.widthPct}%`;
      r.count.textContent = Math.round(row.value).toLocaleString();
    }
    for (const [name, r] of pool.current) {
      if (!active.has(name)) {
        r.el.style.opacity = '0';
        r.el.classList.remove('leader');
      }
    }

    if (refs.month.current) refs.month.current.textContent = MONTHS[view.mo]!;
    if (refs.year.current) refs.year.current.textContent = String(view.y);
    if (refs.total.current) {
      refs.total.current.textContent = view.total.toLocaleString();
    }
  }, []);

  const setPlayingBoth = useCallback((p: boolean) => {
    playingRef.current = p;
    setPlaying(p);
  }, []);

  const pause = useCallback(() => setPlayingBoth(false), [setPlayingBoth]);

  const play = useCallback(() => {
    const last = latest.current.frames.length - 1;
    if (frameIdx.current >= last) frameIdx.current = 0;
    setPlayingBoth(true);
  }, [setPlayingBoth]);

  const seek = useCallback(
    (idx: number) => {
      pause();
      frameIdx.current = idx;
      draw();
    },
    [draw, pause],
  );

  // A new set of frames (mode change): start the rows afresh, keep the position.
  useLayoutEffect(() => {
    frameIdx.current = Math.min(frameIdx.current, frames.length - 1);
    if (refs.rows.current) refs.rows.current.replaceChildren();
    pool.current.clear();
    draw();
  }, [frames, draw, refs.rows]);

  useEffect(() => {
    let lastT: number | null = null;
    let id = requestAnimationFrame(function loop(t) {
      id = requestAnimationFrame(loop);
      let dt = lastT === null ? 0 : t - lastT;
      lastT = t;
      if (!playingRef.current) return;
      if (dt < 0 || dt > 1000) dt = 16;
      const { frames, msPerStep, refs } = latest.current;
      const last = frames.length - 1;
      frameIdx.current += dt / msPerStep;
      if (frameIdx.current >= last) {
        frameIdx.current = last;
        pause();
      }
      if (refs.scrub.current) {
        refs.scrub.current.value = String(frameIdx.current);
      }
      draw();
    });
    return () => cancelAnimationFrame(id);
  }, [draw, pause]);

  return {
    playing,
    toggle: () => (playingRef.current ? pause() : play()),
    seek,
  };
}
