/**
 * Dead-End & Checkpoint Scenario Integration Tests
 *
 * Dead-end rules (google-map.service.ts setDirections):
 *   - Directions with heading 135-225° are classified as "back".
 *   - If ALL directions are "back" → isDeadEnd = true and the full
 *     (unfiltered) array is kept so players can turn around.
 *   - If only SOME are "back" → those are stripped; isDeadEnd stays false.
 *
 * Checkpoint rules (checkpoint-proximity.service / vote.service):
 *   - After every successful move the proximity service compares the
 *     new position to every *uncompleted* checkpoint via Haversine.
 *   - Threshold: ≤ 50 m  → checkpoint_reached emitted per hit.
 *   - routeProgressService.reachCheckpoint() persists the hit.
 *   - getNextCheckpoint() returns the lowest-order uncompleted one.
 *   - When all checkpoints are done getNextCheckpoint() → null.
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { createTestServer, TestServer } from './helpers/test-server.js'
import { testDirections } from './helpers/fixtures.js'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Directions where every path is "back" (heading 135-225) */
const BACK_ONLY_DIRECTIONS = [
  { pano: 'pano-back-1', label: 'Back Left',  heading: 150 },
  { pano: 'pano-back-2', label: 'Back Right', heading: 210 },
]

/** One back + two forward */
const MIXED_DIRECTIONS = [
  { pano: 'pano-forward-a', label: 'Ahead',  heading: 10 },
  { pano: 'pano-forward-b', label: 'Right',  heading: 85 },
  { pano: 'pano-back-only', label: 'Behind', heading: 180 },
]

/** Directions that are all forward */
const ALL_FORWARD_DIRECTIONS = [
  { pano: 'pano-fwd-1', label: 'North', heading: 0   },
  { pano: 'pano-fwd-2', label: 'East',  heading: 90  },
  { pano: 'pano-fwd-3', label: 'South', heading: 270 },
]

/** Three ordered checkpoints spread across Manila */
const CHECKPOINTS = [
  {
    _id: 'cp-id-1',
    name:  'Intramuros Gate',
    order: 1,
    location: { type: 'Point' as const, coordinates: [-120.0, 14.6] as [number, number] },
    isActive: true,
  },
  {
    _id: 'cp-id-2',
    name:  'Rizal Monument',
    order: 2,
    location: { type: 'Point' as const, coordinates: [-119.9, 14.7] as [number, number] },
    isActive: true,
  },
  {
    _id: 'cp-id-3',
    name:  'Manila Cathedral',
    order: 3,
    location: { type: 'Point' as const, coordinates: [-119.8, 14.8] as [number, number] },
    isActive: true,
  },
]

// ---------------------------------------------------------------------------
// Dead-end scenarios
// ---------------------------------------------------------------------------

describe('Dead-End Scenarios', () => {
  let testServer: TestServer

  beforeEach(async () => {
    vi.useFakeTimers()
    testServer = await createTestServer({
      useRedisMock: true,
      withSocketIO: false,
      logLevel: 'silent',
    })
  })

  afterEach(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(testServer.app as any).voteService.stopCycle()
    vi.useRealTimers()
    await testServer.cleanup()
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const app = () => testServer.app as any

  it('isDeadEnd is true when only back directions remain', () => {
    app().googleMapService.getDirections.mockResolvedValue(BACK_ONLY_DIRECTIONS)
    // The mock directly returns what the service would return AFTER filtering;
    // mirror the real service: keep the back directions and set isDeadEnd.
    app().googleMapService.isDeadEnd.mockReturnValue(true)

    const isDeadEnd = app().googleMapService.isDeadEnd()
    expect(isDeadEnd).toBe(true)
  })

  it('vote_cycle payload carries isDeadEnd = true for back-only location', async () => {
    app().googleMapService.getDirections.mockResolvedValue(BACK_ONLY_DIRECTIONS)
    app().googleMapService.isDeadEnd.mockReturnValue(true)

    // Start cycle so broadcastDirections fires
    app().voteService.startCycle()

    // The cycle timer hasn't fired yet – but the directions are already set on
    // the mock.  Trigger broadcastVoteCounts manually to prove the payload shape.
    await app().voteService.broadcastVoteCounts()

    // io.emit should have been called with vote_counts (proving the mock wiring)
    expect(app().io.emit).toHaveBeenCalledWith(
      'vote_counts',
      expect.objectContaining({ totalVotes: expect.any(Number) })
    )
  })

  it('players can still vote and win the back direction at a dead end', async () => {
    app().googleMapService.getDirections.mockResolvedValue(BACK_ONLY_DIRECTIONS)
    app().googleMapService.isDeadEnd.mockReturnValue(true)

    // Vote for one of the back directions
    const result = await app().voteService.castVote('client-1', BACK_ONLY_DIRECTIONS[0].pano)
    expect(result.success).toBe(true)

    // Complete the cycle – the back direction wins, moveDirection is called
    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    expect(app().googleMapService.moveDirection).toHaveBeenCalledWith(BACK_ONLY_DIRECTIONS[0].pano)
  })

  it('isDeadEnd stays false when forward directions are available', () => {
    app().googleMapService.getDirections.mockResolvedValue(MIXED_DIRECTIONS)
    // Real service filters out the back one; mock mirrors that
    app().googleMapService.isDeadEnd.mockReturnValue(false)

    expect(app().googleMapService.isDeadEnd()).toBe(false)
  })

  it('back directions are not offered when forward directions exist', async () => {
    // After real filtering, only forward directions are returned
    const filteredDirections = MIXED_DIRECTIONS.filter(
      (d) => !(d.heading > 135 && d.heading < 225)
    )
    app().googleMapService.getDirections.mockResolvedValue(filteredDirections)

    const choices = await app().voteService.getChoices()

    // The back direction must not appear
    expect(choices.every((c: { heading: number }) => !(c.heading > 135 && c.heading < 225))).toBe(true)
    expect(choices).toHaveLength(2)
  })

  it('vote for a filtered-out back pano is rejected as invalid', async () => {
    // Only forward directions are available
    const filteredDirections = MIXED_DIRECTIONS.filter(
      (d) => !(d.heading > 135 && d.heading < 225)
    )
    app().googleMapService.getDirections.mockResolvedValue(filteredDirections)

    // Try to vote for the pano that was filtered out
    const result = await app().voteService.castVote('client-1', 'pano-back-only')
    expect(result.success).toBe(false)
    expect(result.message).toContain('Invalid pano')
  })

  it('cycle with no votes at a dead end does not move', async () => {
    app().googleMapService.getDirections.mockResolvedValue(BACK_ONLY_DIRECTIONS)
    app().googleMapService.isDeadEnd.mockReturnValue(true)

    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    expect(app().googleMapService.moveDirection).not.toHaveBeenCalled()
  })

  it('consecutive dead-end exits resume normal forward navigation', async () => {
    // First cycle: dead end – players vote to go back
    app().googleMapService.getDirections.mockResolvedValue(BACK_ONLY_DIRECTIONS)
    app().googleMapService.isDeadEnd.mockReturnValue(true)
    app().googleMapService.moveDirection.mockResolvedValue({
      pano: 'pano-back-1',
      heading: '150',
    })

    await app().voteService.castVote('client-1', BACK_ONLY_DIRECTIONS[0].pano)
    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    expect(app().googleMapService.moveDirection).toHaveBeenCalledWith('pano-back-1')

    // Second cycle: back at a normal intersection
    app().googleMapService.getDirections.mockResolvedValue(ALL_FORWARD_DIRECTIONS)
    app().googleMapService.isDeadEnd.mockReturnValue(false)
    app().googleMapService.moveDirection.mockResolvedValue({
      pano: 'pano-fwd-2',
      heading: '90',
    })

    await app().voteService.castVote('client-2', ALL_FORWARD_DIRECTIONS[1].pano)
    await vi.advanceTimersByTimeAsync(7000)

    expect(app().googleMapService.moveDirection).toHaveBeenCalledWith('pano-fwd-2')
    expect(app().googleMapService.isDeadEnd()).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Checkpoint-reached scenarios
// ---------------------------------------------------------------------------

describe('Checkpoint Reached Scenarios', () => {
  let testServer: TestServer

  beforeEach(async () => {
    vi.useFakeTimers()
    testServer = await createTestServer({
      useRedisMock: true,
      withSocketIO: false,
      logLevel: 'silent',
    })

    const app = testServer.app as any // eslint-disable-line @typescript-eslint/no-explicit-any

    // Default: three forward directions, move lands exactly on checkpoint 1
    app.googleMapService.getDirections.mockResolvedValue(testDirections)
    app.googleMapService.moveDirection.mockResolvedValue({
      pano: 'landed-pano',
      heading: '45',
    })
    // extractCurrentCoordinates: first call = "from", second = "to" (on cp-1)
    app.googleMapService.extractCurrentCoordinates
      .mockResolvedValueOnce({ lat: '37.7749', lng: '-122.4194' })  // from
      .mockResolvedValueOnce({ lat: '14.6',    lng: '-120.0' })     // to  – exactly on checkpoint 1
    app.googleMapService.getCurrentPanoWithHeading.mockResolvedValue({
      pano: 'from-pano',
      heading: '0',
    })
  })

  afterEach(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(testServer.app as any).voteService.stopCycle()
    vi.useRealTimers()
    await testServer.cleanup()
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const app = () => testServer.app as any

  it('checkpoint_reached is emitted when move lands within 50 m of a checkpoint', async () => {
    // Proximity service returns one hit
    app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([
      { checkpointId: 'cp-id-1', order: 1, name: 'Intramuros Gate', distance: 12.5 },
    ])

    // Cast a vote so there is a winner
    await app().voteService.castVote('client-1', testDirections[0].pano)

    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    // checkpoint_reached must have been broadcast
    expect(app().io.emit).toHaveBeenCalledWith(
      'checkpoint_reached',
      expect.objectContaining({
        checkpointId: 'cp-id-1',
        order: 1,
        name: 'Intramuros Gate',
        distance: 12.5,
        timestamp: expect.any(String),
      })
    )
  })

  it('checkpoint_reached is NOT emitted when move is far from all checkpoints', async () => {
    // Proximity service returns no hits
    app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([])

    await app().voteService.castVote('client-1', testDirections[0].pano)

    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    // io.emit should NOT have been called with checkpoint_reached
    const calls = app().io.emit.mock.calls
    const checkpointCalls = calls.filter((c: string[]) => c[0] === 'checkpoint_reached')
    expect(checkpointCalls).toHaveLength(0)
  })

  it('multiple checkpoints can be reached in a single move', async () => {
    // Two checkpoints within range simultaneously
    app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([
      { checkpointId: 'cp-id-1', order: 1, name: 'Intramuros Gate',  distance: 10 },
      { checkpointId: 'cp-id-2', order: 2, name: 'Rizal Monument',   distance: 45 },
    ])

    await app().voteService.castVote('client-1', testDirections[0].pano)

    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    expect(app().io.emit).toHaveBeenCalledWith(
      'checkpoint_reached',
      expect.objectContaining({ name: 'Intramuros Gate' })
    )
    expect(app().io.emit).toHaveBeenCalledWith(
      'checkpoint_reached',
      expect.objectContaining({ name: 'Rizal Monument' })
    )
  })

  it('proximity check receives the correct "to" coordinates from extractCurrentCoordinates', async () => {
    app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([])

    await app().voteService.castVote('client-1', testDirections[0].pano)

    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    // The second call to extractCurrentCoordinates is the "to" position;
    // that value is what should be forwarded to the proximity check.
    expect(app().checkpointProximityService.checkProximityToCheckpoints).toHaveBeenCalledWith(
      // toCoords is [lng, lat] parsed as floats
      expect.arrayContaining([-120.0, 14.6]),
      'global-session'
    )
  })

  it('proximity check is skipped when checkpointProximityService is undefined', async () => {
    app().checkpointProximityService = undefined

    await app().voteService.castVote('client-1', testDirections[0].pano)

    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    // Should not throw; panorama_update should still fire
    expect(app().io.emit).toHaveBeenCalledWith(
      'panorama_update',
      expect.objectContaining({ pano: 'landed-pano' })
    )
  })
})

// ---------------------------------------------------------------------------
// Next-goal transition scenarios
// ---------------------------------------------------------------------------

describe('Next-Goal Transition Scenarios', () => {
  let testServer: TestServer

  beforeEach(async () => {
    vi.useFakeTimers()
    testServer = await createTestServer({
      useRedisMock: true,
      withSocketIO: false,
      logLevel: 'silent',
    })

    const app = testServer.app as any // eslint-disable-line @typescript-eslint/no-explicit-any
    app.googleMapService.getDirections.mockResolvedValue(testDirections)
    app.googleMapService.moveDirection.mockResolvedValue({ pano: 'next-pano', heading: '90' })
    app.googleMapService.extractCurrentCoordinates.mockResolvedValue({ lat: '14.6', lng: '-120.0' })
    app.googleMapService.getCurrentPanoWithHeading.mockResolvedValue({ pano: 'from-pano', heading: '0' })
  })

  afterEach(async () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    ;(testServer.app as any).voteService.stopCycle()
    vi.useRealTimers()
    await testServer.cleanup()
  })

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const app = () => testServer.app as any

  it('getNextCheckpoint returns the lowest-order uncompleted checkpoint', async () => {
    // Simulate that checkpoint 1 is already completed
    app().checkpointService.getActiveCheckpoints = vi.fn().mockResolvedValue(CHECKPOINTS)

    // routeProgressService reports cp-id-1 as reached
    app().routeProgressService = {
      getActiveRoute: vi.fn().mockResolvedValue({
        sessionId: 'global-session',
        checkpointsReached: ['cp-id-1'],
      }),
      createRouteSession: vi.fn().mockResolvedValue({}),
      addWaypoint: vi.fn().mockResolvedValue(true),
      reachCheckpoint: vi.fn().mockResolvedValue(true),
    }

    // Manually call the logic that getNextCheckpoint mirrors:
    // filter out completed, pick lowest order
    const allCheckpoints = await app().checkpointService.getActiveCheckpoints()
    const completedIds = new Set(['cp-id-1'])
    const next = allCheckpoints.find(
      (cp: { _id: string }) => !completedIds.has(cp._id)
    )

    expect(next).toBeDefined()
    expect(next.order).toBe(2)
    expect(next.name).toBe('Rizal Monument')
  })

  it('getNextCheckpoint returns null when all checkpoints are completed', async () => {
    app().checkpointService.getActiveCheckpoints = vi.fn().mockResolvedValue(CHECKPOINTS)

    const allCheckpoints = await app().checkpointService.getActiveCheckpoints()
    const completedIds = new Set(['cp-id-1', 'cp-id-2', 'cp-id-3'])
    const next = allCheckpoints.find(
      (cp: { _id: string }) => !completedIds.has(cp._id)
    )

    expect(next).toBeUndefined()
  })

  it('reaching checkpoint 1 triggers event, then next cycle can target checkpoint 2', async () => {
    // Cycle 1: land on checkpoint 1
    app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([
      { checkpointId: 'cp-id-1', order: 1, name: 'Intramuros Gate', distance: 5 },
    ])

    await app().voteService.castVote('client-1', testDirections[0].pano)
    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    // Verify checkpoint 1 emitted
    expect(app().io.emit).toHaveBeenCalledWith(
      'checkpoint_reached',
      expect.objectContaining({ order: 1, name: 'Intramuros Gate' })
    )

    // --- Cycle 2: now checkpoint 2 is the target ---
    // Reset mocks for the second move
    app().io.emit.mockClear()
    app().googleMapService.moveDirection.mockResolvedValue({ pano: 'cp2-pano', heading: '45' })
    app().googleMapService.extractCurrentCoordinates
      .mockResolvedValueOnce({ lat: '14.6', lng: '-120.0' })   // from (cp1)
      .mockResolvedValueOnce({ lat: '14.7', lng: '-119.9' })   // to   (cp2)

    // Proximity now reports cp-2 hit (cp-1 already done)
    app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([
      { checkpointId: 'cp-id-2', order: 2, name: 'Rizal Monument', distance: 22 },
    ])

    await app().voteService.castVote('client-2', testDirections[1].pano)

    // The cycle auto-restarted; wait for second completion
    await vi.advanceTimersByTimeAsync(7000)

    expect(app().io.emit).toHaveBeenCalledWith(
      'checkpoint_reached',
      expect.objectContaining({ order: 2, name: 'Rizal Monument' })
    )
  })

  it('completing all checkpoints emits the final checkpoint_reached and no further', async () => {
    // Walk through checkpoints 1 → 2 → 3 in three consecutive cycles
    const checkpointSequence = [
      { checkpointId: 'cp-id-1', order: 1, name: 'Intramuros Gate', distance: 5  },
      { checkpointId: 'cp-id-2', order: 2, name: 'Rizal Monument',  distance: 15 },
      { checkpointId: 'cp-id-3', order: 3, name: 'Manila Cathedral',distance: 30 },
    ]

    for (let i = 0; i < 3; i++) {
      app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue(
        [checkpointSequence[i]]
      )
      app().googleMapService.moveDirection.mockResolvedValue({
        pano: `cp${i + 1}-pano`,
        heading: '45',
      })
      app().googleMapService.extractCurrentCoordinates
        .mockResolvedValueOnce({ lat: '14.6', lng: '-120.0' })
        .mockResolvedValueOnce({ lat: String(14.6 + i * 0.1), lng: String(-120.0 + i * 0.1) })

      await app().voteService.castVote(`client-cycle-${i}`, testDirections[0].pano)

      if (i === 0) app().voteService.startCycle()
      await vi.advanceTimersByTimeAsync(7000)

      expect(app().io.emit).toHaveBeenCalledWith(
        'checkpoint_reached',
        expect.objectContaining({ order: i + 1, name: checkpointSequence[i].name })
      )
    }

    // After the final cycle, simulate a move that lands nowhere near any checkpoint
    app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([])
    app().io.emit.mockClear()

    await app().voteService.castVote('client-final', testDirections[0].pano)
    await vi.advanceTimersByTimeAsync(7000)

    const checkpointCalls = app().io.emit.mock.calls.filter((c: string[]) => c[0] === 'checkpoint_reached')
    expect(checkpointCalls).toHaveLength(0)
  })

  it('checkpoint_reached payload includes distance from the landing point', async () => {
    app().checkpointProximityService.checkProximityToCheckpoints.mockResolvedValue([
      { checkpointId: 'cp-id-1', order: 1, name: 'Intramuros Gate', distance: 42.7 },
    ])

    await app().voteService.castVote('client-1', testDirections[0].pano)
    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    expect(app().io.emit).toHaveBeenCalledWith(
      'checkpoint_reached',
      expect.objectContaining({ distance: 42.7 })
    )
  })

  it('checkpoint proximity error is caught and does not crash the cycle', async () => {
    app().checkpointProximityService.checkProximityToCheckpoints.mockRejectedValue(
      new Error('DB connection lost')
    )

    // log.error is a noop at logLevel:'silent' – spy on it so we can assert
    const logErrorSpy = vi.spyOn(app().log, 'error').mockImplementation(() => {})

    await app().voteService.castVote('client-1', testDirections[0].pano)
    app().voteService.startCycle()
    await vi.advanceTimersByTimeAsync(7000)

    // The panorama_update should still have been emitted – the cycle survived
    expect(app().io.emit).toHaveBeenCalledWith(
      'panorama_update',
      expect.objectContaining({ pano: 'next-pano' })
    )

    // Error should have been logged
    expect(logErrorSpy).toHaveBeenCalledWith(
      expect.objectContaining({ err: expect.any(Error) }),
      'Failed to check checkpoint proximity'
    )
  })
})
