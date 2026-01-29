# Database-Driven Server Initialization Design

**Date**: 2026-01-29
**Status**: Approved

## Problem

Server currently uses hardcoded default coordinates when no cached panorama exists in Redis. We want to use the database to resume where the game left off, making the system stateless and resilient to Redis restarts.

## Solution

On server startup, query vote history to find the last location and use that to initialize Google Maps. Remove Redis caching for panorama data while keeping Redis for vote counting.

## Key Architectural Changes

1. **Remove Redis as source of truth for current panorama**
   - Redis will only be used for vote counting (fast increments)
   - No more `panorama:current` Redis key

2. **Google Maps service instance becomes the live state during gameplay**
   - The iframe URL contains the current pano ID and heading
   - `getCurrentPanoWithHeading()` queries the iframe directly

3. **MongoDB vote history is the persistent source of truth**
   - Most recent vote history destination = where we left off
   - Survives server restarts and Redis flushes

4. **Checkpoint collection provides the fallback starting point**
   - If no vote history exists, use first checkpoint
   - Natural starting point for new games

## Detailed Design

### 1. Server Initialization Flow (app.ts)

**Current behavior** (lines 47-90):
1. Check Redis for cached panorama
2. If exists: Initialize Google Maps with cached pano
3. If not exists: Initialize with DEFAULT_COORDINATES

**New behavior**:
```typescript
app.addHook('onReady', async () => {
  try {
    // Step 1: Query database for last location
    const lastLocation = await getLastKnownLocation();

    // Step 2: Initialize Google Maps with that location
    if (lastLocation.pano) {
      await app.googleMapService.initialize({
        pano: lastLocation.pano,
        heading: lastLocation.heading,
      });
    } else if (lastLocation.coordinates) {
      await app.googleMapService.initialize({
        coordinates: lastLocation.coordinates,
      });
    }

    app.log.info({ lastLocation }, 'Initialized Google Maps from database');
  } catch (error) {
    app.log.error({ error }, 'Failed to initialize from database');
    throw error;
  }
});
```

**New helper function** `getLastKnownLocation()`:
1. Try: Query most recent vote history → return `toLocation`
2. Fallback: Query first checkpoint (order=1) → return checkpoint location
3. Error: Throw (no silent fallback to hardcoded coordinates)

### 2. PanoramaService Changes

**Keep the service but simplify it** (backward compatible):

```typescript
class PanoramaService {
  async getPanoramaData(): Promise<PanoramaData> {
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
  }
}
```

**Methods to remove** (no longer needed):
- `setCurrentPanorama()` - No Redis caching
- `getCurrentPanorama()` - Use GoogleMapService instead
- `hasCurrentPanorama()` - Not needed
- `clearCurrentPanorama()` - Not needed
- `getOrFetchCurrentPanorama()` - Use GoogleMapService instead

### 3. Vote Service Changes (vote.service.ts)

**Remove line 78**:
```typescript
// DELETE THIS LINE:
await this.fastify.panoramaService.setCurrentPanorama(pano, heading);
```

The Google Maps service already moved to the new location, so it's already the current state.

### 4. Routes Changes (routes/index.ts)

**No changes needed** - The route stays the same:
```typescript
const panoramaData = await app.panoramaService.getPanoramaData();
```

Since PanoramaService keeps the same API (just changes implementation), routes are backward compatible.

### 5. Cleanup - Remove Hardcoded Defaults

**Files to modify**:

1. `src/services/panorama.service.ts`
   - Remove DEFAULT_COORDINATES constant (lines 6-9)

2. `src/services/google-map.service.ts`
   - Remove DEFAULT_COORDINATES constant (lines 3-6)
   - Remove `getDefaultCoordinates()` method (lines 35-37)
   - Remove `loadDefaultCoordinates()` method (lines 680-686)

## Files to Modify

1. ✏️ `src/app.ts` - Update `onReady` hook with new initialization logic
2. ✏️ `src/services/panorama.service.ts` - Simplify to thin wrapper, remove Redis methods
3. ✏️ `src/services/vote.service.ts` - Remove `setCurrentPanorama()` call
4. ✏️ `src/services/google-map.service.ts` - Remove DEFAULT_COORDINATES and related methods
5. ✏️ `src/routes/index.ts` - No changes (backward compatible)

## Benefits

1. **Stateless**: Server can restart without losing position
2. **Simpler**: One source of truth (database for persistence, Google Maps for live state)
3. **Resilient**: Redis can be flushed without losing game progress
4. **Clear separation**: Vote counting (Redis) vs. game state (database + Google Maps)

## Migration Path

1. Deploy changes
2. Server will ignore any existing `panorama:current` in Redis
3. Server will initialize from vote history on startup
4. Old Redis key can be manually deleted: `redis-cli DEL panorama:current`

## Testing

1. Test server startup with existing vote history
2. Test server startup with no vote history (fallback to checkpoint)
3. Test server startup with no vote history and no checkpoints (should fail gracefully)
4. Test client connection gets correct panorama from Google Maps service
5. Test vote cycle doesn't try to cache to Redis
