/**
 * Socket.IO Event Flow Integration Tests
 *
 * Tests real-time communication between server and multiple clients,
 * verifying event sequences, vote broadcasting, and client synchronization.
 *
 * The connection handler that emits `connected`, `panorama_update`, etc.
 * lives in routes/index.ts behind an `onReady` hook.  We replicate it here
 * directly on the Socket.IO server so these tests remain self-contained
 * and do not pull in the full app bootstrap (Puppeteer, MongoDB, etc.).
 */

import { describe, it, expect, afterEach, afterAll, beforeAll, beforeEach } from 'vitest'
import { io as ioc, Socket as ClientSocket } from 'socket.io-client'
import { createTestServer, TestServer } from './helpers/test-server.js'
import { testDirections } from './helpers/fixtures.js'

/**
 * Register the Socket.IO connection handler that mirrors what
 * routes/index.ts does inside its `onReady` hook.  Keeps the test
 * decoupled from the real app while exercising the same logic.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function registerSocketHandler(app: any) {
  app.io.on('connection', async (socket: any) => {
    // 1. connection confirmation
    socket.emit('connected', { message: 'Connected to Phloop Server' })

    // 2. current panorama state
    try {
      const panoramaData = await app.panoramaService.getPanoramaData()
      if (panoramaData.pano) {
        socket.emit('panorama_update', {
          pano: panoramaData.pano,
          heading: panoramaData.heading || '0',
          timestamp: new Date().toISOString(),
        })
      }
    } catch {
      // ignore
    }

    // 3. current vote choices
    try {
      const directions = await app.voteService.getChoices()
      if (directions && directions.length > 0) {
        const timerInfo = app.voteService.getTimerInfo()
        const isDeadEnd = app.googleMapService.isDeadEnd()
        socket.emit('vote_cycle', {
          directions,
          isDeadEnd,
          timestamp: new Date().toISOString(),
          timer: timerInfo,
        })
      }
    } catch {
      // ignore
    }

    // 4. initial vote history
    if (app.voteHistoryService) {
      try {
        const historyGeoJSON = await app.voteHistoryService.getVoteHistoryGeoJSON(100)
        socket.emit('initial_history', historyGeoJSON)
      } catch {
        // ignore
      }
    }

    // 5. vote handler
    socket.on('vote', async (data: { pano: string }, callback?: (r: any) => void) => {
      if (!data?.pano) {
        const response = { success: false, message: 'Missing pano ID' }
        if (callback) callback(response)
        else socket.emit('vote_error', response)
        return
      }

      const result = await app.voteService.castVote(socket.id, data.pano)
      if (callback) callback(result)
      else socket.emit(result.success ? 'vote_success' : 'vote_error', { message: result.message, pano: data.pano })
    })

    // 6. disconnect cleanup
    socket.on('disconnect', () => {
      app.votedClients.delete(socket.id)
    })
  })
}

describe('Socket.IO Event Flow Integration', () => {
  let testServer: TestServer
  let serverUrl: string

  beforeAll(async () => {
    testServer = await createTestServer({
      withSocketIO: true,
      useRedisMock: true,
      logLevel: 'silent',
    })

    // Register Socket.IO handler before starting
    registerSocketHandler(testServer.app)

    // Start listening on a random port
    await testServer.app.listen({ port: 0, host: '127.0.0.1' })
    const port = (testServer.app.server.address() as { port: number }).port
    serverUrl = `http://127.0.0.1:${port}`
  })

  afterAll(async () => {
    await testServer.cleanup()
  })

  afterEach(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const app = testServer.app as any
    app.voteService.stopCycle()
    app.votedClients.clear()
  })

  function createClient(): ClientSocket {
    return ioc(serverUrl, {
      transports: ['websocket'],
      autoConnect: false,
      forceNew: true,
    })
  }

  function waitForEvent<T>(client: ClientSocket, event: string, timeoutMs = 5000): Promise<T> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new Error(`Timeout waiting for event: ${event}`))
      }, timeoutMs)

      client.once(event, (data: T) => {
        clearTimeout(timer)
        resolve(data)
      })
    })
  }

  /** Connect and wait until the `connected` ack arrives */
  async function connectAndReady(client: ClientSocket) {
    client.connect()
    await waitForEvent(client, 'connected')
  }

  describe('New client connection', () => {
    it('should receive connected event on connection', async () => {
      const client = createClient()
      try {
        const data = await new Promise<{ message: string }>((resolve) => {
          client.once('connected', resolve)
          client.connect()
        })
        expect(data).toHaveProperty('message')
        expect(data.message).toContain('Connected')
      } finally {
        client.disconnect()
      }
    })

    it('should receive panorama_update after connection', async () => {
      const client = createClient()
      try {
        // Listen before connect so we don't race
        const dataPromise = waitForEvent<{ pano: string; heading: string; timestamp: string }>(
          client,
          'panorama_update'
        )
        client.connect()
        const data = await dataPromise

        expect(data).toHaveProperty('pano')
        expect(data).toHaveProperty('heading')
        expect(data).toHaveProperty('timestamp')
      } finally {
        client.disconnect()
      }
    })

    it('should receive vote_cycle with directions after connection', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.googleMapService.getDirections.mockResolvedValue(testDirections)
      app.voteService.startCycle()

      const client = createClient()
      try {
        const dataPromise = waitForEvent<{
          directions: typeof testDirections
          isDeadEnd: boolean
          timestamp: string
          timer: { startTime: number; durationMs: number; remainingMs: number; elapsedMs: number }
        }>(client, 'vote_cycle')

        client.connect()
        const data = await dataPromise

        expect(data.directions).toEqual(testDirections)
        expect(data).toHaveProperty('isDeadEnd')
        expect(data.timer.durationMs).toBe(7000)
      } finally {
        client.disconnect()
      }
    })

    it('should receive initial_history with GeoJSON on connection', async () => {
      const client = createClient()
      try {
        const dataPromise = waitForEvent<{ type: string; features: unknown[] }>(
          client,
          'initial_history'
        )
        client.connect()
        const data = await dataPromise

        expect(data.type).toBe('FeatureCollection')
        expect(Array.isArray(data.features)).toBe(true)
      } finally {
        client.disconnect()
      }
    })
  })

  describe('Vote broadcasting', () => {
    beforeEach(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.googleMapService.getDirections.mockResolvedValue(testDirections)
      app.voteService.startCycle()
    })

    it('should broadcast vote_counts to all clients after a vote', async () => {
      const client1 = createClient()
      const client2 = createClient()
      try {
        await connectAndReady(client1)
        await connectAndReady(client2)

        // Set up listener on client2 *before* client1 votes
        const voteCountsPromise = waitForEvent<{
          counts: Record<string, number>
          totalVotes: number
          totalVoters: number
        }>(client2, 'vote_counts')

        // client1 emits a vote
        client1.emit('vote', { pano: testDirections[0].pano })

        const voteCounts = await voteCountsPromise
        expect(voteCounts).toHaveProperty('counts')
        expect(voteCounts).toHaveProperty('totalVotes')
        expect(voteCounts).toHaveProperty('totalVoters')
      } finally {
        client1.disconnect()
        client2.disconnect()
      }
    })

    it('should send vote_success to the voter via callback', async () => {
      const client = createClient()
      try {
        await connectAndReady(client)

        const result = await new Promise<{ success: boolean; message: string }>((resolve) => {
          client.emit('vote', { pano: testDirections[0].pano }, resolve)
        })

        expect(result.success).toBe(true)
        expect(result.message).toBe('Vote recorded successfully')
      } finally {
        client.disconnect()
      }
    })

    it('should reject duplicate votes from the same client', async () => {
      const client = createClient()
      try {
        await connectAndReady(client)

        const r1 = await new Promise<{ success: boolean; message: string }>((resolve) => {
          client.emit('vote', { pano: testDirections[0].pano }, resolve)
        })
        expect(r1.success).toBe(true)

        const r2 = await new Promise<{ success: boolean; message: string }>((resolve) => {
          client.emit('vote', { pano: testDirections[1].pano }, resolve)
        })
        expect(r2.success).toBe(false)
        expect(r2.message).toContain('already voted')
      } finally {
        client.disconnect()
      }
    })

    it('should reject votes for invalid pano IDs', async () => {
      const client = createClient()
      try {
        await connectAndReady(client)

        const result = await new Promise<{ success: boolean; message: string }>((resolve) => {
          client.emit('vote', { pano: 'invalid-pano-xyz' }, resolve)
        })

        expect(result.success).toBe(false)
        expect(result.message).toContain('Invalid pano')
      } finally {
        client.disconnect()
      }
    })
  })

  describe('Multiple client synchronization', () => {
    beforeEach(() => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.googleMapService.getDirections.mockResolvedValue(testDirections)
      app.voteService.startCycle()
    })

    it('should keep multiple clients in sync with vote counts', async () => {
      const clients = [createClient(), createClient(), createClient()]
      try {
        for (const c of clients) await connectAndReady(c)

        // Each votes for a different direction
        for (let i = 0; i < clients.length; i++) {
          const result = await new Promise<{ success: boolean }>((resolve) => {
            clients[i].emit('vote', { pano: testDirections[i].pano }, resolve)
          })
          expect(result.success).toBe(true)
        }

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((testServer.app as any).votedClients.size).toBe(3)
      } finally {
        clients.forEach((c) => c.disconnect())
      }
    })

    it('should remove disconnected clients from votedClients set', async () => {
      const client = createClient()
      try {
        await connectAndReady(client)

        await new Promise<void>((resolve) => {
          client.emit('vote', { pano: testDirections[0].pano }, () => resolve())
        })

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((testServer.app as any).votedClients.size).toBe(1)

        // Disconnect and give the server a tick to process
        client.disconnect()
        await new Promise((r) => setTimeout(r, 200))

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        expect((testServer.app as any).votedClients.size).toBe(0)
      } finally {
        // already disconnected
      }
    })
  })

  describe('Vote cycle completion broadcasts', () => {
    it('should broadcast panorama_update when cycle completes with a winner', async () => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const app = testServer.app as any
      app.googleMapService.getDirections.mockResolvedValue(testDirections)
      app.googleMapService.moveDirection.mockResolvedValue({
        pano: 'new-pano-after-win',
        heading: '45',
      })

      const client = createClient()
      try {
        await connectAndReady(client)

        // Cast a vote before the cycle starts counting
        await new Promise<void>((resolve) => {
          client.emit('vote', { pano: testDirections[0].pano }, () => resolve())
        })

        // Listen for the panorama_update that will fire when the cycle
        // completes and the server calls moveDirection + broadcastPanoUpdate.
        // We use io.emit which goes to every connected socket.
        const panoramaPromise = waitForEvent<{ pano: string; heading: string }>(
          client,
          'panorama_update',
          12000 // 7s cycle + buffer
        )

        // Start the cycle – after 7 s the server determines the winner
        app.voteService.startCycle()

        const pano = await panoramaPromise
        expect(pano.pano).toBe('new-pano-after-win')
        expect(pano.heading).toBe('45')
      } finally {
        app.voteService.stopCycle()
        client.disconnect()
      }
    }, 20000)
  })
})
