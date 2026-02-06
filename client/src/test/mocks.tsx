import React from 'react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

type EventHandler = (...args: unknown[]) => void

export function createMockSocket() {
  const eventHandlers: Record<string, EventHandler[]> = {}

  const socket = {
    id: 'mock-socket-id',
    connected: true,
    on: vi.fn((event: string, handler: EventHandler) => {
      if (!eventHandlers[event]) {
        eventHandlers[event] = []
      }
      eventHandlers[event].push(handler)
      return socket
    }),
    off: vi.fn((event: string, handler: EventHandler) => {
      if (eventHandlers[event]) {
        eventHandlers[event] = eventHandlers[event].filter((h) => h !== handler)
      }
      return socket
    }),
    emit: vi.fn(),
    connect: vi.fn(),
    close: vi.fn(),
    onAny: vi.fn(),
    // Helper to simulate receiving events
    __emit: (event: string, ...args: unknown[]) => {
      const handlers = eventHandlers[event]
      if (handlers) {
        handlers.forEach((handler) => handler(...args))
      }
    },
    __getHandlers: (event: string) => eventHandlers[event] || [],
  }

  return socket
}

export type MockSocket = ReturnType<typeof createMockSocket>

interface MockSocketContextProps {
  children: ReactNode
  socket?: MockSocket | null
  status?: 'connecting' | 'connected' | 'disconnected' | 'error'
}

export const MockSocketContext = React.createContext<{
  socket: MockSocket | null
  status: 'connecting' | 'connected' | 'disconnected' | 'error'
  reconnect: () => void
} | undefined>(undefined)

export function MockSocketProvider({
  children,
  socket = null,
  status = 'connected',
}: MockSocketContextProps) {
  return (
    <MockSocketContext.Provider
      value={{
        socket: socket as unknown as MockSocket,
        status,
        reconnect: vi.fn(),
      }}
    >
      {children}
    </MockSocketContext.Provider>
  )
}

// Mock for the actual SocketContext
export const mockSocketContextValue = (socket: MockSocket | null, status = 'connected' as const) => ({
  socket,
  status,
  reconnect: vi.fn(),
})
