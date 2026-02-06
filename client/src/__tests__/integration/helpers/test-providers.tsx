/**
 * Test provider utilities for client integration tests
 * Provides combined context providers for testing multiple hooks together
 */

import React from 'react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'
import { createMockSocket, MockSocket } from '../../../test/mocks'

interface SocketContextValue {
  socket: MockSocket | null
  status: 'connecting' | 'connected' | 'disconnected' | 'error'
  reconnect: () => void
}

const SocketContext = React.createContext<SocketContextValue | undefined>(undefined)

interface TestProvidersProps {
  children: ReactNode
  mockSocket?: MockSocket | null
  connectionStatus?: 'connecting' | 'connected' | 'disconnected' | 'error'
}

/**
 * Combined providers for integration testing
 * Wraps children with all necessary context providers
 */
export function TestProviders({
  children,
  mockSocket,
  connectionStatus = 'connected',
}: TestProvidersProps) {
  const socket = mockSocket ?? createMockSocket()

  return (
    <SocketContext.Provider
      value={{
        socket,
        status: connectionStatus,
        reconnect: vi.fn(),
      }}
    >
      {children}
    </SocketContext.Provider>
  )
}

/**
 * Create a test provider wrapper for renderHook
 * Returns a configured wrapper component and the mock socket
 */
export function createTestWrapper(options: Omit<TestProvidersProps, 'children'> = {}) {
  const socket = options.mockSocket ?? createMockSocket()

  const wrapper = ({ children }: { children: ReactNode }) => (
    <TestProviders {...options} mockSocket={socket}>
      {children}
    </TestProviders>
  )

  return { wrapper, socket }
}

/**
 * Helper to use the SocketContext in hooks under test
 */
export function useTestSocketContext() {
  const context = React.useContext(SocketContext)
  if (context === undefined) {
    throw new Error('useTestSocketContext must be used within TestProviders')
  }
  return context
}

// Export the context for testing utilities
export { SocketContext as TestSocketContext }
