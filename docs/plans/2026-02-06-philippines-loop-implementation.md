# Philippines Loop Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform Phloop into a Philippines-wide loop with 35 checkpoints, ferry teleports between islands, and progress tracking.

**Architecture:** Extend existing checkpoint system with type field (landmark/ferry), add CheckpointProgressService to track loop state, update VoteService to handle ferry teleports, and create verification script to ensure Street View coverage.

**Tech Stack:** TypeScript, Fastify, MongoDB, Puppeteer, Socket.IO, Vitest

---

## Task 1: Update MongoDB Type Definitions

**Files:**
- Modify: `server/src/types/mongodb.ts:5-24`

**Step 1: Add type and ferryDestination fields to CheckpointDocument**

```typescript
// Checkpoint document - represents locations users need to visit in the PH Loop
export interface CheckpointDocument {
  _id?: ObjectId;
  name: string; // Display name for the checkpoint
  description?: string; // Optional description
  order: number; // Sequence order in the loop (1, 2, 3, ...)
  location: GeoJSONPoint; // GeoJSON Point for MapLibre
  panoId?: string; // Google Street View panorama ID (if available)
  heading?: number; // Default heading for the panorama
  region?: string; // Region/province in the Philippines
  isActive: boolean; // Whether this checkpoint is currently active

  // NEW FIELDS
  type: 'landmark' | 'ferry'; // Checkpoint type

  // Ferry-specific (only when type === 'ferry')
  ferryDestination?: {
    nextCheckpointOrder: number; // Order of destination checkpoint
    destinationName: string; // e.g., "Calapan Port, Mindoro"
    journeyDescription: string; // e.g., "2-hour ferry across Verde Island Passage"
  };

  metadata?: {
    imageUrl?: string; // Optional image for the checkpoint
    difficulty?: 'easy' | 'medium' | 'hard';
    estimatedTime?: number; // Estimated time in minutes
    tags?: string[]; // Categories or tags

    // NEW: For pre-verification
    verifiedPanoId?: string; // Verified accessible panorama ID
    verificationDate?: Date; // When Street View coverage was verified
    verificationDistance?: number; // Distance in meters from requested to verified location

    [key: string]: unknown;
  };
  createdAt: Date;
  updatedAt: Date;
}
```

**Step 2: Add RouteProgressDocument interface after VoteHistoryDocument**

```typescript
// Route progress document - tracks loop progress for a session
export interface RouteProgressDocument {
  _id?: ObjectId;
  sessionId: string; // "global-session" or per-user
  currentCheckpointOrder: number; // Which checkpoint they're heading to (1-35)
  checkpointsReached: number[]; // Array of reached checkpoint orders

  lastReachedAt?: Date; // When last checkpoint was reached
  loopStartTime: Date; // When the loop began
  loopCompletedAt?: Date; // When loop was completed (reached checkpoint 1 again)

  createdAt: Date;
  updatedAt: Date;
}
```

**Step 3: Commit changes**

```bash
git add server/src/types/mongodb.ts
git commit -m "feat: add ferry checkpoint and route progress types

- Add type field to CheckpointDocument (landmark/ferry)
- Add ferryDestination field for ferry checkpoints
- Add verifiedPanoId to metadata for pre-verification
- Add RouteProgressDocument for tracking loop progress"
```

---

## Task 2: Update Socket Event Types

**Files:**
- Modify: `server/src/types/socket.ts`

**Step 1: Add ferry_teleport event type**

Add after existing event types:

```typescript
export interface FerryTeleportEvent {
  from: {
    checkpointName: string;
    order: number;
    coordinates: [number, number];
  };
  to: {
    checkpointName: string;
    order: number;
    coordinates: [number, number];
    panoId: string;
    heading: number;
  };
  journeyDescription: string;
  timestamp: string;
}
```

**Step 2: Add checkpoint_progress event type**

```typescript
export interface CheckpointProgressEvent {
  currentCheckpoint: number; // Order of next checkpoint (1-35)
  totalCheckpoints: number; // 35
  checkpointsReached: number[]; // Array of completed orders
  distanceToNext: number; // Meters to next checkpoint
  nextCheckpointName: string;
  nextCheckpointType: 'landmark' | 'ferry';
  loopProgress: number; // Percentage (0-100)
}
```

**Step 3: Update CheckpointReachedEvent**

Add `type` field:

```typescript
export interface CheckpointReachedEvent {
  checkpointId: string;
  order: number;
  name: string;
  type: 'landmark' | 'ferry'; // NEW
  timestamp: string;
  distance: number;

  // If ferry checkpoint
  ferryDestination?: {
    destinationName: string;
    nextCheckpointOrder: number;
  };
}
```

**Step 4: Commit changes**

```bash
git add server/src/types/socket.ts
git commit -m "feat: add socket events for ferry teleports and progress

- Add FerryTeleportEvent for island-to-island jumps
- Add CheckpointProgressEvent for loop tracking
- Update CheckpointReachedEvent with type field"
```

---

## Task 3: Create CheckpointProgressService

**Files:**
- Create: `server/src/services/checkpoint-progress.service.ts`
- Test: `server/src/services/__tests__/checkpoint-progress.service.test.ts`

**Step 1: Write failing test for getCurrentProgress**

```typescript
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { CheckpointProgressService } from '../checkpoint-progress.service.js';
import type { FastifyInstance } from 'fastify';

describe('CheckpointProgressService', () => {
  let service: CheckpointProgressService;
  let mockFastify: Partial<FastifyInstance>;
  let mockRouteProgressCollection: any;

  beforeEach(() => {
    mockRouteProgressCollection = {
      findOne: vi.fn(),
      updateOne: vi.fn(),
      insertOne: vi.fn(),
    };

    mockFastify = {
      databaseService: {
        routeProgress: mockRouteProgressCollection,
      } as any,
    };

    service = new CheckpointProgressService(mockFastify as FastifyInstance);
  });

  describe('getCurrentProgress', () => {
    it('should return existing progress for session', async () => {
      const mockProgress = {
        _id: 'mock-id',
        sessionId: 'global-session',
        currentCheckpointOrder: 5,
        checkpointsReached: [1, 2, 3, 4],
        loopStartTime: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockRouteProgressCollection.findOne.mockResolvedValue(mockProgress);

      const result = await service.getCurrentProgress('global-session');

      expect(result).toEqual(mockProgress);
      expect(mockRouteProgressCollection.findOne).toHaveBeenCalledWith({
        sessionId: 'global-session',
      });
    });

    it('should create new progress if none exists', async () => {
      mockRouteProgressCollection.findOne.mockResolvedValue(null);
      mockRouteProgressCollection.insertOne.mockResolvedValue({
        insertedId: 'new-id',
      });

      const result = await service.getCurrentProgress('global-session');

      expect(result.sessionId).toBe('global-session');
      expect(result.currentCheckpointOrder).toBe(1);
      expect(result.checkpointsReached).toEqual([]);
      expect(mockRouteProgressCollection.insertOne).toHaveBeenCalled();
    });
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd server && npx vitest run src/services/__tests__/checkpoint-progress.service.test.ts
```

Expected: FAIL with "Cannot find module '../checkpoint-progress.service.js'"

**Step 3: Create CheckpointProgressService with minimal implementation**

```typescript
import { FastifyInstance } from 'fastify';
import type { RouteProgressDocument } from '../types/mongodb.js';

export class CheckpointProgressService {
  private fastify: FastifyInstance;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  /**
   * Get current progress for a session, create if doesn't exist
   */
  async getCurrentProgress(sessionId: string): Promise<RouteProgressDocument> {
    const existing = await this.fastify.databaseService.routeProgress.findOne({
      sessionId,
    });

    if (existing) {
      return existing;
    }

    // Create new progress document starting at checkpoint 1
    const newProgress: RouteProgressDocument = {
      sessionId,
      currentCheckpointOrder: 1,
      checkpointsReached: [],
      loopStartTime: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const result = await this.fastify.databaseService.routeProgress.insertOne(
      newProgress
    );

    return {
      ...newProgress,
      _id: result.insertedId,
    };
  }

  /**
   * Get next checkpoint in sequence
   */
  async getNextCheckpoint(sessionId: string) {
    const progress = await this.getCurrentProgress(sessionId);
    return await this.fastify.checkpointService.getCheckpointByOrder(
      progress.currentCheckpointOrder
    );
  }

  /**
   * Mark checkpoint as reached and advance to next
   */
  async markCheckpointReached(
    sessionId: string,
    checkpointOrder: number
  ): Promise<void> {
    const progress = await this.getCurrentProgress(sessionId);

    // Add to reached list if not already there
    const checkpointsReached = progress.checkpointsReached.includes(
      checkpointOrder
    )
      ? progress.checkpointsReached
      : [...progress.checkpointsReached, checkpointOrder];

    // Calculate next checkpoint (wrap around if at end)
    const nextCheckpointOrder = checkpointOrder + 1;

    await this.fastify.databaseService.routeProgress.updateOne(
      { sessionId },
      {
        $set: {
          currentCheckpointOrder: nextCheckpointOrder,
          checkpointsReached,
          lastReachedAt: new Date(),
          updatedAt: new Date(),
          // Mark as completed if reached checkpoint 1 again with at least one other checkpoint
          ...(checkpointOrder === 1 && checkpointsReached.length > 1
            ? { loopCompletedAt: new Date() }
            : {}),
        },
      }
    );
  }

  /**
   * Calculate distance to next checkpoint
   */
  async getDistanceToNextCheckpoint(
    currentCoords: [number, number]
  ): Promise<number> {
    const sessionId = 'global-session';
    const nextCheckpoint = await this.getNextCheckpoint(sessionId);

    if (!nextCheckpoint) {
      return 0;
    }

    return this.calculateDistance(
      currentCoords,
      nextCheckpoint.location.coordinates as [number, number]
    );
  }

  /**
   * Check if loop is completed
   */
  async isLoopCompleted(sessionId: string): Promise<boolean> {
    const progress = await this.getCurrentProgress(sessionId);
    return !!progress.loopCompletedAt;
  }

  /**
   * Broadcast progress to all clients
   */
  async broadcastProgress(sessionId: string): Promise<void> {
    const progress = await this.getCurrentProgress(sessionId);
    const nextCheckpoint = await this.getNextCheckpoint(sessionId);
    const totalCheckpoints = await this.fastify.checkpointService
      .getActiveCheckpoints()
      .then((cps) => cps.length);

    if (!nextCheckpoint) {
      return;
    }

    const currentCoords =
      await this.fastify.googleMapService.extractCurrentCoordinates();
    const distanceToNext = await this.getDistanceToNextCheckpoint([
      parseFloat(currentCoords.lng),
      parseFloat(currentCoords.lat),
    ]);

    const loopProgress =
      (progress.checkpointsReached.length / totalCheckpoints) * 100;

    this.fastify.io.emit('checkpoint_progress', {
      currentCheckpoint: progress.currentCheckpointOrder,
      totalCheckpoints,
      checkpointsReached: progress.checkpointsReached,
      distanceToNext: Math.round(distanceToNext),
      nextCheckpointName: nextCheckpoint.name,
      nextCheckpointType: nextCheckpoint.type,
      loopProgress: Math.round(loopProgress),
    });

    this.fastify.log.info(
      {
        currentCheckpoint: progress.currentCheckpointOrder,
        checkpointsReached: progress.checkpointsReached.length,
        totalCheckpoints,
        nextCheckpoint: nextCheckpoint.name,
      },
      'Broadcast checkpoint progress to clients'
    );
  }

  /**
   * Calculate distance between two coordinates in meters
   * Using Haversine formula
   */
  private calculateDistance(
    coord1: [number, number],
    coord2: [number, number]
  ): number {
    const [lon1, lat1] = coord1;
    const [lon2, lat2] = coord2;

    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
      Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
      Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c;
  }
}

export const checkpointProgressService = (
  fastify: FastifyInstance
): CheckpointProgressService => {
  return new CheckpointProgressService(fastify);
};
```

**Step 4: Add more tests for other methods**

Add these tests to the test file:

```typescript
  describe('markCheckpointReached', () => {
    it('should mark checkpoint as reached and advance to next', async () => {
      const mockProgress = {
        sessionId: 'global-session',
        currentCheckpointOrder: 3,
        checkpointsReached: [1, 2],
        loopStartTime: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockRouteProgressCollection.findOne.mockResolvedValue(mockProgress);
      mockRouteProgressCollection.updateOne.mockResolvedValue({
        modifiedCount: 1,
      });

      await service.markCheckpointReached('global-session', 3);

      expect(mockRouteProgressCollection.updateOne).toHaveBeenCalledWith(
        { sessionId: 'global-session' },
        expect.objectContaining({
          $set: expect.objectContaining({
            currentCheckpointOrder: 4,
            checkpointsReached: [1, 2, 3],
          }),
        })
      );
    });
  });

  describe('getDistanceToNextCheckpoint', () => {
    it('should calculate distance to next checkpoint', async () => {
      const mockCheckpoint = {
        order: 1,
        name: 'Test Checkpoint',
        type: 'landmark' as const,
        location: {
          type: 'Point' as const,
          coordinates: [121.0, 14.5], // [lng, lat]
        },
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockFastify.checkpointService = {
        getCheckpointByOrder: vi.fn().mockResolvedValue(mockCheckpoint),
      } as any;

      mockRouteProgressCollection.findOne.mockResolvedValue({
        sessionId: 'global-session',
        currentCheckpointOrder: 1,
        checkpointsReached: [],
        loopStartTime: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const distance = await service.getDistanceToNextCheckpoint([
        121.0, 14.5,
      ]);

      expect(distance).toBe(0); // Same location
    });
  });
```

**Step 5: Run tests to verify they pass**

```bash
cd server && npx vitest run src/services/__tests__/checkpoint-progress.service.test.ts
```

Expected: PASS (all tests passing)

**Step 6: Commit**

```bash
git add server/src/services/checkpoint-progress.service.ts server/src/services/__tests__/checkpoint-progress.service.test.ts
git commit -m "feat: add CheckpointProgressService for loop tracking

- Track current checkpoint and reached checkpoints per session
- Calculate distance to next checkpoint using Haversine formula
- Mark checkpoints as reached and advance to next
- Broadcast progress updates via Socket.IO
- Detect loop completion when checkpoint 1 reached again"
```

---

## Task 4: Add teleportToPanorama to GoogleMapService

**Files:**
- Modify: `server/src/services/google-map.service.ts`
- Test: `server/src/services/__tests__/google-map.service.test.ts`

**Step 1: Write failing test for teleportToPanorama**

Create or add to existing test file:

```typescript
describe('teleportToPanorama', () => {
  it('should teleport to specific panorama and heading', async () => {
    const mockEvaluate = vi.fn().mockResolvedValue(undefined);
    const mockWaitForTimeout = vi.fn().mockResolvedValue(undefined);

    service['page'] = {
      evaluate: mockEvaluate,
      waitForTimeout: mockWaitForTimeout,
    } as any;

    await service.teleportToPanorama('test-pano-id', 90);

    expect(mockEvaluate).toHaveBeenCalledWith(
      expect.any(Function),
      { panoId: 'test-pano-id', heading: 90 }
    );
    expect(mockWaitForTimeout).toHaveBeenCalledWith(2000);
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd server && npx vitest run src/services/__tests__/google-map.service.test.ts -t "teleportToPanorama"
```

Expected: FAIL with "service.teleportToPanorama is not a function"

**Step 3: Add teleportToPanorama method to GoogleMapService**

Add this method to the `GoogleMapService` class:

```typescript
  /**
   * Teleport to a specific panorama (for ferry checkpoints)
   * @param panoId - Google Street View panorama ID
   * @param heading - Direction to face (0-360 degrees)
   */
  async teleportToPanorama(panoId: string, heading: number): Promise<void> {
    if (!this.page) {
      throw new Error('Google Maps page not initialized');
    }

    await this.page.evaluate(
      ({ panoId, heading }) => {
        // @ts-expect-error - window is available in browser context
        const url = new URL(window.location.href);
        url.searchParams.set('pano', panoId);
        url.searchParams.set('heading', heading.toString());
        // @ts-expect-error - window is available in browser context
        window.location.href = url.toString();
      },
      { panoId, heading }
    );

    // Wait for panorama to load
    await this.page.waitForTimeout(2000);

    // Update internal state
    this.currentCoordinates = await this.extractCurrentCoordinates();

    // Refresh directions after teleport
    await this.setDirections();
  }
```

**Step 4: Run test to verify it passes**

```bash
cd server && npx vitest run src/services/__tests__/google-map.service.test.ts -t "teleportToPanorama"
```

Expected: PASS

**Step 5: Commit**

```bash
git add server/src/services/google-map.service.ts server/src/services/__tests__/google-map.service.test.ts
git commit -m "feat: add teleportToPanorama for ferry checkpoints

- Teleport to specific panoId and heading via URL update
- Wait for panorama load and refresh directions
- Enables island-to-island ferry jumps"
```

---

## Task 5: Update CheckpointProximityService for Ferry Detection

**Files:**
- Modify: `server/src/services/checkpoint-proximity.service.ts`
- Test: `server/src/services/__tests__/checkpoint-proximity.service.test.ts`

**Step 1: Write failing test for isNearFerryCheckpoint**

Add to existing test file:

```typescript
describe('isNearFerryCheckpoint', () => {
  it('should return ferry checkpoint if within proximity', async () => {
    const mockFerryCheckpoint = {
      _id: 'ferry-id',
      name: 'Batangas Port',
      type: 'ferry' as const,
      order: 7,
      location: {
        type: 'Point' as const,
        coordinates: [121.0, 14.0],
      },
      ferryDestination: {
        nextCheckpointOrder: 8,
        destinationName: 'Calapan Port, Mindoro',
        journeyDescription: '2-hour ferry crossing',
      },
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockCheckpointsCollection.findOne.mockResolvedValue(mockFerryCheckpoint);

    const result = await service.isNearFerryCheckpoint([121.0, 14.0], 100);

    expect(result).toEqual(mockFerryCheckpoint);
    expect(mockCheckpointsCollection.findOne).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'ferry',
        isActive: true,
      })
    );
  });

  it('should return null if no ferry checkpoint nearby', async () => {
    mockCheckpointsCollection.findOne.mockResolvedValue(null);

    const result = await service.isNearFerryCheckpoint([121.0, 14.0], 100);

    expect(result).toBeNull();
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd server && npx vitest run src/services/__tests__/checkpoint-proximity.service.test.ts -t "isNearFerryCheckpoint"
```

Expected: FAIL with "service.isNearFerryCheckpoint is not a function"

**Step 3: Add isNearFerryCheckpoint method**

Add to `CheckpointProximityService`:

```typescript
  /**
   * Check if near a ferry checkpoint
   * @param coordinates - Current coordinates [longitude, latitude]
   * @param proximityMeters - Proximity threshold in meters (default: 100m)
   * @returns Ferry checkpoint if within proximity, null otherwise
   */
  async isNearFerryCheckpoint(
    coordinates: [number, number],
    proximityMeters: number = 100
  ): Promise<CheckpointDocument | null> {
    const [longitude, latitude] = coordinates;

    const result = await this.fastify.databaseService.checkpoints.findOne({
      type: 'ferry',
      isActive: true,
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          $maxDistance: proximityMeters,
        },
      },
    });

    return result;
  }
```

**Step 4: Update checkProximityToCheckpoints to include type**

Modify the return type and add type field:

```typescript
  async checkProximityToCheckpoints(
    coordinates: [number, number],
    sessionId: string
  ): Promise<
    Array<{
      checkpoint: CheckpointDocument;
      distance: number;
      type: 'landmark' | 'ferry';
    }>
  > {
    const [longitude, latitude] = coordinates;
    const proximityMeters = 100;

    // Get next checkpoint for this session
    const nextCheckpoint =
      await this.fastify.checkpointProgressService.getNextCheckpoint(sessionId);

    if (!nextCheckpoint) {
      return [];
    }

    // Check if current location is within proximity of the next checkpoint
    const result = await this.fastify.databaseService.checkpoints.findOne({
      order: nextCheckpoint.order,
      isActive: true,
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [longitude, latitude],
          },
          $maxDistance: proximityMeters,
        },
      },
    });

    if (!result) {
      return [];
    }

    // Calculate actual distance
    const distance = this.calculateDistance(
      [longitude, latitude],
      result.location.coordinates as [number, number]
    );

    // Check if this checkpoint was already reached
    const progress =
      await this.fastify.checkpointProgressService.getCurrentProgress(
        sessionId
      );
    const alreadyReached = progress.checkpointsReached.includes(result.order);

    // Only return if not already reached
    if (alreadyReached) {
      return [];
    }

    // Mark as reached
    await this.fastify.checkpointProgressService.markCheckpointReached(
      sessionId,
      result.order
    );

    return [
      {
        checkpoint: result,
        distance,
        type: result.type,
      },
    ];
  }
```

**Step 5: Run tests to verify they pass**

```bash
cd server && npx vitest run src/services/__tests__/checkpoint-proximity.service.test.ts
```

Expected: PASS

**Step 6: Commit**

```bash
git add server/src/services/checkpoint-proximity.service.ts server/src/services/__tests__/checkpoint-proximity.service.test.ts
git commit -m "feat: add ferry checkpoint detection to proximity service

- Add isNearFerryCheckpoint method for ferry detection
- Update checkProximityToCheckpoints to include type field
- Only check next checkpoint in sequence for proximity
- Mark checkpoints as reached when proximity detected"
```

---

## Task 6: Update VoteService for Ferry Teleports

**Files:**
- Modify: `server/src/services/vote.service.ts`
- Test: `server/src/services/__tests__/vote.service.test.ts`

**Step 1: Write failing test for handleFerryTeleport**

Add to existing test file:

```typescript
describe('handleFerryTeleport', () => {
  it('should teleport to destination and emit ferry_teleport event', async () => {
    const ferryCheckpoint = {
      _id: 'ferry-id',
      name: 'Batangas Port',
      type: 'ferry' as const,
      order: 7,
      location: {
        type: 'Point' as const,
        coordinates: [121.058, 13.757],
      },
      ferryDestination: {
        nextCheckpointOrder: 8,
        destinationName: 'Calapan Port, Mindoro',
        journeyDescription: '2-hour ferry crossing',
      },
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const destinationCheckpoint = {
      _id: 'dest-id',
      name: 'Calapan Port',
      type: 'landmark' as const,
      order: 8,
      location: {
        type: 'Point' as const,
        coordinates: [121.165, 13.411],
      },
      metadata: {
        verifiedPanoId: 'dest-pano-123',
      },
      heading: 90,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockFastify.checkpointService = {
      getCheckpointByOrder: vi.fn().mockResolvedValue(destinationCheckpoint),
    } as any;

    mockFastify.googleMapService = {
      teleportToPanorama: vi.fn().mockResolvedValue(undefined),
    } as any;

    mockFastify.io = {
      emit: vi.fn(),
    } as any;

    await service['handleFerryTeleport'](ferryCheckpoint);

    expect(mockFastify.googleMapService.teleportToPanorama).toHaveBeenCalledWith(
      'dest-pano-123',
      90
    );
    expect(mockFastify.io.emit).toHaveBeenCalledWith(
      'ferry_teleport',
      expect.objectContaining({
        from: expect.objectContaining({
          checkpointName: 'Batangas Port',
          order: 7,
        }),
        to: expect.objectContaining({
          checkpointName: 'Calapan Port',
          order: 8,
        }),
        journeyDescription: '2-hour ferry crossing',
      })
    );
  });
});
```

**Step 2: Run test to verify it fails**

```bash
cd server && npx vitest run src/services/__tests__/vote.service.test.ts -t "handleFerryTeleport"
```

Expected: FAIL with "handleFerryTeleport is not defined"

**Step 3: Add handleFerryTeleport method to VoteService**

Add this private method to the `VoteService` class:

```typescript
  /**
   * Handle ferry teleportation to next island
   */
  private async handleFerryTeleport(
    ferryCheckpoint: CheckpointDocument
  ): Promise<void> {
    if (!ferryCheckpoint.ferryDestination) {
      this.fastify.log.error(
        { checkpoint: ferryCheckpoint.name },
        'Ferry checkpoint missing ferryDestination data'
      );
      return;
    }

    // Get destination checkpoint
    const destination = await this.fastify.checkpointService.getCheckpointByOrder(
      ferryCheckpoint.ferryDestination.nextCheckpointOrder
    );

    if (!destination) {
      this.fastify.log.error(
        { order: ferryCheckpoint.ferryDestination.nextCheckpointOrder },
        'Destination checkpoint not found'
      );
      return;
    }

    // Use verified panoId if available, otherwise use regular panoId
    const destPanoId =
      destination.metadata?.verifiedPanoId || destination.panoId;

    if (!destPanoId) {
      this.fastify.log.error(
        { checkpoint: destination.name },
        'Destination checkpoint missing panoId'
      );
      return;
    }

    this.fastify.log.info(
      {
        from: ferryCheckpoint.name,
        to: destination.name,
        journey: ferryCheckpoint.ferryDestination.journeyDescription,
      },
      'Ferry teleport initiated'
    );

    // Teleport to destination
    await this.fastify.googleMapService.teleportToPanorama(
      destPanoId,
      destination.heading || 0
    );

    // Emit ferry teleport event
    this.fastify.io.emit('ferry_teleport', {
      from: {
        checkpointName: ferryCheckpoint.name,
        order: ferryCheckpoint.order,
        coordinates: ferryCheckpoint.location.coordinates as [number, number],
      },
      to: {
        checkpointName: destination.name,
        order: destination.order,
        coordinates: destination.location.coordinates as [number, number],
        panoId: destPanoId,
        heading: destination.heading || 0,
      },
      journeyDescription: ferryCheckpoint.ferryDestination.journeyDescription,
      timestamp: new Date().toISOString(),
    });

    this.fastify.log.info(
      {
        from: ferryCheckpoint.name,
        to: destination.name,
      },
      'Ferry teleport completed'
    );
  }
```

**Step 4: Update determineWinner to check for ferry checkpoints**

Add ferry checkpoint check after checkpoint proximity detection (around line 202):

```typescript
          // Check proximity to checkpoints (if proximity service is available)
          if (this.fastify.checkpointProximityService) {
            try {
              // Use a default session ID for now (could be per-connection later)
              const sessionId = 'global-session';

              const reachedCheckpoints =
                await this.fastify.checkpointProximityService.checkProximityToCheckpoints(
                  toCoordinates,
                  sessionId
                );

              // Emit checkpoint_reached event for each newly reached checkpoint
              for (const { checkpoint, distance, type } of reachedCheckpoints) {
                this.fastify.io.emit('checkpoint_reached', {
                  checkpointId: checkpoint._id?.toString() || '',
                  order: checkpoint.order,
                  name: checkpoint.name,
                  type, // NEW: Include type
                  timestamp: cycleEndTime.toISOString(),
                  distance,
                  // NEW: Include ferry destination if ferry checkpoint
                  ...(type === 'ferry' && checkpoint.ferryDestination
                    ? {
                        ferryDestination: {
                          destinationName:
                            checkpoint.ferryDestination.destinationName,
                          nextCheckpointOrder:
                            checkpoint.ferryDestination.nextCheckpointOrder,
                        },
                      }
                    : {}),
                });

                this.fastify.log.info(
                  {
                    checkpoint: checkpoint.name,
                    order: checkpoint.order,
                    type,
                    distance,
                  },
                  'Checkpoint reached - notified all clients'
                );

                // NEW: If ferry checkpoint, trigger teleport
                if (type === 'ferry') {
                  await this.handleFerryTeleport(checkpoint);

                  // Broadcast progress after teleport
                  if (this.fastify.checkpointProgressService) {
                    await this.fastify.checkpointProgressService.broadcastProgress(
                      sessionId
                    );
                  }
                }
              }
            } catch (error) {
              this.fastify.log.error(
                { err: error },
                'Failed to check checkpoint proximity'
              );
            }
          }
```

**Step 5: Add import for CheckpointDocument type**

At the top of the file, add:

```typescript
import type { CheckpointDocument } from '../types/mongodb.js';
```

**Step 6: Run tests to verify they pass**

```bash
cd server && npx vitest run src/services/__tests__/vote.service.test.ts
```

Expected: PASS

**Step 7: Commit**

```bash
git add server/src/services/vote.service.ts server/src/services/__tests__/vote.service.test.ts
git commit -m "feat: add ferry teleport handling to VoteService

- Add handleFerryTeleport method for island-to-island jumps
- Check for ferry checkpoints after winner movement
- Emit ferry_teleport event with journey details
- Broadcast progress after successful teleport
- Use verifiedPanoId for destination if available"
```

---

## Task 7: Update DatabaseService for RouteProgress Collection

**Files:**
- Modify: `server/src/services/database.service.ts`

**Step 1: Add routeProgress collection to DatabaseService**

Add to the collections object:

```typescript
export class DatabaseService {
  private db: Db;
  public checkpoints: Collection<CheckpointDocument>;
  public voteHistory: Collection<VoteHistoryDocument>;
  public routeProgress: Collection<RouteProgressDocument>; // NEW

  constructor(db: Db) {
    this.db = db;
    this.checkpoints = db.collection<CheckpointDocument>('checkpoints');
    this.voteHistory = db.collection<VoteHistoryDocument>('voteHistory');
    this.routeProgress = db.collection<RouteProgressDocument>('routeProgress'); // NEW
  }

  // ... existing methods ...
}
```

**Step 2: Add import for RouteProgressDocument**

At the top of the file:

```typescript
import type {
  CheckpointDocument,
  VoteHistoryDocument,
  RouteProgressDocument, // NEW
} from '../types/mongodb.js';
```

**Step 3: Commit**

```bash
git add server/src/services/database.service.ts
git commit -m "feat: add routeProgress collection to DatabaseService"
```

---

## Task 8: Register CheckpointProgressService in Services Index

**Files:**
- Modify: `server/src/services/index.ts`

**Step 1: Add checkpointProgressService export**

Add to exports:

```typescript
export { checkpointProgressService } from './checkpoint-progress.service.js';
```

**Step 2: Commit**

```bash
git add server/src/services/index.ts
git commit -m "feat: export checkpointProgressService from services index"
```

---

## Task 9: Update Fastify Type Declarations

**Files:**
- Modify: `server/src/types/fastify.d.ts`

**Step 1: Add checkpointProgressService to Fastify instance**

Add to the interface:

```typescript
import type { CheckpointProgressService } from '../services/checkpoint-progress.service.js';

declare module 'fastify' {
  interface FastifyInstance {
    // ... existing services ...
    checkpointProgressService: CheckpointProgressService; // NEW
  }
}
```

**Step 2: Commit**

```bash
git add server/src/types/fastify.d.ts
git commit -m "feat: add checkpointProgressService to Fastify types"
```

---

## Task 10: Register Services in App Initialization

**Files:**
- Modify: `server/src/app.ts`

**Step 1: Import and register CheckpointProgressService**

After existing service registrations:

```typescript
import { checkpointProgressService } from './services/checkpoint-progress.service.js';

// ... in the init function, after other service decorations:

  // Decorate with checkpoint progress service
  fastify.decorate(
    'checkpointProgressService',
    checkpointProgressService(fastify)
  );
```

**Step 2: Commit**

```bash
git add server/src/app.ts
git commit -m "feat: register checkpointProgressService in app initialization"
```

---

## Task 11: Create Checkpoint Verification Script

**Files:**
- Create: `server/src/scripts/verify-checkpoints.ts`

**Step 1: Create verification script**

```typescript
/**
 * Verify Street View coverage for all checkpoints using Google Maps API
 * Usage: npm run build && node dist/scripts/verify-checkpoints.js
 */

import { MongoClient } from 'mongodb';
import { config } from 'dotenv';

config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/phloop';
const DATABASE_NAME = process.env.MONGODB_DATABASE || 'phloop';
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;

if (!GOOGLE_API_KEY) {
  console.error('❌ Error: GOOGLE_API_KEY environment variable is required');
  process.exit(1);
}

interface VerificationResult {
  hasStreetView: boolean;
  panoId?: string;
  actualLocation?: { lat: number; lng: number };
  distance?: number;
}

/**
 * Calculate distance between two coordinates using Haversine formula
 */
function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

/**
 * Verify Street View coverage at specific coordinates
 */
async function verifyCheckpointCoverage(
  lat: number,
  lng: number,
  apiKey: string
): Promise<VerificationResult> {
  const url = `https://maps.googleapis.com/maps/api/streetview/metadata?location=${lat},${lng}&key=${apiKey}`;

  try {
    const response = await fetch(url);
    const data = await response.json();

    if (data.status === 'OK') {
      const distance = calculateDistance(
        lat,
        lng,
        data.location.lat,
        data.location.lng
      );

      return {
        hasStreetView: true,
        panoId: data.pano_id,
        actualLocation: data.location,
        distance,
      };
    }

    return { hasStreetView: false };
  } catch (error) {
    console.error('Error verifying coverage:', error);
    return { hasStreetView: false };
  }
}

async function verifyAllCheckpoints() {
  const client = new MongoClient(MONGODB_URI);

  try {
    console.log('Connecting to MongoDB...');
    await client.connect();

    const db = client.db(DATABASE_NAME);
    const checkpointsCollection = db.collection('checkpoints');

    const checkpoints = await checkpointsCollection.find().sort({ order: 1 }).toArray();

    console.log(`\nVerifying ${checkpoints.length} checkpoints...\n`);

    let verified = 0;
    let failed = 0;

    for (const checkpoint of checkpoints) {
      const [lng, lat] = checkpoint.location.coordinates;
      const result = await verifyCheckpointCoverage(lat, lng, GOOGLE_API_KEY!);

      if (result.hasStreetView && result.distance! < 500) {
        // Update checkpoint with verified data
        await checkpointsCollection.updateOne(
          { _id: checkpoint._id },
          {
            $set: {
              'metadata.verifiedPanoId': result.panoId,
              'metadata.verificationDate': new Date(),
              'metadata.verificationDistance': Math.round(result.distance!),
              updatedAt: new Date(),
            },
          }
        );

        console.log(
          `✅ ${checkpoint.order}. ${checkpoint.name}: Verified (${Math.round(result.distance!)}m away)`
        );
        verified++;
      } else {
        console.error(
          `❌ ${checkpoint.order}. ${checkpoint.name}: No Street View coverage within 500m`
        );
        failed++;
      }

      // Add delay to avoid rate limiting (40 requests per second limit)
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    console.log(`\n📊 Verification Summary:`);
    console.log(`   ✅ Verified: ${verified}`);
    console.log(`   ❌ Failed: ${failed}`);
    console.log(`   📍 Total: ${checkpoints.length}`);

    if (failed > 0) {
      console.log(
        '\n⚠️  Some checkpoints could not be verified. Please review coordinates.'
      );
    }
  } catch (error) {
    console.error('❌ Error during verification:', error);
    throw error;
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

// Run verification
verifyAllCheckpoints()
  .then(() => {
    console.log('\n✨ Verification completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Verification failed:', error);
    process.exit(1);
  });
```

**Step 2: Add script command to package.json**

Add to scripts:

```json
"verify:checkpoints": "node dist/scripts/verify-checkpoints.js"
```

**Step 3: Commit**

```bash
git add server/src/scripts/verify-checkpoints.ts server/package.json
git commit -m "feat: add checkpoint verification script

- Verify Street View coverage using Google Maps Metadata API
- Calculate distance from requested to actual panorama
- Update checkpoints with verifiedPanoId within 500m
- Add rate limiting delay to avoid API quota issues"
```

---

## Task 12: Create Philippines Loop Checkpoint Data

**Files:**
- Create: `server/src/scripts/seed-philippines-loop.ts`

**Step 1: Create comprehensive checkpoint seed data**

```typescript
/**
 * Seed Philippines Loop checkpoints (35 total: 25 landmarks + 10 ferries)
 * Usage: npm run build && node dist/scripts/seed-philippines-loop.js
 */

import { MongoClient } from 'mongodb';
import { config } from 'dotenv';

config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/phloop';
const DATABASE_NAME = process.env.MONGODB_DATABASE || 'phloop';

const philippinesLoopCheckpoints = [
  // NORTH LUZON (Start)
  {
    name: 'Vigan Heritage Village',
    description: 'Best-preserved Spanish colonial town in Asia - Loop starting point',
    order: 1,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.3869, 17.5747] },
    region: 'Ilocos Sur',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 90, tags: ['unesco', 'historic', 'spanish-colonial'] },
  },
  {
    name: 'Banaue Rice Terraces',
    description: 'Ancient rice terraces carved into mountains',
    order: 2,
    type: 'landmark',
    location: { type: 'Point', coordinates: [121.0583, 16.9285] },
    region: 'Ifugao',
    isActive: true,
    metadata: { difficulty: 'hard', estimatedTime: 180, tags: ['unesco', 'nature', 'culture'] },
  },

  // CENTRAL LUZON
  {
    name: 'Luneta Park',
    description: 'Historic urban park in Manila',
    order: 3,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9789, 14.5832] },
    region: 'Metro Manila',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['historic', 'park'] },
  },
  {
    name: 'Intramuros',
    description: 'Historic walled area within Manila, established 1571',
    order: 4,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9736, 14.5903] },
    region: 'Metro Manila',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 60, tags: ['historic', 'fortress'] },
  },
  {
    name: 'Tagaytay Viewpoint',
    description: 'Scenic viewpoint overlooking Taal Lake and Volcano',
    order: 5,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9406, 14.1094] },
    region: 'Cavite',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['scenic', 'nature'] },
  },
  {
    name: 'Taal Volcano Viewpoint',
    description: 'Active volcano on an island within a lake',
    order: 6,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9933, 14.0022] },
    region: 'Batangas',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 120, tags: ['nature', 'volcano'] },
  },

  // FERRY: Batangas → Mindoro
  {
    name: 'Batangas Port Ferry Terminal',
    description: 'Ferry departure to Mindoro Island',
    order: 7,
    type: 'ferry',
    location: { type: 'Point', coordinates: [121.058, 13.757] },
    region: 'Batangas',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 8,
      destinationName: 'Calapan Port, Mindoro',
      journeyDescription: '2-hour ferry crossing across Verde Island Passage',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // MINDORO
  {
    name: 'Calapan City',
    description: 'Capital of Mindoro Oriental province',
    order: 8,
    type: 'landmark',
    location: { type: 'Point', coordinates: [121.165, 13.411] },
    region: 'Mindoro Oriental',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['city', 'coastal'] },
  },
  {
    name: 'Puerto Galera Beach',
    description: 'Famous beach resort town in Mindoro',
    order: 9,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.9545, 13.5056] },
    region: 'Mindoro Oriental',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 60, tags: ['beach', 'resort'] },
  },

  // FERRY: Mindoro → Panay
  {
    name: 'Roxas Port',
    description: 'Ferry departure to Panay Island',
    order: 10,
    type: 'ferry',
    location: { type: 'Point', coordinates: [120.9198, 13.4389] },
    region: 'Mindoro Occidental',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 11,
      destinationName: 'Caticlan Port (Boracay Gateway)',
      journeyDescription: '4-hour ferry to Panay Island',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // PANAY ISLAND
  {
    name: 'Boracay White Beach',
    description: 'World-famous white sand beach resort',
    order: 11,
    type: 'landmark',
    location: { type: 'Point', coordinates: [121.9264, 11.9674] },
    region: 'Aklan',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 60, tags: ['beach', 'resort', 'tropical'] },
  },
  {
    name: 'Iloilo City Historic District',
    description: 'Historic city center with Spanish colonial architecture',
    order: 12,
    type: 'landmark',
    location: { type: 'Point', coordinates: [122.5621, 10.7202] },
    region: 'Iloilo',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['historic', 'city'] },
  },

  // FERRY: Panay → Negros
  {
    name: 'Iloilo Port',
    description: 'Ferry departure to Negros Island',
    order: 13,
    type: 'ferry',
    location: { type: 'Point', coordinates: [122.5450, 10.6950] },
    region: 'Iloilo',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 14,
      destinationName: 'Bacolod Port, Negros',
      journeyDescription: '1-hour ferry across Guimaras Strait',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // NEGROS ISLAND
  {
    name: 'Bacolod City',
    description: 'City of Smiles - capital of Negros Occidental',
    order: 14,
    type: 'landmark',
    location: { type: 'Point', coordinates: [122.9540, 10.6770] },
    region: 'Negros Occidental',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['city', 'culture'] },
  },
  {
    name: 'Mambukal Mountain Resort',
    description: 'Natural hot springs and waterfalls resort',
    order: 15,
    type: 'landmark',
    location: { type: 'Point', coordinates: [122.8833, 10.2667] },
    region: 'Negros Occidental',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 90, tags: ['nature', 'resort'] },
  },

  // FERRY: Negros → Cebu
  {
    name: 'Dumaguete Port',
    description: 'Ferry departure to Cebu Island',
    order: 16,
    type: 'ferry',
    location: { type: 'Point', coordinates: [123.3086, 9.3068] },
    region: 'Negros Oriental',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 17,
      destinationName: 'Cebu City Port',
      journeyDescription: '3-hour ferry to Cebu Island',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // CEBU ISLAND
  {
    name: "Cebu City - Magellan's Cross",
    description: 'Historic cross planted by Ferdinand Magellan in 1521',
    order: 17,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.9017, 10.2934] },
    region: 'Cebu',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['historic', 'landmark'] },
  },
  {
    name: 'Kawasan Falls',
    description: 'Three-tiered waterfall with turquoise pools',
    order: 18,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.3742, 9.8087] },
    region: 'Cebu',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 120, tags: ['nature', 'waterfall'] },
  },

  // FERRY: Cebu → Bohol
  {
    name: 'Cebu Port',
    description: 'Ferry departure to Bohol Island',
    order: 19,
    type: 'ferry',
    location: { type: 'Point', coordinates: [123.9105, 10.2933] },
    region: 'Cebu',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 20,
      destinationName: 'Tagbilaran Port, Bohol',
      journeyDescription: '2-hour ferry to Bohol Island',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // BOHOL ISLAND
  {
    name: 'Chocolate Hills',
    description: 'Geological formation with 1,200+ cone-shaped hills',
    order: 20,
    type: 'landmark',
    location: { type: 'Point', coordinates: [124.1694, 9.7945] },
    region: 'Bohol',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 90, tags: ['nature', 'geological'] },
  },
  {
    name: 'Panglao Beach',
    description: 'Beautiful white sand beach in Bohol',
    order: 21,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.7544, 9.5833] },
    region: 'Bohol',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 60, tags: ['beach', 'resort'] },
  },

  // FERRY: Bohol → Mindanao
  {
    name: 'Tagbilaran Port',
    description: 'Ferry departure to Mindanao Island',
    order: 22,
    type: 'ferry',
    location: { type: 'Point', coordinates: [123.8544, 9.6477] },
    region: 'Bohol',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 23,
      destinationName: 'Cagayan de Oro Port, Mindanao',
      journeyDescription: '4-hour ferry to Northern Mindanao',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // MINDANAO
  {
    name: 'Cagayan de Oro City',
    description: 'Gateway to Northern Mindanao',
    order: 23,
    type: 'landmark',
    location: { type: 'Point', coordinates: [124.6455, 8.4542] },
    region: 'Misamis Oriental',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['city'] },
  },
  {
    name: 'Davao City',
    description: 'Largest city in Mindanao, near Mt. Apo',
    order: 24,
    type: 'landmark',
    location: { type: 'Point', coordinates: [125.6128, 7.0731] },
    region: 'Davao del Sur',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['city'] },
  },
  {
    name: 'Zamboanga City',
    description: 'Asia\'s Latin City - westernmost city in Mindanao',
    order: 25,
    type: 'landmark',
    location: { type: 'Point', coordinates: [122.0790, 6.9214] },
    region: 'Zamboanga del Sur',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 60, tags: ['city', 'coastal'] },
  },

  // FERRY: Mindanao → Palawan
  {
    name: 'Zamboanga Port',
    description: 'Ferry departure to Palawan Island',
    order: 26,
    type: 'ferry',
    location: { type: 'Point', coordinates: [122.0700, 6.9100] },
    region: 'Zamboanga del Sur',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 27,
      destinationName: 'Puerto Princesa, Palawan',
      journeyDescription: '8-hour ferry to Palawan Island',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // PALAWAN
  {
    name: 'Puerto Princesa City',
    description: 'Capital of Palawan, gateway to pristine nature',
    order: 27,
    type: 'landmark',
    location: { type: 'Point', coordinates: [118.7384, 9.7392] },
    region: 'Palawan',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['city', 'nature'] },
  },
  {
    name: 'Puerto Princesa Subterranean River',
    description: 'UNESCO World Heritage underground river',
    order: 28,
    type: 'landmark',
    location: { type: 'Point', coordinates: [118.9183, 10.1699] },
    region: 'Palawan',
    isActive: true,
    metadata: { difficulty: 'hard', estimatedTime: 150, tags: ['unesco', 'nature', 'cave'] },
  },
  {
    name: 'El Nido',
    description: 'Stunning limestone karsts and pristine beaches',
    order: 29,
    type: 'landmark',
    location: { type: 'Point', coordinates: [119.4008, 11.1949] },
    region: 'Palawan',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 120, tags: ['beach', 'nature', 'scenic'] },
  },

  // FERRY: Palawan → Manila
  {
    name: 'Puerto Princesa Port',
    description: 'Ferry/Flight return to Manila',
    order: 30,
    type: 'ferry',
    location: { type: 'Point', coordinates: [118.7350, 9.7450] },
    region: 'Palawan',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 31,
      destinationName: 'Manila Bay Port',
      journeyDescription: '24-hour ferry (or 1-hour flight) to Manila',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // FERRY: Manila → Bicol
  {
    name: 'Manila Bay Port',
    description: 'Departure to Bicol Region',
    order: 31,
    type: 'ferry',
    location: { type: 'Point', coordinates: [120.9750, 14.5800] },
    region: 'Metro Manila',
    isActive: true,
    ferryDestination: {
      nextCheckpointOrder: 32,
      destinationName: 'Legazpi Port, Bicol',
      journeyDescription: 'Ferry to Bicol Region',
    },
    metadata: { tags: ['ferry', 'transport'] },
  },

  // BICOL REGION (East Coast Return)
  {
    name: 'Mayon Volcano',
    description: 'Perfect cone-shaped active volcano',
    order: 32,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.6856, 13.2572] },
    region: 'Albay',
    isActive: true,
    metadata: { difficulty: 'hard', estimatedTime: 120, tags: ['nature', 'volcano'] },
  },
  {
    name: 'Naga City',
    description: 'Pilgrim city of Bicol region',
    order: 33,
    type: 'landmark',
    location: { type: 'Point', coordinates: [123.1816, 13.6218] },
    region: 'Camarines Sur',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 45, tags: ['city', 'cultural'] },
  },

  // NORTH LUZON RETURN
  {
    name: 'Baler',
    description: 'Surfing capital of the Philippines, birthplace of Philippine surfing',
    order: 34,
    type: 'landmark',
    location: { type: 'Point', coordinates: [121.5597, 15.7606] },
    region: 'Aurora',
    isActive: true,
    metadata: { difficulty: 'medium', estimatedTime: 60, tags: ['beach', 'surf', 'coastal'] },
  },
  {
    name: 'Return to Vigan',
    description: 'Complete the Philippines loop!',
    order: 35,
    type: 'landmark',
    location: { type: 'Point', coordinates: [120.3869, 17.5747] },
    region: 'Ilocos Sur',
    isActive: true,
    metadata: { difficulty: 'easy', estimatedTime: 30, tags: ['completion', 'loop-end'] },
  },
];

async function seedPhilippinesLoop() {
  const client = new MongoClient(MONGODB_URI);

  try {
    console.log('Connecting to MongoDB...');
    await client.connect();

    const db = client.db(DATABASE_NAME);
    const checkpointsCollection = db.collection('checkpoints');

    // Check existing checkpoints
    const existingCount = await checkpointsCollection.countDocuments();
    if (existingCount > 0) {
      console.log(`\n⚠️  Found ${existingCount} existing checkpoints.`);
      console.log('Please clear the collection first: db.checkpoints.deleteMany({})');
      return;
    }

    // Add timestamps
    const checkpointsWithTimestamps = philippinesLoopCheckpoints.map((cp) => ({
      ...cp,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    console.log(`\nInserting ${checkpointsWithTimestamps.length} checkpoints...`);
    const result = await checkpointsCollection.insertMany(checkpointsWithTimestamps);

    console.log(`✅ Successfully inserted ${result.insertedCount} checkpoints!`);

    // Print summary
    const landmarks = checkpointsWithTimestamps.filter((cp) => cp.type === 'landmark');
    const ferries = checkpointsWithTimestamps.filter((cp) => cp.type === 'ferry');

    console.log(`\n📊 Philippines Loop Summary:`);
    console.log(`   ⭐ Landmarks: ${landmarks.length}`);
    console.log(`   🚢 Ferry crossings: ${ferries.length}`);
    console.log(`   📍 Total checkpoints: ${checkpointsWithTimestamps.length}`);

    console.log('\n🗺️  Route:');
    console.log('   North Luzon → Central Luzon → Mindoro →');
    console.log('   Panay → Negros → Cebu → Bohol →');
    console.log('   Mindanao → Palawan → Bicol → North Luzon');

    console.log('\n📍 Next steps:');
    console.log('   1. Run verification: npm run verify:checkpoints');
    console.log('   2. Start server: npm run dev');
    console.log('   3. Access checkpoints: GET http://localhost:3000/api/checkpoints');
  } catch (error) {
    console.error('❌ Error seeding checkpoints:', error);
    throw error;
  } finally {
    await client.close();
    console.log('\nMongoDB connection closed.');
  }
}

// Run seeding
seedPhilippinesLoop()
  .then(() => {
    console.log('\n✨ Philippines Loop seeding completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Seeding failed:', error);
    process.exit(1);
  });
```

**Step 2: Add seed script command to package.json**

```json
"seed:philippines-loop": "node dist/scripts/seed-philippines-loop.js"
```

**Step 3: Commit**

```bash
git add server/src/scripts/seed-philippines-loop.ts server/package.json
git commit -m "feat: add Philippines loop checkpoint seed data

- 35 checkpoints: 25 landmarks + 10 ferry crossings
- Complete loop: Luzon → Mindoro → Visayas → Mindanao → Palawan → Luzon
- Ferry checkpoints with destination data
- Comprehensive metadata for each location"
```

---

## Task 13: Update GET /api/checkpoints Endpoint

**Files:**
- Modify: `server/src/routes/checkpoints.ts`

**Step 1: Update getCheckpointsGeoJSON to include type and ferryDestination**

Find the route handler and update it:

```typescript
fastify.get('/', async (request, reply) => {
  const checkpoints = await fastify.checkpointService.getActiveCheckpoints();

  const featureCollection = {
    type: 'FeatureCollection',
    features: checkpoints.map((checkpoint) => ({
      type: 'Feature',
      geometry: checkpoint.location,
      properties: {
        name: checkpoint.name,
        description: checkpoint.description,
        order: checkpoint.order,
        panoId: checkpoint.panoId,
        region: checkpoint.region,
        type: checkpoint.type, // NEW
        ...(checkpoint.type === 'ferry' && checkpoint.ferryDestination // NEW
          ? { ferryDestination: checkpoint.ferryDestination }
          : {}),
        metadata: checkpoint.metadata,
      },
    })),
  };

  return featureCollection;
});
```

**Step 2: Commit**

```bash
git add server/src/routes/checkpoints.ts
git commit -m "feat: include type and ferryDestination in checkpoints API

- Add type field (landmark/ferry) to GeoJSON properties
- Include ferryDestination for ferry checkpoints
- Enables client to distinguish checkpoint types"
```

---

## Task 14: Create GET /api/checkpoints/progress Endpoint

**Files:**
- Modify: `server/src/routes/checkpoints.ts`

**Step 1: Add progress endpoint**

Add after the existing GET / route:

```typescript
fastify.get('/progress', async (request, reply) => {
  const sessionId = 'global-session';

  const progress =
    await fastify.checkpointProgressService.getCurrentProgress(sessionId);
  const nextCheckpoint =
    await fastify.checkpointProgressService.getNextCheckpoint(sessionId);
  const allCheckpoints = await fastify.checkpointService.getActiveCheckpoints();

  if (!nextCheckpoint) {
    return reply.code(404).send({ error: 'No checkpoints found' });
  }

  const currentCoords =
    await fastify.googleMapService.extractCurrentCoordinates();
  const distanceToNext =
    await fastify.checkpointProgressService.getDistanceToNextCheckpoint([
      parseFloat(currentCoords.lng),
      parseFloat(currentCoords.lat),
    ]);

  const loopProgress =
    (progress.checkpointsReached.length / allCheckpoints.length) * 100;

  return {
    currentCheckpoint: progress.currentCheckpointOrder,
    totalCheckpoints: allCheckpoints.length,
    checkpointsReached: progress.checkpointsReached,
    distanceToNext: Math.round(distanceToNext),
    nextCheckpoint: {
      name: nextCheckpoint.name,
      type: nextCheckpoint.type,
      order: nextCheckpoint.order,
      description: nextCheckpoint.description,
      region: nextCheckpoint.region,
    },
    loopProgress: Math.round(loopProgress),
    loopStartTime: progress.loopStartTime.toISOString(),
    loopCompletedAt: progress.loopCompletedAt?.toISOString(),
  };
});
```

**Step 2: Commit**

```bash
git add server/src/routes/checkpoints.ts
git commit -m "feat: add GET /api/checkpoints/progress endpoint

- Return current loop progress for global session
- Include next checkpoint details and distance
- Calculate loop completion percentage
- Show loop start and completion times"
```

---

## Implementation Complete

All tasks implemented! Next steps:

1. **Build TypeScript**: `cd server && npm run build`
2. **Seed checkpoints**: `npm run seed:philippines-loop`
3. **Verify coverage**: `npm run verify:checkpoints`
4. **Run tests**: `npm test`
5. **Start server**: `npm run dev`

## Testing Checklist

- [ ] All unit tests pass
- [ ] CheckpointProgressService tracks loop correctly
- [ ] Ferry teleports work between islands
- [ ] Progress broadcasts to clients
- [ ] Verification script validates Street View coverage
- [ ] All 35 checkpoints seeded successfully
- [ ] GET /api/checkpoints includes type field
- [ ] GET /api/checkpoints/progress returns accurate data
