# Database-Driven Server Initialization Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Remove hardcoded default coordinates and use vote history + checkpoints from database to determine server starting location.

**Architecture:** Query MongoDB vote history on server startup to find last known position. Fall back to first checkpoint if no history exists. Simplify PanoramaService to a thin wrapper around GoogleMapService. Remove Redis caching for panorama data (keep Redis for vote counting only).

**Tech Stack:** Fastify, TypeScript, MongoDB, Redis, Puppeteer (Google Maps)

---

## Task 1: Create Helper Function to Get Last Known Location

**Files:**
- Modify: `server/src/app.ts`

**Step 1: Add helper function before buildApp()**

Add this function at the top of the file, after imports:

```typescript
interface LastKnownLocation {
  pano?: string;
  heading?: string;
  coordinates?: {
    lat: string;
    lng: string;
  };
}

async function getLastKnownLocation(
  app: FastifyInstance
): Promise<LastKnownLocation> {
  // Try to get last location from vote history
  if (app.voteHistoryService) {
    try {
      const recentHistory = await app.voteHistoryService.getRecentVoteHistory(1, 0);

      if (recentHistory.length > 0) {
        const lastVote = recentHistory[0];
        const [lng, lat] = lastVote.toLocation.coordinates.coordinates;

        app.log.info(
          {
            pano: lastVote.toLocation.panoId,
            heading: lastVote.toLocation.heading,
            coordinates: { lat, lng },
          },
          'Found last location from vote history'
        );

        return {
          pano: lastVote.toLocation.panoId,
          heading: lastVote.toLocation.heading.toString(),
          coordinates: {
            lat: lat.toString(),
            lng: lng.toString(),
          },
        };
      }

      app.log.info('No vote history found');
    } catch (error) {
      app.log.error({ error }, 'Failed to query vote history');
    }
  }

  // Fallback: get first checkpoint
  if (app.checkpointService) {
    try {
      const firstCheckpoint = await app.checkpointService.getCheckpointByOrder(1);

      if (firstCheckpoint) {
        const [lng, lat] = firstCheckpoint.location.coordinates;

        app.log.info(
          {
            checkpoint: firstCheckpoint.name,
            coordinates: { lat, lng },
            panoId: firstCheckpoint.panoId,
          },
          'Using first checkpoint as starting location'
        );

        return {
          pano: firstCheckpoint.panoId,
          coordinates: {
            lat: lat.toString(),
            lng: lng.toString(),
          },
        };
      }

      app.log.warn('No checkpoints found in database');
    } catch (error) {
      app.log.error({ error }, 'Failed to query checkpoints');
    }
  }

  throw new Error(
    'Cannot determine starting location: no vote history and no checkpoints found'
  );
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd server && npm run build`
Expected: SUCCESS - no compilation errors

**Step 3: Commit**

```bash
git add server/src/app.ts
git commit -m "feat: add helper to get last known location from database

Query vote history for last position, fallback to first checkpoint.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 2: Update Server Initialization Logic

**Files:**
- Modify: `server/src/app.ts:47-90`

**Step 1: Replace onReady hook initialization logic**

Find the `app.addHook('onReady', async () => {` block starting at line 47 and replace the entire contents with:

```typescript
app.addHook('onReady', async () => {
  // Get last known location from database
  try {
    const lastLocation = await getLastKnownLocation(app);

    if (lastLocation.pano) {
      // Initialize with pano ID and heading
      app.log.info(
        { pano: lastLocation.pano, heading: lastLocation.heading },
        'Initializing Google Maps with pano from database'
      );

      await app.googleMapService.initialize({
        pano: lastLocation.pano,
        heading: lastLocation.heading || '45',
      });

      app.log.info(
        { pano: lastLocation.pano },
        'Google Maps initialized with pano from database'
      );
    } else if (lastLocation.coordinates) {
      // Initialize with coordinates
      app.log.info(
        { coordinates: lastLocation.coordinates },
        'Initializing Google Maps with coordinates from database'
      );

      await app.googleMapService.initialize({
        coordinates: lastLocation.coordinates,
      });

      app.log.info(
        { coordinates: lastLocation.coordinates },
        'Google Maps initialized with coordinates from database'
      );
    }
  } catch (error) {
    app.log.error({ error }, 'Failed to initialize Google Maps from database');
    throw error;
  }
});
```

**Step 2: Verify TypeScript compiles**

Run: `cd server && npm run build`
Expected: SUCCESS - no compilation errors

**Step 3: Commit**

```bash
git add server/src/app.ts
git commit -m "feat: initialize server from database on startup

Use vote history or checkpoint to determine starting location.
Remove Redis cache dependency for initialization.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 3: Simplify PanoramaService

**Files:**
- Modify: `server/src/services/panorama.service.ts`

**Step 1: Replace entire PanoramaService class**

Replace the entire class (lines 11-173) with:

```typescript
export interface PanoramaData {
  pano: string;
  heading: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}

export class PanoramaService {
  private fastify: FastifyInstance;

  constructor(fastify: FastifyInstance) {
    this.fastify = fastify;
  }

  async getPanoramaData(): Promise<PanoramaData> {
    try {
      const { pano, heading } = await this.fastify.googleMapService.getCurrentPanoWithHeading();
      const coordinates = await this.fastify.googleMapService.extractCurrentCoordinates();

      return {
        pano,
        heading,
        coordinates: {
          lat: parseFloat(coordinates.lat),
          lng: parseFloat(coordinates.lng),
        },
      };
    } catch (error) {
      this.fastify.log.error({ error }, 'Failed to get panorama data from Google Maps');
      throw new Error(
        `Failed to get panorama data: ${error instanceof Error ? error.message : 'Unknown error'}`
      );
    }
  }
}

export const panoramaService = (fastify: FastifyInstance): PanoramaService => {
  return new PanoramaService(fastify);
};
```

**Step 2: Remove unused imports and constants**

Remove these lines from the top of the file:
- Line 3: `const CURRENT_PANO_KEY = 'panorama:current';`
- Lines 6-9: The `DEFAULT_COORDINATES` constant

**Step 3: Verify TypeScript compiles**

Run: `cd server && npm run build`
Expected: SUCCESS - no compilation errors

**Step 4: Commit**

```bash
git add server/src/services/panorama.service.ts
git commit -m "refactor: simplify PanoramaService to thin wrapper

Remove Redis caching logic. Service now delegates to GoogleMapService
for current panorama state. Removed unused methods.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 4: Remove Redis Caching from Vote Service

**Files:**
- Modify: `server/src/services/vote.service.ts:78`

**Step 1: Remove setCurrentPanorama call**

Find line 78:
```typescript
await this.fastify.panoramaService.setCurrentPanorama(pano, heading);
```

Delete this entire line.

**Step 2: Verify TypeScript compiles**

Run: `cd server && npm run build`
Expected: SUCCESS - no compilation errors

**Step 3: Commit**

```bash
git add server/src/services/vote.service.ts
git commit -m "refactor: remove panorama Redis caching from vote service

Google Maps service already holds current state after navigation.
No need to cache to Redis.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 5: Remove Default Coordinates from GoogleMapService

**Files:**
- Modify: `server/src/services/google-map.service.ts`

**Step 1: Remove DEFAULT_COORDINATES constant**

Delete lines 3-6:
```typescript
const DEFAULT_COORDINATES = {
  lat: '18.6048306',
  lng: '120.8551126',
};
```

**Step 2: Update currentCoordinates initialization**

Find line 29:
```typescript
private currentCoordinates: { lat: string; lng: string } = DEFAULT_COORDINATES;
```

Change to:
```typescript
private currentCoordinates: { lat: string; lng: string } = { lat: '0', lng: '0' };
```

**Step 3: Remove getDefaultCoordinates method**

Delete lines 35-37:
```typescript
getDefaultCoordinates(): { lat: string; lng: string } {
  return DEFAULT_COORDINATES;
}
```

**Step 4: Update initialize method to remove DEFAULT_COORDINATES reference**

Find line 177:
```typescript
const initCoords = options?.coordinates || DEFAULT_COORDINATES;
```

Change to:
```typescript
const initCoords = options?.coordinates || this.currentCoordinates;
```

**Step 5: Remove loadDefaultCoordinates method**

Delete lines 680-686:
```typescript
async loadDefaultCoordinates(): Promise<{ pano: string; heading: string }> {
  console.log('Loading default coordinates');
  return await this.loadCoordinates(
    DEFAULT_COORDINATES.lat,
    DEFAULT_COORDINATES.lng
  );
}
```

**Step 6: Verify TypeScript compiles**

Run: `cd server && npm run build`
Expected: SUCCESS - no compilation errors

**Step 7: Commit**

```bash
git add server/src/services/google-map.service.ts
git commit -m "refactor: remove hardcoded default coordinates

Remove DEFAULT_COORDINATES constant and related methods.
Initialization now requires explicit coordinates or pano.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Task 6: Update PanoramaData Interface

**Files:**
- Modify: `server/src/services/panorama.service.ts`

**Step 1: Update interface to remove optional coordinates**

The interface at the top of panorama.service.ts should now be:

```typescript
export interface PanoramaData {
  pano: string;
  heading: string;
  coordinates: {
    lat: number;
    lng: number;
  };
}
```

This is already done in Task 3, so just verify it matches.

**Step 2: Verify TypeScript compiles**

Run: `cd server && npm run build`
Expected: SUCCESS - no compilation errors

---

## Task 7: Final Verification

**Files:**
- All modified files

**Step 1: Build the project**

Run: `cd server && npm run build`
Expected: SUCCESS - clean build with no errors

**Step 2: Verify MongoDB and Redis are running**

Run: `docker ps | grep -E "(mongo|redis)"`
Expected: Both containers running

**Step 3: Start the server in development mode**

Run: `cd server && npm run dev`
Expected:
- Server queries database for last location
- Logs show "Found last location from vote history" OR "Using first checkpoint as starting location"
- Google Maps initializes with that location
- Server starts successfully without timeout

**Step 4: Check server logs**

Look for these log entries:
- ✅ "Found last location from vote history" (if vote history exists)
- ✅ "Initializing Google Maps with pano from database"
- ✅ "Google Maps initialized with pano from database"
- ✅ Server started successfully

**Step 5: Test client connection**

In another terminal, check that clients receive panorama data:
1. Open client in browser
2. Check browser console for panorama_update event
3. Verify pano ID and coordinates are correct

**Step 6: Commit verification notes**

```bash
git add -A
git commit -m "docs: add verification notes for database initialization

Confirmed server initializes from database successfully.

Co-Authored-By: Claude Sonnet 4.5 <noreply@anthropic.com>"
```

---

## Testing Strategy

Since this project has no test suite configured, manual testing is required:

1. **Test with existing vote history:**
   - Ensure vote history collection has data
   - Server should initialize at last voted location

2. **Test with no vote history:**
   - Clear vote history collection
   - Ensure checkpoints collection has data
   - Server should initialize at first checkpoint

3. **Test with empty database:**
   - Clear both collections
   - Server should throw error and fail to start
   - Error message should be clear about missing data

4. **Test Redis independence:**
   - Flush Redis cache: `redis-cli FLUSHALL`
   - Server should still initialize from database
   - Proves Redis is no longer source of truth for panorama

---

## Rollback Plan

If issues occur, rollback with:

```bash
git checkout main
git worktree remove .worktrees/database-init --force
```

Then investigate issues before retrying.

---

## Post-Implementation Cleanup

After successful implementation and testing:

1. Use @superpowers:finishing-a-development-branch skill
2. Choose merge strategy (direct merge vs PR)
3. Clean up worktree
4. Remove old Redis key if it exists: `redis-cli DEL panorama:current`
