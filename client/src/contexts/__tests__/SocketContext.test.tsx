import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, act, renderHook, waitFor } from '@testing-library/react'
import { SocketProvider, useSocketContext } from '../SocketContext'
import React from 'react'

// Create a mock socket instance
const createMockSocketInstance = () => {
  const eventHandlers: Record<string, ((...args: unknown[]) => void)[]> = {}

  return {
    id: 'test-socket-id',
    on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
      if (!eventHandlers[event]) {
        eventHandlers[event] = []
      }
      eventHandlers[event].push(handler)
      return mockSocketInstance
    }),
    off: vi.fn(),
    emit: vi.fn(),
    connect: vi.fn(),
    close: vi.fn(),
    onAny: vi.fn(),
    // Helper for tests
    __triggerEvent: (event: string, ...args: unknown[]) => {
      eventHandlers[event]?.forEach((handler) => handler(...args))
    },
    __getHandlerCount: (event: string) => eventHandlers[event]?.length || 0,
  }
}

let mockSocketInstance = createMockSocketInstance()

// Mock socket.io-client
vi.mock('socket.io-client', () => ({
  io: vi.fn(() => mockSocketInstance),
}))

describe('SocketContext', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockSocketInstance = createMockSocketInstance()
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  describe('SocketProvider', () => {
    it('should render children', () => {
      render(
        <SocketProvider>
          <div data-testid="child">Child Content</div>
        </SocketProvider>
      )
      expect(screen.getByTestId('child')).toBeInTheDocument()
      expect(screen.getByText('Child Content')).toBeInTheDocument()
    })

    it('should initialize with connecting status', async () => {
      const TestComponent = () => {
        const { status } = useSocketContext()
        return <div data-testid="status">{status}</div>
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      // Initially should be connecting
      expect(screen.getByTestId('status').textContent).toBe('connecting')
    })

    it('should create socket connection on mount', async () => {
      const { io } = await import('socket.io-client')

      render(
        <SocketProvider>
          <div>Test</div>
        </SocketProvider>
      )

      expect(io).toHaveBeenCalled()
    })

    it('should close socket connection on unmount', () => {
      const { unmount } = render(
        <SocketProvider>
          <div>Test</div>
        </SocketProvider>
      )

      unmount()

      expect(mockSocketInstance.close).toHaveBeenCalled()
    })

    it('should set status to connected on connect event', async () => {
      const TestComponent = () => {
        const { status } = useSocketContext()
        return <div data-testid="status">{status}</div>
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      await act(async () => {
        mockSocketInstance.__triggerEvent('connect')
      })

      await waitFor(() => {
        expect(screen.getByTestId('status').textContent).toBe('connected')
      })
    })

    it('should set status to disconnected on disconnect event', async () => {
      const TestComponent = () => {
        const { status } = useSocketContext()
        return <div data-testid="status">{status}</div>
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      // First connect
      await act(async () => {
        mockSocketInstance.__triggerEvent('connect')
      })

      // Then disconnect
      await act(async () => {
        mockSocketInstance.__triggerEvent('disconnect')
      })

      await waitFor(() => {
        expect(screen.getByTestId('status').textContent).toBe('disconnected')
      })
    })

    it('should set status to error on connect_error event', async () => {
      const TestComponent = () => {
        const { status } = useSocketContext()
        return <div data-testid="status">{status}</div>
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      await act(async () => {
        mockSocketInstance.__triggerEvent('connect_error', new Error('Connection failed'))
      })

      await waitFor(() => {
        expect(screen.getByTestId('status').textContent).toBe('error')
      })
    })

    it('should register event listeners for socket events', () => {
      render(
        <SocketProvider>
          <div>Test</div>
        </SocketProvider>
      )

      expect(mockSocketInstance.on).toHaveBeenCalledWith('connect', expect.any(Function))
      expect(mockSocketInstance.on).toHaveBeenCalledWith('disconnect', expect.any(Function))
      expect(mockSocketInstance.on).toHaveBeenCalledWith('connect_error', expect.any(Function))
      expect(mockSocketInstance.on).toHaveBeenCalledWith('connected', expect.any(Function))
    })

    it('should register onAny listener for debugging', () => {
      render(
        <SocketProvider>
          <div>Test</div>
        </SocketProvider>
      )

      expect(mockSocketInstance.onAny).toHaveBeenCalledWith(expect.any(Function))
    })
  })

  describe('useSocketContext', () => {
    it('should throw error when used outside provider', () => {
      const TestComponent = () => {
        useSocketContext()
        return null
      }

      // Suppress console.error for this test
      const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {})

      expect(() => {
        render(<TestComponent />)
      }).toThrow('useSocketContext must be used within a SocketProvider')

      consoleSpy.mockRestore()
    })

    it('should provide socket instance', async () => {
      const TestComponent = () => {
        const { socket } = useSocketContext()
        return <div data-testid="socket">{socket ? 'has-socket' : 'no-socket'}</div>
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      await waitFor(() => {
        expect(screen.getByTestId('socket').textContent).toBe('has-socket')
      })
    })

    it('should provide reconnect function', () => {
      const TestComponent = () => {
        const { reconnect } = useSocketContext()
        return (
          <button onClick={reconnect} data-testid="reconnect">
            Reconnect
          </button>
        )
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      expect(screen.getByTestId('reconnect')).toBeInTheDocument()
    })

    it('should call socket.connect when reconnect is called', async () => {
      const TestComponent = () => {
        const { reconnect } = useSocketContext()
        return (
          <button onClick={reconnect} data-testid="reconnect">
            Reconnect
          </button>
        )
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      await act(async () => {
        screen.getByTestId('reconnect').click()
      })

      expect(mockSocketInstance.connect).toHaveBeenCalled()
    })

    it('should provide status value', () => {
      const TestComponent = () => {
        const { status } = useSocketContext()
        return <div data-testid="status">{status}</div>
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      expect(screen.getByTestId('status')).toBeInTheDocument()
    })
  })

  describe('socket configuration', () => {
    it('should configure socket with correct options', async () => {
      const { io } = await import('socket.io-client')

      render(
        <SocketProvider>
          <div>Test</div>
        </SocketProvider>
      )

      expect(io).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          transports: ['websocket', 'polling'],
          reconnection: true,
          reconnectionAttempts: Infinity,
          reconnectionDelay: 1000,
          reconnectionDelayMax: 30000,
          timeout: 20000,
        })
      )
    })
  })

  describe('multiple children', () => {
    it('should provide context to all children', () => {
      const TestComponent1 = () => {
        const { status } = useSocketContext()
        return <div data-testid="status1">{status}</div>
      }

      const TestComponent2 = () => {
        const { status } = useSocketContext()
        return <div data-testid="status2">{status}</div>
      }

      render(
        <SocketProvider>
          <TestComponent1 />
          <TestComponent2 />
        </SocketProvider>
      )

      expect(screen.getByTestId('status1')).toBeInTheDocument()
      expect(screen.getByTestId('status2')).toBeInTheDocument()
    })

    it('should share same socket instance across children', async () => {
      let socket1: unknown = null
      let socket2: unknown = null

      const TestComponent1 = () => {
        const { socket } = useSocketContext()
        socket1 = socket
        return null
      }

      const TestComponent2 = () => {
        const { socket } = useSocketContext()
        socket2 = socket
        return null
      }

      render(
        <SocketProvider>
          <TestComponent1 />
          <TestComponent2 />
        </SocketProvider>
      )

      await waitFor(() => {
        expect(socket1).toBe(socket2)
      })
    })
  })

  describe('edge cases', () => {
    it('should handle rapid status changes', async () => {
      const TestComponent = () => {
        const { status } = useSocketContext()
        return <div data-testid="status">{status}</div>
      }

      render(
        <SocketProvider>
          <TestComponent />
        </SocketProvider>
      )

      await act(async () => {
        mockSocketInstance.__triggerEvent('connect')
        mockSocketInstance.__triggerEvent('disconnect')
        mockSocketInstance.__triggerEvent('connect')
      })

      await waitFor(() => {
        expect(screen.getByTestId('status').textContent).toBe('connected')
      })
    })

    it('should handle connected server event', async () => {
      const consoleSpy = vi.spyOn(console, 'log').mockImplementation(() => {})

      render(
        <SocketProvider>
          <div>Test</div>
        </SocketProvider>
      )

      await act(async () => {
        mockSocketInstance.__triggerEvent('connected', { message: 'Welcome!' })
      })

      expect(consoleSpy).toHaveBeenCalledWith(
        '👋 Server acknowledged connection:',
        'Welcome!'
      )

      consoleSpy.mockRestore()
    })
  })
})
