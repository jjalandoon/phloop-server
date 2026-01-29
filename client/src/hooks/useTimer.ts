import { useState, useEffect, useRef } from 'react';

interface TimerInfo {
  startTime: number;
  durationMs: number;
  remainingMs: number;
  elapsedMs: number;
}

export function useTimer(timerInfo: TimerInfo | null) {
  const [timeRemaining, setTimeRemaining] = useState(7);
  const [progress, setProgress] = useState(100); // 0-100%
  const lastStartTimeRef = useRef<number | null>(null);

  useEffect(() => {
    if (!timerInfo) {
      console.log('⏱️ No timer info available');
      return;
    }

    const { startTime, durationMs } = timerInfo;

    // Check if this is a new cycle (startTime changed)
    const isNewCycle = lastStartTimeRef.current !== startTime;
    lastStartTimeRef.current = startTime;

    if (isNewCycle) {
      console.log('⏱️ NEW CYCLE - Timer resetting! Server data:', {
        startTime: new Date(startTime).toISOString(),
        durationMs,
        remainingMs: timerInfo.remainingMs,
      });
    }

    // Calculate current values
    const updateTimer = () => {
      const now = Date.now();
      const elapsed = now - startTime;
      const remaining = Math.max(0, durationMs - elapsed);
      const seconds = Math.ceil(remaining / 1000);
      const progressPercent = (remaining / durationMs) * 100;

      setTimeRemaining(seconds);
      setProgress(progressPercent);

      return remaining;
    };

    // Immediately update on mount/startTime change
    const initialRemaining = updateTimer();

    if (initialRemaining === 0) {
      console.log('⏱️ Timer already expired');
      return;
    }

    // Then start the interval for continuous updates
    const interval = setInterval(() => {
      const remaining = updateTimer();

      if (remaining === 0) {
        console.log('⏱️ Timer reached 0, stopping interval');
        clearInterval(interval);
      }
    }, 100);

    return () => {
      clearInterval(interval);
    };
  }, [timerInfo?.startTime, timerInfo?.durationMs]);

  return { timeRemaining, progress };
}
