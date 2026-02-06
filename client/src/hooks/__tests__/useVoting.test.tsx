import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act, waitFor } from '@testing-library/react'
import { useVoting } from '../useVoting'
import { createMockSocket, type MockSocket } from '../../test/mocks'
import React from 'react'
import type { ReactNode } from 'react'

// Mock the SocketContext module
const mockSocket = createMockSocket()
let mockStatus: 'connecting' | 'connected' | 'disconnected' | 'error' = 'connected'

vi.mock('../../contexts/SocketContext', () => ({
  useSocketContext: () => ({
    socket: mockSocket,
    status: mockStatus,
    reconnect: vi.fn(),
  }),
}))

describe('useVoting', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.clearAllMocks()
    mockStatus = 'connected'
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('initial state', () => {
    it('should have empty directions initially', () => {
      const { result } = renderHook(() => useVoting())
      expect(result.current.directions).toEqual([])
    })

    it('should not be a dead end initially', () => {
      const { result } = renderHook(() => useVoting())
      expect(result.current.isDeadEnd).toBe(false)
    })

    it('should have no voted pano initially', () => {
      const { result } = renderHook(() => useVoting())
      expect(result.current.votedPano).toBeNull()
    })

    it('should be able to vote initially', () => {
      const { result } = renderHook(() => useVoting())
      expect(result.current.canVote).toBe(true)
    })

    it('should have null timer info initially', () => {
      const { result } = renderHook(() => useVoting())
      expect(result.current.timerInfo).toBeNull()
    })

    it('should have null feedback initially', () => {
      const { result } = renderHook(() => useVoting())
      expect(result.current.feedback).toBeNull()
    })

    it('should expose connection status', () => {
      const { result } = renderHook(() => useVoting())
      expect(result.current.connectionStatus).toBe('connected')
    })
  })

  describe('vote_cycle event handling', () => {
    it('should update directions when vote_cycle event is received', async () => {
      const { result } = renderHook(() => useVoting())

      const mockDirections = [
        { pano: 'pano-1', label: 'North', heading: 0 },
        { pano: 'pano-2', label: 'South', heading: 180 },
      ]

      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: mockDirections,
          isDeadEnd: false,
          timestamp: '2024-01-01T00:00:00Z',
          timer: {
            startTime: Date.now(),
            durationMs: 7000,
            remainingMs: 7000,
            elapsedMs: 0,
          },
        })
      })

      expect(result.current.directions).toEqual(mockDirections)
    })

    it('should update isDeadEnd when vote_cycle indicates dead end', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [],
          isDeadEnd: true,
          timestamp: '2024-01-01T00:00:00Z',
          timer: {
            startTime: Date.now(),
            durationMs: 7000,
            remainingMs: 7000,
            elapsedMs: 0,
          },
        })
      })

      expect(result.current.isDeadEnd).toBe(true)
    })

    it('should update timer info when vote_cycle event is received', () => {
      const { result } = renderHook(() => useVoting())

      const timerInfo = {
        startTime: 1704067200000,
        durationMs: 7000,
        remainingMs: 5000,
        elapsedMs: 2000,
      }

      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [],
          isDeadEnd: false,
          timestamp: '2024-01-01T00:00:00Z',
          timer: timerInfo,
        })
      })

      expect(result.current.timerInfo).toEqual(timerInfo)
    })

    it('should reset votedPano when new cycle starts', () => {
      const { result } = renderHook(() => useVoting())

      // First, simulate a vote
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [{ pano: 'pano-1', label: 'North', heading: 0 }],
          isDeadEnd: false,
          timestamp: '2024-01-01T00:00:00Z',
          timer: { startTime: Date.now(), durationMs: 7000, remainingMs: 7000, elapsedMs: 0 },
        })
      })

      act(() => {
        result.current.vote('pano-1')
      })

      expect(result.current.votedPano).toBe('pano-1')

      // New cycle should reset votedPano
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [{ pano: 'pano-2', label: 'South', heading: 180 }],
          isDeadEnd: false,
          timestamp: '2024-01-01T00:00:01Z',
          timer: { startTime: Date.now(), durationMs: 7000, remainingMs: 7000, elapsedMs: 0 },
        })
      })

      expect(result.current.votedPano).toBeNull()
      expect(result.current.canVote).toBe(true)
    })

    it('should handle missing isDeadEnd field (defaults to false)', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [],
          timestamp: '2024-01-01T00:00:00Z',
          timer: { startTime: Date.now(), durationMs: 7000, remainingMs: 7000, elapsedMs: 0 },
        })
      })

      expect(result.current.isDeadEnd).toBe(false)
    })
  })

  describe('vote function', () => {
    beforeEach(() => {
      const { result } = renderHook(() => useVoting())
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [
            { pano: 'pano-north', label: 'North', heading: 0 },
            { pano: 'pano-south', label: 'South', heading: 180 },
          ],
          isDeadEnd: false,
          timestamp: '2024-01-01T00:00:00Z',
          timer: { startTime: Date.now(), durationMs: 7000, remainingMs: 7000, elapsedMs: 0 },
        })
      })
    })

    it('should emit vote event to socket', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        result.current.vote('pano-north')
      })

      expect(mockSocket.emit).toHaveBeenCalledWith(
        'vote',
        { pano: 'pano-north' },
        expect.any(Function)
      )
    })

    it('should set votedPano when vote is called', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        result.current.vote('pano-north')
      })

      expect(result.current.votedPano).toBe('pano-north')
    })

    it('should set canVote to false after voting', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        result.current.vote('pano-north')
      })

      expect(result.current.canVote).toBe(false)
    })

    it('should not emit vote if already voted', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        result.current.vote('pano-north')
      })

      mockSocket.emit.mockClear()

      act(() => {
        result.current.vote('pano-south')
      })

      expect(mockSocket.emit).not.toHaveBeenCalled()
    })
  })

  describe('vote_success event handling', () => {
    it('should set success feedback when vote_success is received', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        mockSocket.__emit('vote_success', {
          message: 'Vote recorded successfully',
          pano: 'pano-1',
        })
      })

      expect(result.current.feedback).toEqual({
        type: 'success',
        message: 'Vote recorded successfully',
      })
    })

    it('should clear feedback after 3 seconds', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        mockSocket.__emit('vote_success', {
          message: 'Vote recorded successfully',
          pano: 'pano-1',
        })
      })

      expect(result.current.feedback).not.toBeNull()

      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(result.current.feedback).toBeNull()
    })
  })

  describe('vote_error event handling', () => {
    it('should set error feedback when vote_error is received', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        mockSocket.__emit('vote_error', {
          message: 'You have already voted this cycle',
        })
      })

      expect(result.current.feedback).toEqual({
        type: 'error',
        message: 'You have already voted this cycle',
      })
    })

    it('should reset votedPano when vote_error is received', () => {
      const { result } = renderHook(() => useVoting())

      // Simulate voting
      act(() => {
        mockSocket.__emit('vote_cycle', {
          directions: [{ pano: 'pano-1', label: 'North', heading: 0 }],
          isDeadEnd: false,
          timestamp: '2024-01-01T00:00:00Z',
          timer: { startTime: Date.now(), durationMs: 7000, remainingMs: 7000, elapsedMs: 0 },
        })
      })

      act(() => {
        result.current.vote('pano-1')
      })

      expect(result.current.votedPano).toBe('pano-1')

      // Error should reset votedPano
      act(() => {
        mockSocket.__emit('vote_error', {
          message: 'Invalid pano ID',
        })
      })

      expect(result.current.votedPano).toBeNull()
      expect(result.current.canVote).toBe(true)
    })

    it('should clear error feedback after 3 seconds', () => {
      const { result } = renderHook(() => useVoting())

      act(() => {
        mockSocket.__emit('vote_error', {
          message: 'Error occurred',
        })
      })

      expect(result.current.feedback).not.toBeNull()

      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(result.current.feedback).toBeNull()
    })
  })

  describe('event listener cleanup', () => {
    it('should attach event listeners on mount', () => {
      renderHook(() => useVoting())

      expect(mockSocket.on).toHaveBeenCalledWith('vote_cycle', expect.any(Function))
      expect(mockSocket.on).toHaveBeenCalledWith('vote_success', expect.any(Function))
      expect(mockSocket.on).toHaveBeenCalledWith('vote_error', expect.any(Function))
    })

    it('should remove event listeners on unmount', () => {
      const { unmount } = renderHook(() => useVoting())

      unmount()

      expect(mockSocket.off).toHaveBeenCalledWith('vote_cycle', expect.any(Function))
      expect(mockSocket.off).toHaveBeenCalledWith('vote_success', expect.any(Function))
      expect(mockSocket.off).toHaveBeenCalledWith('vote_error', expect.any(Function))
    })
  })

  describe('reconnect function', () => {
    it('should expose reconnect function', () => {
      const { result } = renderHook(() => useVoting())
      expect(typeof result.current.reconnect).toBe('function')
    })
  })

  describe('feedback timeout management', () => {
    it('should cancel previous timeout when new feedback arrives', () => {
      const { result } = renderHook(() => useVoting())

      // First feedback
      act(() => {
        mockSocket.__emit('vote_success', {
          message: 'First message',
          pano: 'pano-1',
        })
      })

      // Wait 2 seconds
      act(() => {
        vi.advanceTimersByTime(2000)
      })

      // Second feedback before first timeout
      act(() => {
        mockSocket.__emit('vote_success', {
          message: 'Second message',
          pano: 'pano-2',
        })
      })

      expect(result.current.feedback?.message).toBe('Second message')

      // Wait 2 more seconds (4 total from first, 2 from second)
      act(() => {
        vi.advanceTimersByTime(2000)
      })

      // Feedback should still be present (second timeout hasn't elapsed yet)
      expect(result.current.feedback?.message).toBe('Second message')

      // Wait 1 more second (3 total from second feedback)
      act(() => {
        vi.advanceTimersByTime(1000)
      })

      // Now it should be cleared
      expect(result.current.feedback).toBeNull()
    })
  })
})
