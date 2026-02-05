# Philippines Loop Design

**Date:** 2026-02-06
**Status:** Approved
**Author:** Claude + User

## Overview

Transform Phloop from random Street View exploration into a guided loop through the entire Philippines archipelago. Users vote on directions to navigate through 35+ checkpoints covering Luzon, Mindoro, Visayas, Mindanao, and Palawan, with ferry teleports bridging island gaps.

## Goals

1. **Complete Philippines coverage**: Loop through all major regions (Luzon → Mindoro → Visayas → Mindanao → Palawan → back to Luzon)
2. **Island connectivity**: Use ferry checkpoints to teleport across water gaps where Street View doesn't exist
3. **Organic exploration**: Maintain free voting without direction hints - community discovers checkpoints naturally
4. **Verified reachability**: All checkpoints pre-verified to have Street View coverage within 500m

## Core Concept

### Ferry Checkpoint Teleport System

**Two checkpoint types:**
- **Landmark checkpoints** (⭐): Tourist destinations, cultural sites, natural wonders
- **Ferry checkpoints** (🚢): Coastal ports that trigger automatic teleportation to next island

**How it works:**
1. Users vote on available Street View directions (unchanged from current system)
2. When proximity detected to a ferry checkpoint, automatic teleport triggers
3. "🚢 Boarding ferry to [destination]..." message displays
4. Teleport to destination port panorama on next island
5. Voting resumes normally on new island

**What users see:**
- Checkpoint progress: "Checkpoint 7/35 - 🚢 FERRY CROSSING"
- Next checkpoint: "Banaue Rice Terraces (Checkpoint 2/35)"
- Distance to next: "Next checkpoint: 45km away"
- Reached notification: "🎉 Checkpoint reached: Chocolate Hills!"

**What users DON'T see:**
- ❌ Arrows pointing toward checkpoints
- ❌ "This direction gets you closer" hints
- ❌ Weighted voting options

### Pre-Verification (Not Runtime Gap Detection)

**Approach:**
- Verify Street View coverage during checkpoint seeding, not during gameplay
- Use Google Street View Static API Metadata endpoint
- Only seed checkpoints that have verified panorama within 500m
- If users can't reach a checkpoint, it's voting choices, not Street View gaps

**No runtime gap detection:**
- ❌ No auto-teleport for "stuck" users
- ❌ No proximity stagnation tracking
- ✅ All checkpoints guaranteed reachable via Street View
- ✅ Simpler, more reliable system

## Philippines Loop Route

Total: **35 checkpoints** (25 landmarks + 10 ferry crossings)

### NORTH LUZON (Start)
1. ⭐ **Vigan Heritage Village** (Ilocos Sur) - *Loop starting point*
2. ⭐ **Banaue Rice Terraces** (Ifugao) - *Northern mountains*

### CENTRAL LUZON
3. ⭐ **Luneta Park** (Manila)
4. ⭐ **Intramuros** (Manila)
5. ⭐ **Tagaytay** (Cavite) - *Taal viewing point*
6. ⭐ **Taal Volcano viewpoint** (Batangas)

### FERRY: Batangas → Mindoro
7. 🚢 **Batangas Port Ferry Terminal** → Teleport to Calapan

### MINDORO
8. ⭐ **Calapan City** (Mindoro Oriental)
9. ⭐ **Puerto Galera Beach** (Mindoro)

### FERRY: Mindoro → Panay (Visayas)
10. 🚢 **Roxas Port** → Teleport to Caticlan/Boracay

### PANAY ISLAND (Western Visayas)
11. ⭐ **Boracay White Beach** (Aklan)
12. ⭐ **Iloilo City** (Historic district)

### FERRY: Panay → Negros
13. 🚢 **Iloilo Port** → Teleport to Bacolod

### NEGROS ISLAND
14. ⭐ **Bacolod City** (City of Smiles)
15. ⭐ **Mambukal Mountain Resort** (Negros Occidental)

### FERRY: Negros → Cebu
16. 🚢 **Dumaguete Port** → Teleport to Cebu City

### CEBU ISLAND
17. ⭐ **Cebu City** (Magellan's Cross)
18. ⭐ **Kawasan Falls area** (Cebu South)

### FERRY: Cebu → Bohol
19. 🚢 **Cebu Port** → Teleport to Tagbilaran

### BOHOL ISLAND
20. ⭐ **Chocolate Hills** (Carmen, Bohol)
21. ⭐ **Panglao Beach** (Bohol)

### FERRY: Bohol → Mindanao
22. 🚢 **Tagbilaran Port** → Teleport to Cagayan de Oro

### MINDANAO (The South!)
23. ⭐ **Cagayan de Oro City** (Northern Mindanao)
24. ⭐ **Davao City** (Southeastern Mindanao)
25. ⭐ **Zamboanga City** (Western Mindanao)

### FERRY: Mindanao → Palawan
26. 🚢 **Zamboanga Port** → Teleport to Puerto Princesa

### PALAWAN (Southwest)
27. ⭐ **Puerto Princesa City**
28. ⭐ **Subterranean River National Park**
29. ⭐ **El Nido** (Northern Palawan)

### FERRY: Palawan → Manila
30. 🚢 **Puerto Princesa Port/Airport** → Teleport to Manila

### BICOL REGION (East Coast Return)
31. 🚢 **Manila/Batangas** → Teleport to Legazpi
32. ⭐ **Mayon Volcano** (Albay, Bicol)
33. ⭐ **Naga City** (Camarines Sur)

### NORTH LUZON RETURN
34. ⭐ **Drive up east coast/central highway**
35. ⭐ **Return to Vigan** → **LOOP COMPLETE! 🎉**

## Technical Design

### Database Schema Updates

#### CheckpointDocument (Updated)

```typescript
export interface CheckpointDocument {
  _id?: ObjectId;
  name: string;
  description?: string;
  order: number;                        // Sequential order in loop (1-35)
  location: GeoJSONPoint;
  panoId?: string;
  heading?: number;
  region?: string;
  isActive: boolean;

  // NEW FIELDS
  type: 'landmark' | 'ferry';           // Checkpoint type

  // Ferry-specific (only when type === 'ferry')
  ferryDestination?: {
    nextCheckpointOrder: number;        // Order of destination checkpoint
    destinationName: string;            // e.g., "Calapan Port, Mindoro"
    journeyDescription: string;         // e.g., "2-hour ferry across Verde Island Passage"
  };

  metadata?: {
    imageUrl?: string;
    difficulty?: 'easy' | 'medium' | 'hard';
    estimatedTime?: number;
    tags?: string[];

    // For pre-verification
    verifiedPanoId?: string;            // Verified accessible panorama ID
    verificationDate?: Date;            // When Street View coverage was verified

    [key: string]: unknown;
  };

  createdAt: Date;
  updatedAt: Date;
}
```

#### RouteProgressDocument (New)

```typescript
export interface RouteProgressDocument {
  _id?: ObjectId;
  sessionId: string;                    // "global-session" or per-user
  currentCheckpointOrder: number;       // Which checkpoint they're heading to (1-35)
  checkpointsReached: number[];         // Array of reached checkpoint orders

  lastReachedAt?: Date;                 // When last checkpoint was reached
  loopStartTime: Date;                  // When the loop began
  loopCompletedAt?: Date;               // When loop was completed (reached checkpoint 1 again)

  createdAt: Date;
  updatedAt: Date;
}
```

### Socket Events

#### Server → Client (New Events)

**`ferry_teleport`**
```typescript
{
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

**`checkpoint_progress`**
```typescript
{
  currentCheckpoint: number;            // Order of next checkpoint (1-35)
  totalCheckpoints: number;             // 35
  checkpointsReached: number[];         // Array of completed orders
  distanceToNext: number;               // Meters to next checkpoint
  nextCheckpointName: string;
  nextCheckpointType: 'landmark' | 'ferry';
  loopProgress: number;                 // Percentage (0-100)
}
```

**`checkpoint_reached`** (Updated)
```typescript
{
  checkpointId: string;
  order: number;
  name: string;
  type: 'landmark' | 'ferry';           // NEW FIELD
  timestamp: string;
  distance: number;

  // If ferry checkpoint
  ferryDestination?: {
    destinationName: string;
    nextCheckpointOrder: number;
  };
}
```

### Services

#### New: CheckpointProgressService

```typescript
class CheckpointProgressService {
  // Track current loop progress
  async getCurrentProgress(sessionId: string): Promise<RouteProgressDocument>;

  // Calculate distance to next checkpoint
  async getDistanceToNextCheckpoint(currentCoords: [number, number]): Promise<number>;

  // Mark checkpoint as reached
  async markCheckpointReached(sessionId: string, checkpointOrder: number): Promise<void>;

  // Check if loop is completed
  async isLoopCompleted(sessionId: string): Promise<boolean>;

  // Get next checkpoint in sequence
  async getNextCheckpoint(sessionId: string): Promise<CheckpointDocument>;

  // Broadcast progress to all clients
  async broadcastProgress(sessionId: string): Promise<void>;
}
```

#### Updated: CheckpointProximityService

```typescript
class CheckpointProximityService {
  // Enhanced to detect ferry checkpoints
  async checkProximityToCheckpoints(
    coordinates: [number, number],
    sessionId: string
  ): Promise<Array<{
    checkpoint: CheckpointDocument;
    distance: number;
    type: 'landmark' | 'ferry';
  }>>;

  // NEW: Specifically check if near ferry
  async isNearFerryCheckpoint(
    coordinates: [number, number],
    proximityMeters: number = 100
  ): Promise<CheckpointDocument | null>;
}
```

#### Updated: VoteService

```typescript
class VoteService {
  private async determineWinner() {
    // ... existing winner logic ...

    // After moving to new location:
    const toCoords = await this.fastify.googleMapService.extractCurrentCoordinates();

    // NEW: Check if at ferry checkpoint
    const ferryCheckpoint = await this.fastify.checkpointProximityService
      .isNearFerryCheckpoint(toCoords);

    if (ferryCheckpoint && ferryCheckpoint.type === 'ferry') {
      await this.handleFerryTeleport(ferryCheckpoint);
    }
  }

  // NEW: Handle ferry teleportation
  private async handleFerryTeleport(ferryCheckpoint: CheckpointDocument) {
    const destination = await this.fastify.checkpointService
      .getCheckpointByOrder(ferryCheckpoint.ferryDestination.nextCheckpointOrder);

    // Teleport to destination
    await this.fastify.googleMapService.teleportToPanorama(
      destination.metadata.verifiedPanoId,
      destination.heading || 0
    );

    // Emit ferry teleport event
    this.fastify.io.emit('ferry_teleport', {
      from: {
        checkpointName: ferryCheckpoint.name,
        order: ferryCheckpoint.order,
        coordinates: ferryCheckpoint.location.coordinates
      },
      to: {
        checkpointName: destination.name,
        order: destination.order,
        coordinates: destination.location.coordinates,
        panoId: destination.metadata.verifiedPanoId,
        heading: destination.heading || 0
      },
      journeyDescription: ferryCheckpoint.ferryDestination.journeyDescription,
      timestamp: new Date().toISOString()
    });
  }
}
```

#### Updated: GoogleMapService

```typescript
class GoogleMapService {
  // NEW: Teleport to specific panorama (for ferries)
  async teleportToPanorama(panoId: string, heading: number): Promise<void> {
    await this.page.evaluate(
      ({ panoId, heading }) => {
        const streetView = window.map.getStreetView();
        streetView.setPano(panoId);
        streetView.setPov({ heading, pitch: 0 });
      },
      { panoId, heading }
    );

    // Wait for panorama to load
    await this.page.waitForTimeout(2000);
  }
}
```

### API Endpoints

#### New: GET `/api/checkpoints/progress`

Returns current loop progress for the global session.

**Response:**
```typescript
{
  currentCheckpoint: number;            // Order of next checkpoint
  totalCheckpoints: number;             // 35
  checkpointsReached: number[];         // Array of completed orders
  distanceToNext: number;               // Meters
  nextCheckpoint: {
    name: string;
    type: 'landmark' | 'ferry';
    order: number;
    description?: string;
    region?: string;
  };
  loopProgress: number;                 // Percentage (0-100)
  loopStartTime: string;                // ISO timestamp
  loopCompletedAt?: string;             // ISO timestamp (if completed)
}
```

#### Updated: GET `/api/checkpoints`

Add `type` and `ferryDestination` fields to response.

**Response:**
```typescript
{
  type: 'FeatureCollection',
  features: [{
    type: 'Feature',
    geometry: { type: 'Point', coordinates: [lng, lat] },
    properties: {
      name: string;
      description?: string;
      order: number;
      panoId?: string;
      region?: string;
      type: 'landmark' | 'ferry';         // NEW
      ferryDestination?: {                // NEW
        nextCheckpointOrder: number;
        destinationName: string;
        journeyDescription: string;
      };
      metadata?: {...};
    }
  }]
}
```

### Checkpoint Verification

#### Verification Script: `verify-checkpoints.ts`

```typescript
/**
 * Verifies Street View coverage for all checkpoints
 * Usage: npm run verify-checkpoints
 */

async function verifyCheckpointCoverage(
  lat: number,
  lng: number,
  apiKey: string
): Promise<{
  hasStreetView: boolean;
  panoId?: string;
  actualLocation?: { lat: number; lng: number };
  distance?: number;
}> {
  const response = await fetch(
    `https://maps.googleapis.com/maps/api/streetview/metadata?` +
    `location=${lat},${lng}&key=${apiKey}`
  );

  const data = await response.json();

  if (data.status === 'OK') {
    const distance = calculateDistance(
      lat, lng,
      data.location.lat, data.location.lng
    );

    return {
      hasStreetView: true,
      panoId: data.pano_id,
      actualLocation: data.location,
      distance
    };
  }

  return { hasStreetView: false };
}

async function verifyAllCheckpoints() {
  const checkpoints = await db.collection('checkpoints').find().toArray();

  for (const checkpoint of checkpoints) {
    const [lng, lat] = checkpoint.location.coordinates;
    const result = await verifyCheckpointCoverage(lat, lng, GOOGLE_API_KEY);

    if (result.hasStreetView && result.distance < 500) {
      // Update checkpoint with verified panoId
      await db.collection('checkpoints').updateOne(
        { _id: checkpoint._id },
        {
          $set: {
            'metadata.verifiedPanoId': result.panoId,
            'metadata.verificationDate': new Date(),
            'metadata.verificationDistance': result.distance
          }
        }
      );
      console.log(`✅ ${checkpoint.name}: Verified (${result.distance}m away)`);
    } else {
      console.error(`❌ ${checkpoint.name}: No Street View coverage within 500m`);
    }
  }
}
```

**Acceptance criteria:**
- Street View panorama must exist within **500 meters** of checkpoint coordinates
- Save verified `panoId` to `metadata.verifiedPanoId`
- Flag any checkpoints without coverage for manual review

## Implementation Steps

### Phase 1: Database & Schema
1. ✅ Update `CheckpointDocument` TypeScript interface
2. ✅ Create `RouteProgressDocument` interface
3. ✅ Create comprehensive checkpoint seed data (35 checkpoints)
4. ✅ Create verification script using Street View Metadata API
5. ✅ Run verification and update checkpoint panoIds
6. ✅ Seed database with verified checkpoints

### Phase 2: Services
1. ✅ Create `CheckpointProgressService`
2. ✅ Update `CheckpointProximityService` for ferry detection
3. ✅ Add `teleportToPanorama()` to `GoogleMapService`
4. ✅ Update `VoteService` to handle ferry teleports

### Phase 3: Socket Events
1. ✅ Add `ferry_teleport` event
2. ✅ Add `checkpoint_progress` event
3. ✅ Update `checkpoint_reached` event with `type` field
4. ✅ Update client Socket context listeners

### Phase 4: API Endpoints
1. ✅ Create GET `/api/checkpoints/progress` endpoint
2. ✅ Update GET `/api/checkpoints` to include ferry fields

### Phase 5: Client UI
1. ✅ Display checkpoint progress (X/35)
2. ✅ Show next checkpoint with type indicator (⭐ landmark / 🚢 ferry)
3. ✅ Ferry teleport animation/notification
4. ✅ Update checkpoint list to distinguish ferry vs landmark
5. ✅ Show distance to next checkpoint

### Phase 6: Testing
1. ✅ Unit tests for CheckpointProgressService
2. ✅ Unit tests for ferry teleport logic
3. ✅ Integration tests for checkpoint verification
4. ✅ Integration tests for full loop progression
5. ✅ E2E test: Complete a mini-loop (5 checkpoints)

## Success Criteria

1. ✅ All 35 checkpoints have verified Street View coverage (within 500m)
2. ✅ Ferry teleports work seamlessly between islands
3. ✅ Clients see checkpoint progress in real-time
4. ✅ Loop can be completed: Vigan → ... → back to Vigan
5. ✅ Free voting maintained (no directional hints)
6. ✅ No runtime gap detection needed (pre-verification handles it)

## Edge Cases

### Dead-End Near Ferry
- **Scenario:** Street View hits dead-end within 500m of ferry checkpoint
- **Solution:** Ferry proximity detection triggers teleport anyway

### Checkpoint Unreachable Due to Voting
- **Scenario:** Community votes away from checkpoint for extended period
- **Solution:** Accept it - the road exists, they just need to vote better. No auto-teleport.

### Ferry Destination Has No Coverage
- **Scenario:** Verification finds ferry departure OK but destination has no Street View
- **Solution:** Reject the checkpoint pair during seeding, find alternate route

### Loop Completion
- **Scenario:** Users reach checkpoint 35 and return to checkpoint 1
- **Solution:** Mark loop as completed, emit celebration event, continue cycling or reset

## Open Questions

None - design approved and ready for implementation.

## References

- Google Street View Static API: https://developers.google.com/maps/documentation/streetview/metadata
- Current checkpoint system: `server/src/services/checkpoint.service.ts`
- Current proximity detection: `server/src/services/checkpoint-proximity.service.ts`
