import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Board, SolveStep } from '../types/sudoku';
import { type Frame, Playback } from '../utils/playback';

export interface PlaybackControls {
  position: number;
  length: number;
  frame: Frame;
  step: SolveStep | null;
  playing: boolean;
  speed: number;
  setSpeed: (s: number) => void;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  forward: () => void;
  back: () => void;
  seek: (p: number) => void;
  toStart: () => void;
  toEnd: () => void;
}

/** Drives a recorded solve forward in time. `speed` is in steps per second. */
export function usePlayback(board: Board, steps: SolveStep[]): PlaybackControls {
  const playback = useMemo(() => new Playback(board, steps), [board, steps]);
  const [position, setPosition] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(30);
  const carry = useRef(0);

  // New recording: rewind, autoplay, and pick a speed that finishes in roughly 20 seconds.
  useEffect(() => {
    setPosition(0);
    setPlaying(steps.length > 0);
    setSpeed(Math.max(10, Math.min(2000, Math.round(steps.length / 20))));
    carry.current = 0;
  }, [playback, steps.length]);

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      carry.current += dt * speed;
      const advance = Math.floor(carry.current);
      if (advance > 0) {
        carry.current -= advance;
        setPosition((p) => Math.min(p + advance, playback.length));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, speed, playback]);

  useEffect(() => {
    if (playing && position >= playback.length) setPlaying(false);
  }, [playing, position, playback]);

  const frame = useMemo(() => playback.frameAt(position), [playback, position]);
  const clamp = useCallback((p: number) => Math.max(0, Math.min(p, playback.length)), [playback]);

  return {
    position,
    length: playback.length,
    frame,
    step: playback.stepAt(position),
    playing,
    speed,
    setSpeed,
    play: () => {
      if (position >= playback.length) setPosition(0);
      setPlaying(true);
    },
    pause: () => setPlaying(false),
    toggle: () => {
      if (playing) setPlaying(false);
      else {
        if (position >= playback.length) setPosition(0);
        setPlaying(true);
      }
    },
    forward: () => {
      setPlaying(false);
      setPosition((p) => clamp(p + 1));
    },
    back: () => {
      setPlaying(false);
      setPosition((p) => clamp(p - 1));
    },
    seek: (p: number) => setPosition(clamp(p)),
    toStart: () => {
      setPlaying(false);
      setPosition(0);
    },
    toEnd: () => {
      setPlaying(false);
      setPosition(playback.length);
    },
  };
}
