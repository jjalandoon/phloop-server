/**
 * Mock GoogleMapService for integration tests
 * Provides predictable, configurable responses without actual browser automation
 */

import { vi } from 'vitest'
import { testDirections, testPanoramaData } from './fixtures.js'

export interface MockGoogleMapServiceOptions {
  /** Initial directions to return */
  directions?: { pano: string; label: string; heading: number | null }[]
  /** Whether to simulate a dead end */
  isDeadEnd?: boolean
  /** Initial panorama data */
  panoramaData?: {
    pano: string
    heading: string
    coordinates?: { lat: string; lng: string }
  }
  /** Configure move behavior */
  moveResult?: { pano: string; heading: string }
}

export function createMockGoogleMapService(options: MockGoogleMapServiceOptions = {}) {
  const {
    directions = testDirections,
    isDeadEnd = false,
    panoramaData = testPanoramaData,
    moveResult = { pano: 'new-pano-after-move', heading: '90' },
  } = options

  let currentDirections = [...directions]
  let currentPanoData = { ...panoramaData }
  let currentIsDeadEnd = isDeadEnd
  let moveCallCount = 0

  const mock = {
    // Core methods
    initialize: vi.fn().mockResolvedValue(undefined),
    terminate: vi.fn().mockResolvedValue(undefined),

    // Direction methods
    getDirections: vi.fn().mockImplementation(async () => currentDirections),
    setDirections: vi.fn().mockResolvedValue(undefined),

    // Navigation methods
    moveDirection: vi.fn().mockImplementation(async (targetPano: string) => {
      moveCallCount++
      const newPano = moveResult.pano || `moved-to-${targetPano}`
      currentPanoData = {
        pano: newPano,
        heading: moveResult.heading,
        coordinates: {
          lat: (parseFloat(currentPanoData.coordinates?.lat || '0') + 0.001).toString(),
          lng: (parseFloat(currentPanoData.coordinates?.lng || '0') + 0.001).toString(),
        },
      }
      return { pano: newPano, heading: moveResult.heading }
    }),

    // Pano/coordinate methods
    getCurrentPanoWithHeading: vi.fn().mockImplementation(async () => ({
      pano: currentPanoData.pano,
      heading: currentPanoData.heading,
    })),
    extractCurrentCoordinates: vi.fn().mockImplementation(async () => ({
      lat: currentPanoData.coordinates?.lat || '37.7749',
      lng: currentPanoData.coordinates?.lng || '-122.4194',
    })),

    // State methods
    isDeadEnd: vi.fn().mockImplementation(() => currentIsDeadEnd),

    // Helper methods for testing (to modify state during tests)
    __setDirections: (newDirections: typeof directions) => {
      currentDirections = [...newDirections]
    },
    __setDeadEnd: (deadEnd: boolean) => {
      currentIsDeadEnd = deadEnd
    },
    __setPanoData: (panoData: typeof panoramaData) => {
      currentPanoData = { ...panoData }
    },
    __getMoveCallCount: () => moveCallCount,
    __reset: () => {
      currentDirections = [...directions]
      currentPanoData = { ...panoramaData }
      currentIsDeadEnd = isDeadEnd
      moveCallCount = 0
      vi.clearAllMocks()
    },
  }

  return mock
}

export type MockGoogleMapService = ReturnType<typeof createMockGoogleMapService>

/**
 * Create a mock that simulates a dead end scenario
 */
export function createDeadEndMockGoogleMapService() {
  return createMockGoogleMapService({
    directions: [],
    isDeadEnd: true,
  })
}

/**
 * Create a mock with specific direction options
 */
export function createMockWithDirections(
  directions: { pano: string; label: string; heading: number | null }[]
) {
  return createMockGoogleMapService({ directions })
}
