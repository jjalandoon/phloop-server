import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useTimer } from '../useTimer'

describe('useTimer', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('initial state', () => {
    it('should return default values when timerInfo is null', () => {
      const { result } = renderHook(() => useTimer(null))

      expect(result.current.timeRemaining).toBe(7)
      expect(result.current.progress).toBe(100)
    })

    it('should return calculated values when timerInfo is provided', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      expect(result.current.timeRemaining).toBe(7)
      expect(result.current.progress).toBe(100)
    })
  })

  describe('countdown behavior', () => {
    it('should decrement timeRemaining as time passes', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      expect(result.current.timeRemaining).toBe(7)

      // Advance time by 1 second
      act(() => {
        vi.advanceTimersByTime(1000)
      })

      expect(result.current.timeRemaining).toBe(6)
    })

    it('should update progress as time passes', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      expect(result.current.progress).toBe(100)

      // Advance time by 3.5 seconds (half of 7 seconds)
      act(() => {
        vi.advanceTimersByTime(3500)
      })

      expect(result.current.progress).toBeCloseTo(50, 0)
    })

    it('should stop at 0 when timer expires', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      // Advance past the duration
      act(() => {
        vi.advanceTimersByTime(8000)
      })

      expect(result.current.timeRemaining).toBe(0)
      expect(result.current.progress).toBe(0)
    })

    it('should not go below 0', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      // Advance way past the duration
      act(() => {
        vi.advanceTimersByTime(20000)
      })

      expect(result.current.timeRemaining).toBe(0)
      expect(result.current.progress).toBe(0)
    })
  })

  describe('new cycle detection', () => {
    it('should reset when startTime changes', () => {
      const now = Date.now()
      let timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result, rerender } = renderHook(
        ({ info }) => useTimer(info),
        { initialProps: { info: timerInfo } }
      )

      // Let timer run for 3 seconds
      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(result.current.timeRemaining).toBe(4)

      // Start a new cycle with new startTime
      const newStartTime = Date.now()
      timerInfo = {
        startTime: newStartTime,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      rerender({ info: timerInfo })

      expect(result.current.timeRemaining).toBe(7)
      expect(result.current.progress).toBe(100)
    })
  })

  describe('timer with elapsed time', () => {
    it('should calculate correctly when timer starts with elapsed time', () => {
      const now = Date.now()
      // Timer started 2 seconds ago
      const timerInfo = {
        startTime: now - 2000,
        durationMs: 7000,
        remainingMs: 5000,
        elapsedMs: 2000,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      expect(result.current.timeRemaining).toBe(5)
    })

    it('should handle already expired timer', () => {
      const now = Date.now()
      // Timer started 10 seconds ago (already expired)
      const timerInfo = {
        startTime: now - 10000,
        durationMs: 7000,
        remainingMs: 0,
        elapsedMs: 10000,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      expect(result.current.timeRemaining).toBe(0)
      expect(result.current.progress).toBe(0)
    })
  })

  describe('interval updates', () => {
    it('should update at 100ms intervals', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      // Progress should update smoothly
      act(() => {
        vi.advanceTimersByTime(100)
      })

      // After 100ms, progress should be roughly 98.6%
      expect(result.current.progress).toBeGreaterThan(98)
      expect(result.current.progress).toBeLessThan(100)
    })
  })

  describe('cleanup', () => {
    it('should clear interval on unmount', () => {
      const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval')

      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { unmount } = renderHook(() => useTimer(timerInfo))

      unmount()

      expect(clearIntervalSpy).toHaveBeenCalled()
      clearIntervalSpy.mockRestore()
    })

    it('should clear interval when timer expires', () => {
      const clearIntervalSpy = vi.spyOn(globalThis, 'clearInterval')

      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      renderHook(() => useTimer(timerInfo))

      // Advance to expiration
      act(() => {
        vi.advanceTimersByTime(7100)
      })

      expect(clearIntervalSpy).toHaveBeenCalled()
      clearIntervalSpy.mockRestore()
    })
  })

  describe('different durations', () => {
    it('should work with shorter duration', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 3000,
        remainingMs: 3000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      expect(result.current.timeRemaining).toBe(3)

      act(() => {
        vi.advanceTimersByTime(1500)
      })

      expect(result.current.progress).toBeCloseTo(50, 0)
    })

    it('should work with longer duration', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 30000,
        remainingMs: 30000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      expect(result.current.timeRemaining).toBe(30)

      act(() => {
        vi.advanceTimersByTime(15000)
      })

      expect(result.current.timeRemaining).toBe(15)
      expect(result.current.progress).toBeCloseTo(50, 0)
    })
  })

  describe('edge cases', () => {
    it('should handle durationMs of 0', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 0,
        remainingMs: 0,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      expect(result.current.timeRemaining).toBe(0)
    })

    it('should handle timerInfo changing from null to valid', () => {
      const { result, rerender } = renderHook(
        ({ info }) => useTimer(info),
        { initialProps: { info: null as Parameters<typeof useTimer>[0] } }
      )

      expect(result.current.timeRemaining).toBe(7)
      expect(result.current.progress).toBe(100)

      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 5000,
        remainingMs: 5000,
        elapsedMs: 0,
      }

      rerender({ info: timerInfo })

      expect(result.current.timeRemaining).toBe(5)
      expect(result.current.progress).toBe(100)
    })

    it('should handle timerInfo changing from valid to null', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result, rerender } = renderHook(
        ({ info }) => useTimer(info),
        { initialProps: { info: timerInfo as Parameters<typeof useTimer>[0] } }
      )

      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(result.current.timeRemaining).toBe(4)

      rerender({ info: null })

      // Values should retain their last state when timerInfo becomes null
      expect(result.current.timeRemaining).toBe(4)
    })
  })

  describe('timeRemaining ceiling', () => {
    it('should use ceiling for timeRemaining (rounds up)', () => {
      const now = Date.now()
      const timerInfo = {
        startTime: now,
        durationMs: 7000,
        remainingMs: 7000,
        elapsedMs: 0,
      }

      const { result } = renderHook(() => useTimer(timerInfo))

      // Advance by 100ms (6.9 seconds remaining)
      act(() => {
        vi.advanceTimersByTime(100)
      })

      // Should round up to 7
      expect(result.current.timeRemaining).toBe(7)

      // Advance to 6.1 seconds remaining
      act(() => {
        vi.advanceTimersByTime(800)
      })

      // Should round up to 7
      expect(result.current.timeRemaining).toBe(7)

      // Advance to 5.9 seconds remaining
      act(() => {
        vi.advanceTimersByTime(200)
      })

      // Should round up to 6
      expect(result.current.timeRemaining).toBe(6)
    })
  })
})
