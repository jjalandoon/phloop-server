/**
 * Test server builder for integration tests
 * Creates a Fastify app with mocked/injected dependencies
 */

import Fastify, { FastifyInstance } from 'fastify'
import { Server as SocketIOServer } from 'socket.io'
import { vi } from 'vitest'
import RedisMock from 'ioredis-mock'
import { MongoMemoryServer } from 'mongodb-memory-server'
import { MongoClient, Db } from 'mongodb'
import sensible from '@fastify/sensible'
import cors from '@fastify/cors'
import { createMockGoogleMapService, MockGoogleMapServiceOptions } from './mock-google-maps.js'
import { testCheckpoints, createTestVoteHistoryGeoJSON, createTestCheckpointsGeoJSON } from './fixtures.js'
import type { ClientToServerEvents, ServerToClientEvents } from '../../../types/socket.js'

// Import actual service factories for real integration testing
import { VoteService } from '../../../services/vote.service.js'

export interface TestServerOptions {
  /** Use real Redis mock instead of vi.fn() mocks */
  useRedisMock?: boolean
  /** Use real MongoDB memory server */
  useMongoMemoryServer?: boolean
  /** Custom Google Maps mock options */
  googleMapsOptions?: MockGoogleMapServiceOptions
  /** Whether to register Socket.IO */
  withSocketIO?: boolean
  /** Custom logger level (default: 'silent') */
  logLevel?: string
}

export interface TestServer {
  app: FastifyInstance
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  redis: any
  mongoServer?: MongoMemoryServer
  mongoClient?: MongoClient
  db?: Db
  cleanup: () => Promise<void>
}

function createMockRedis() {
  return {
    mget: vi.fn().mockResolvedValue([]),
    del: vi.fn().mockResolvedValue(1),
    incrby: vi.fn().mockResolvedValue(1),
    get: vi.fn().mockResolvedValue(null),
    set: vi.fn().mockResolvedValue('OK'),
    on: vi.fn(),
    quit: vi.fn().mockResolvedValue('OK'),
  }
}

function createMockVoteHistoryService() {
  const geoJSON = createTestVoteHistoryGeoJSON(5)
  return {
    recordVoteCycle: vi.fn().mockResolvedValue(undefined),
    getVoteHistoryGeoJSON: vi.fn().mockResolvedValue(geoJSON),
    getRecentVoteHistory: vi.fn().mockResolvedValue([]),
    getCompletePath: vi.fn().mockResolvedValue({
      type: 'LineString',
      coordinates: [[-122.4194, 37.7749], [-122.4184, 37.7759]],
    }),
    getVoteStatistics: vi.fn().mockResolvedValue({
      totalCycles: 10,
      totalVotes: 50,
      mostPopularDirection: 'North',
    }),
  }
}

function createMockCheckpointService() {
  const geoJSON = createTestCheckpointsGeoJSON()
  return {
    getCheckpointsGeoJSON: vi.fn().mockResolvedValue(geoJSON),
    getCheckpointByOrder: vi.fn().mockImplementation((order: number) => {
      const checkpoint = testCheckpoints.find(cp => cp.order === order)
      return Promise.resolve(checkpoint || null)
    }),
    createCheckpoint: vi.fn().mockImplementation((data) =>
      Promise.resolve({ _id: 'new-checkpoint-id', ...data })
    ),
    findNearestCheckpoint: vi.fn().mockResolvedValue(testCheckpoints[0]),
    getAllCheckpoints: vi.fn().mockResolvedValue(testCheckpoints),
  }
}

function createMockCheckpointProximityService() {
  return {
    checkProximityToCheckpoints: vi.fn().mockResolvedValue([]),
    getCompletedCheckpointOrders: vi.fn().mockResolvedValue([]),
    getNextCheckpoint: vi.fn().mockResolvedValue(testCheckpoints[0]),
    markCheckpointReached: vi.fn().mockResolvedValue(undefined),
  }
}

function createMockPanoramaService() {
  return {
    getPanoramaData: vi.fn().mockResolvedValue({
      pano: 'test-pano-id',
      heading: '45',
      coordinates: { lat: '37.7749', lng: '-122.4194' },
    }),
  }
}

function createMockDatabaseService() {
  return {
    isAvailable: vi.fn().mockReturnValue(true),
    initializeIndexes: vi.fn().mockResolvedValue(undefined),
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
    voteHistory: {
      insertOne: vi.fn().mockResolvedValue({ insertedId: 'test-id' }),
      find: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnValue({
          limit: vi.fn().mockReturnValue({
            toArray: vi.fn().mockResolvedValue([]),
          }),
        }),
      }),
    },
  }
}

export async function createTestServer(options: TestServerOptions = {}): Promise<TestServer> {
  const {
    useRedisMock = false,
    useMongoMemoryServer = false,
    googleMapsOptions = {},
    withSocketIO = true,
    logLevel = 'silent',
  } = options

  // Create Fastify instance
  const app = Fastify({
    logger: logLevel !== 'silent' ? { level: logLevel } : false,
  })

  // Register basic plugins
  await app.register(sensible)
  await app.register(cors, { origin: true })

  // Set up Redis (mock or ioredis-mock)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let redis: any
  if (useRedisMock) {
    redis = new RedisMock()
  } else {
    redis = createMockRedis()
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.decorate('redis', redis as any)

  // Set up MongoDB if requested
  let mongoServer: MongoMemoryServer | undefined
  let mongoClient: MongoClient | undefined
  let db: Db | undefined

  if (useMongoMemoryServer) {
    mongoServer = await MongoMemoryServer.create()
    const uri = mongoServer.getUri()
    mongoClient = await MongoClient.connect(uri)
    db = mongoClient.db('phloop-test')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    app.decorate('mongo', { client: mongoClient, db } as any)
  }

  // Set up Socket.IO if requested
  if (withSocketIO) {
    const io = new SocketIOServer<ClientToServerEvents, ServerToClientEvents>(app.server, {
      cors: { origin: '*' },
      transports: ['websocket', 'polling'],
    })
    app.decorate('io', io)
  } else {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    app.decorate('io', {
      emit: vi.fn(),
      sockets: { sockets: new Map() },
      on: vi.fn(),
      disconnectSockets: vi.fn(),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any)
  }

  // Set up votedClients
  app.decorate('votedClients', new Set<string>())

  // Set up services with type assertions for mocks
  const googleMapService = createMockGoogleMapService(googleMapsOptions)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.decorate('googleMapService', googleMapService as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.decorate('voteService', new VoteService(app as any))
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.decorate('panoramaService', createMockPanoramaService() as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.decorate('voteHistoryService', createMockVoteHistoryService() as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.decorate('checkpointService', createMockCheckpointService() as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.decorate('checkpointProximityService', createMockCheckpointProximityService() as any)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.decorate('databaseService', createMockDatabaseService() as any)

  const cleanup = async () => {
    try {
      // Stop vote service if running
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if ((app as any).voteService) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (app as any).voteService.stopCycle()
      }

      // Close Socket.IO connections
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (withSocketIO && (app as any).io) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (app as any).io.disconnectSockets(true)
      }

      // Close app
      await app.close()

      // Clean up MongoDB
      if (mongoClient) {
        await mongoClient.close()
      }
      if (mongoServer) {
        await mongoServer.stop()
      }
    } catch {
      // Ignore cleanup errors
    }
  }

  return {
    app,
    redis,
    mongoServer,
    mongoClient,
    db,
    cleanup,
  }
}

/**
 * Create a minimal test server for quick route testing
 */
export async function createMinimalTestServer(): Promise<TestServer> {
  return createTestServer({
    useRedisMock: false,
    useMongoMemoryServer: false,
    withSocketIO: false,
    logLevel: 'silent',
  })
}

/**
 * Create a test server with real Redis mock for vote testing
 */
export async function createVoteTestServer(): Promise<TestServer> {
  return createTestServer({
    useRedisMock: true,
    useMongoMemoryServer: false,
    withSocketIO: true,
    logLevel: 'silent',
  })
}

/**
 * Create a test server with MongoDB memory server for database testing
 */
export async function createDatabaseTestServer(): Promise<TestServer> {
  return createTestServer({
    useRedisMock: false,
    useMongoMemoryServer: true,
    withSocketIO: false,
    logLevel: 'silent',
  })
}
