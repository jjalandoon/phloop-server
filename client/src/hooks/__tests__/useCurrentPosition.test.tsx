import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useCurrentPosition } from '../useCurrentPosition'
import { createMockSocket } from '../../test/mocks'

// Create a fresh mock socket for each test
let mockSocket = createMockSocket()

vi.mock('../../contexts/SocketContext', () => ({
  useSocketContext: () => ({
    socket: mockSocket,
    status: 'connected',
    reconnect: vi.fn(),
  }),
}))

describe('useCurrentPosition', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    mockSocket = createMockSocket()
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('initial state', () => {
    it('should have null currentPosition initially', () => {
      const { result } = renderHook(() => useCurrentPosition())
      expect(result.current.currentPosition).toBeNull()
    })

    it('should have null previousPosition initially', () => {
      const { result } = renderHook(() => useCurrentPosition())
      expect(result.current.previousPosition).toBeNull()
    })

    it('should be loading initially', () => {
      const { result } = renderHook(() => useCurrentPosition())
      expect(result.current.isLoading).toBe(true)
    })
  })

  describe('current_position_update event handling', () => {
    it('should update currentPosition when event is received', () => {
      const { result } = renderHook(() => useCurrentPosition())

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-123',
          coordinates: [120.5, 14.5],
          heading: 90,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      expect(result.current.currentPosition).toEqual({
        panoId: 'pano-123',
        coordinates: [120.5, 14.5],
        heading: 90,
        timestamp: '2024-01-01T00:00:00Z',
      })
    })

    it('should set isLoading to false after receiving position', () => {
      const { result } = renderHook(() => useCurrentPosition())

      expect(result.current.isLoading).toBe(true)

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-123',
          coordinates: [120.5, 14.5],
          heading: 90,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      expect(result.current.isLoading).toBe(false)
    })

    it('should store previous position when current position is updated', () => {
      const { result } = renderHook(() => useCurrentPosition())

      // First position update
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-1',
          coordinates: [120.0, 14.0],
          heading: 0,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      expect(result.current.previousPosition).toBeNull()

      // Second position update
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-2',
          coordinates: [121.0, 15.0],
          heading: 90,
          timestamp: '2024-01-01T00:00:01Z',
        })
      })

      expect(result.current.previousPosition).toEqual({
        panoId: 'pano-1',
        coordinates: [120.0, 14.0],
        heading: 0,
        timestamp: '2024-01-01T00:00:00Z',
      })
    })

    it('should clear previousPosition after 1.5 seconds', () => {
      const { result } = renderHook(() => useCurrentPosition())

      // First position
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-1',
          coordinates: [120.0, 14.0],
          heading: 0,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      // Second position to trigger previousPosition
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-2',
          coordinates: [121.0, 15.0],
          heading: 90,
          timestamp: '2024-01-01T00:00:01Z',
        })
      })

      expect(result.current.previousPosition).not.toBeNull()

      // Advance time by 1.5 seconds
      act(() => {
        vi.advanceTimersByTime(1500)
      })

      expect(result.current.previousPosition).toBeNull()
    })

    it('should reset the previousPosition timeout on rapid updates', () => {
      const { result } = renderHook(() => useCurrentPosition())

      // First position
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-1',
          coordinates: [120.0, 14.0],
          heading: 0,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      // Second position
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-2',
          coordinates: [121.0, 15.0],
          heading: 90,
          timestamp: '2024-01-01T00:00:01Z',
        })
      })

      // Wait 1 second
      act(() => {
        vi.advanceTimersByTime(1000)
      })

      // Third position before timeout
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-3',
          coordinates: [122.0, 16.0],
          heading: 180,
          timestamp: '2024-01-01T00:00:02Z',
        })
      })

      // Previous should be pano-2 now
      expect(result.current.previousPosition?.panoId).toBe('pano-2')

      // Wait another 1 second (1.5 total from third update hasn't elapsed)
      act(() => {
        vi.advanceTimersByTime(1000)
      })

      // Still should have previousPosition
      expect(result.current.previousPosition?.panoId).toBe('pano-2')

      // Wait final 0.5 seconds
      act(() => {
        vi.advanceTimersByTime(500)
      })

      // Now it should be cleared
      expect(result.current.previousPosition).toBeNull()
    })

    it('should handle multiple rapid updates correctly', () => {
      const { result } = renderHook(() => useCurrentPosition())

      const positions = [
        { panoId: 'pano-1', coordinates: [120, 14] as [number, number], heading: 0 },
        { panoId: 'pano-2', coordinates: [121, 15] as [number, number], heading: 45 },
        { panoId: 'pano-3', coordinates: [122, 16] as [number, number], heading: 90 },
        { panoId: 'pano-4', coordinates: [123, 17] as [number, number], heading: 135 },
      ]

      positions.forEach((pos, index) => {
        act(() => {
          mockSocket.__emit('current_position_update', {
            ...pos,
            timestamp: `2024-01-01T00:00:0${index}Z`,
          })
        })
      })

      // Current should be the last position
      expect(result.current.currentPosition?.panoId).toBe('pano-4')

      // Previous should be the second to last
      expect(result.current.previousPosition?.panoId).toBe('pano-3')
    })
  })

  describe('initial load timeout', () => {
    it('should set isLoading to false after 3 seconds if no position received', () => {
      const { result } = renderHook(() => useCurrentPosition())

      expect(result.current.isLoading).toBe(true)

      act(() => {
        vi.advanceTimersByTime(3000)
      })

      expect(result.current.isLoading).toBe(false)
      expect(result.current.currentPosition).toBeNull()
    })

    it('should not change isLoading if position was received before timeout', () => {
      const { result } = renderHook(() => useCurrentPosition())

      // Receive position after 1 second
      act(() => {
        vi.advanceTimersByTime(1000)
      })

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-1',
          coordinates: [120, 14],
          heading: 0,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      expect(result.current.isLoading).toBe(false)

      // Advance past the timeout
      act(() => {
        vi.advanceTimersByTime(3000)
      })

      // Should still not be loading
      expect(result.current.isLoading).toBe(false)
      expect(result.current.currentPosition).not.toBeNull()
    })
  })

  describe('event listener management', () => {
    it('should attach event listener on mount', () => {
      renderHook(() => useCurrentPosition())

      expect(mockSocket.on).toHaveBeenCalledWith(
        'current_position_update',
        expect.any(Function)
      )
    })

    it('should remove event listener on unmount', () => {
      const { unmount } = renderHook(() => useCurrentPosition())

      unmount()

      expect(mockSocket.off).toHaveBeenCalledWith(
        'current_position_update',
        expect.any(Function)
      )
    })

    it('should clear timeouts on unmount', () => {
      const { result, unmount } = renderHook(() => useCurrentPosition())

      // Setup a previous position timeout
      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-1',
          coordinates: [120, 14],
          heading: 0,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'pano-2',
          coordinates: [121, 15],
          heading: 90,
          timestamp: '2024-01-01T00:00:01Z',
        })
      })

      expect(result.current.previousPosition).not.toBeNull()

      // Unmount should clear the timeout
      unmount()

      // No errors should occur
    })
  })

  describe('edge cases', () => {
    it('should handle position with zero coordinates', () => {
      const { result } = renderHook(() => useCurrentPosition())

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'equator-meridian',
          coordinates: [0, 0],
          heading: 0,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      expect(result.current.currentPosition).toEqual({
        panoId: 'equator-meridian',
        coordinates: [0, 0],
        heading: 0,
        timestamp: '2024-01-01T00:00:00Z',
      })
    })

    it('should handle negative coordinates', () => {
      const { result } = renderHook(() => useCurrentPosition())

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'southern-west',
          coordinates: [-122.4194, -37.7749],
          heading: 270,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      expect(result.current.currentPosition?.coordinates).toEqual([-122.4194, -37.7749])
    })

    it('should handle heading at boundaries (0, 360)', () => {
      const { result } = renderHook(() => useCurrentPosition())

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'north',
          coordinates: [0, 0],
          heading: 0,
          timestamp: '2024-01-01T00:00:00Z',
        })
      })

      expect(result.current.currentPosition?.heading).toBe(0)

      act(() => {
        mockSocket.__emit('current_position_update', {
          panoId: 'almost-north',
          coordinates: [0, 0],
          heading: 359.99,
          timestamp: '2024-01-01T00:00:01Z',
        })
      })

      expect(result.current.currentPosition?.heading).toBe(359.99)
    })
  })
})
