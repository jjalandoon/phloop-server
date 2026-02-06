import { vi } from 'vitest'

export function createMockFastify() {
  const votedClients = new Set<string>()

  return {
    redis: {
      mget: vi.fn().mockResolvedValue([]),
      del: vi.fn().mockResolvedValue(1),
      incrby: vi.fn().mockResolvedValue(1),
    },
    io: {
      emit: vi.fn(),
      sockets: {
        sockets: new Map(),
      },
    },
    log: {
      info: vi.fn(),
      error: vi.fn(),
      warn: vi.fn(),
      debug: vi.fn(),
    },
    googleMapService: {
      getDirections: vi.fn().mockResolvedValue([]),
      setDirections: vi.fn().mockResolvedValue(undefined),
      getCurrentPanoWithHeading: vi.fn().mockResolvedValue({ pano: 'test-pano', heading: '0' }),
      extractCurrentCoordinates: vi.fn().mockResolvedValue({ lat: '0', lng: '0' }),
      moveDirection: vi.fn().mockResolvedValue({ pano: 'new-pano', heading: '90' }),
      isDeadEnd: vi.fn().mockReturnValue(false),
    },
    voteHistoryService: {
      recordVoteCycle: vi.fn().mockResolvedValue(undefined),
    },
    checkpointProximityService: {
      checkProximityToCheckpoints: vi.fn().mockResolvedValue([]),
    },
    databaseService: {
      checkpoints: {
        insertOne: vi.fn().mockResolvedValue({ insertedId: 'test-id' }),
        find: vi.fn().mockReturnValue({
          sort: vi.fn().mockReturnValue({
            toArray: vi.fn().mockResolvedValue([]),
          }),
        }),
        findOne: vi.fn().mockResolvedValue(null),
        updateOne: vi.fn().mockResolvedValue({ modifiedCount: 1 }),
        deleteOne: vi.fn().mockResolvedValue({ deletedCount: 1 }),
      },
    },
    votedClients,
  }
}

export type MockFastify = ReturnType<typeof createMockFastify>
