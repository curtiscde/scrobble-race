'use client';

import { useMemo, useRef } from 'react';
import type { RaceData } from '@/lib/cache';
import { buildFrames, type Mode } from '@/lib/race/frames';
import {
  monthsPerSecond,
  sliderToSpeed,
  speedToSlider,
} from '@/lib/race/speed';
import { useRaceAnimation } from './useRaceAnimation';

export interface CacheMeta {
  /** Unix seconds. */
  fetchedAt: number;
  saveFailed: boolean;
}

const TOTAL_LABEL: Record<Mode, string> = {
  rolling12: 'plays · last 12 mo',
  cumulative: 'plays so far',
  period: 'plays this period',
};

const DESCRIPTION: Record<Mode, string> = {
  rolling12:
    'A rolling 12-month window, sampled four times a month — your taste as it drifts.',
  cumulative:
    'Running totals since your first scrobble — bars only grow; watch the order fight it out.',
  period:
    'Each period on its own — short, spiky bursts of what you were hammering right then.',
};

const isMode = (v: string): v is Mode => v in TOTAL_LABEL;

export function RaceView({
  data,
  mode,
  msPerStep,
  meta,
  colorFor,
  onModeChange,
  onSpeedChange,
  onRefresh,
  onClearCache,
  onChangeUser,
}: {
  /** Must contain at least one period with plays. */
  data: RaceData;
  mode: Mode;
  msPerStep: number;
  meta: CacheMeta;
  colorFor: (name: string) => string;
  onModeChange: (mode: Mode) => void;
  onSpeedChange: (msPerStep: number) => void;
  onRefresh: () => void;
  onClearCache: () => void;
  onChangeUser: () => void;
}) {
  const frames = useMemo(
    () => buildFrames(data.buckets, data.counts, mode),
    [data, mode],
  );
  const rowsRef = useRef<HTMLDivElement>(null);
  const monthRef = useRef<HTMLSpanElement>(null);
  const yearRef = useRef<HTMLSpanElement>(null);
  const totalRef = useRef<HTMLSpanElement>(null);
  const scrubRef = useRef<HTMLInputElement>(null);
  const { playing, toggle, seek } = useRaceAnimation(
    frames,
    msPerStep,
    colorFor,
    {
      rows: rowsRef,
      month: monthRef,
      year: yearRef,
      total: totalRef,
      scrub: scrubRef,
    },
  );

  const when = new Date(meta.fetchedAt * 1000).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  return (
    <>
      <div className="readout">
        <div className="date">
          <span className="mo" ref={monthRef}>
            JAN
          </span>{' '}
          <span className="yr" ref={yearRef}>
            {frames[0]?.y}
          </span>
        </div>
        <div className="totals">
          <span className="n" ref={totalRef}>
            0
          </span>
          <span className="l">{TOTAL_LABEL[mode]}</span>
        </div>
      </div>
      <div className="chart">
        <div className="rows" ref={rowsRef} />
      </div>
      <div className="transport">
        <button
          className="play"
          aria-label={playing ? 'Pause' : 'Play'}
          onClick={toggle}
        >
          {playing ? '❚❚' : '▶'}
        </button>
        <div className="scrub">
          <input
            type="range"
            id="scrub"
            ref={scrubRef}
            min={0}
            max={frames.length - 1}
            step={0.001}
            defaultValue={0}
            aria-label="Timeline"
            onInput={(e) => seek(parseFloat(e.currentTarget.value))}
          />
        </div>
        <div className="modewrap ctl">
          <select
            aria-label="Chart mode"
            value={mode}
            onChange={(e) => {
              if (isMode(e.target.value)) onModeChange(e.target.value);
            }}
          >
            <option value="rolling12">Rolling 12 months</option>
            <option value="cumulative">Cumulative</option>
            <option value="period">Per period</option>
          </select>
        </div>
        <div className="spdwrap ctl">
          <span>Speed</span>
          <input
            className="spd"
            type="range"
            min={0}
            max={100}
            defaultValue={speedToSlider(msPerStep)}
            aria-label="Speed"
            onInput={(e) =>
              onSpeedChange(sliderToSpeed(parseFloat(e.currentTarget.value)))
            }
          />
        </div>
      </div>
      <div className="hint">
        {DESCRIPTION[mode]} · {monthsPerSecond(msPerStep)} months/sec
      </div>
      <div className="meta">
        Data cached {when} ·{' '}
        <button className="link" onClick={onRefresh}>
          ↻ Refresh
        </button>{' '}
        ·{' '}
        <button className="link" onClick={onClearCache}>
          🗑 Clear cache
        </button>{' '}
        ·{' '}
        <button className="link" onClick={onChangeUser}>
          ⚙ Change username
        </button>
        {meta.saveFailed && (
          <>
            {' '}
            ·{' '}
            <span className="warn">
              too big to cache — will refetch next time
            </span>
          </>
        )}
      </div>
    </>
  );
}
