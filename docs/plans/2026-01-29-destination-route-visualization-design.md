# Destination & Route Visualization Design

**Date**: 2026-01-29
**Status**: Approved
**Implementation**: In Progress

## Overview

Enhance the MapLibre map to display the current position, all checkpoints (with completion states), vote history trails, and the planned route through remaining checkpoints.

## Goals

1. Show both current position and next checkpoint destination
2. Display all checkpoints with dim/gray styling for completed ones
3. Use distinct icons and colors to differentiate position vs checkpoints
4. Visualize both vote history (past) and planned route (future)
5. Implement server-side proximity detection for automatic checkpoint completion
6. Animate position updates smoothly between vote cycles

## Architecture

### Client Components

**New Hooks**:
- `useCheckpoints.ts` - Manages checkpoint data and completion state
- `useCurrentPosition.ts` - Tracks current position with animation support

**Enhanced Components**:
- `VoteHistoryMap.tsx` - Add 5 new MapLibre layers for visualization

**New MapLibre Layers** (bottom to top):
1. Base map (existing OSM tiles)
2. Vote history lines (existing gradient)
3. **Planned route line** - Dashed blue line through remaining checkpoints
4. **Checkpoint circles (base)** - Numbered markers for all checkpoints
5. **Checkpoint circles (completed)** - Gray overlay for reached checkpoints
6. **Next checkpoint pulse** - Animated ring around next destination
7. **Current position** - Blue dot with pulsing ring

### Server Components

**New Service**:
- `checkpoint-proximity.service.ts` - Proximity detection and checkpoint completion

**Enhanced Services**:
- `vote-history.service.ts` - Trigger proximity checks after votes
- `checkpoint.service.ts` - Add session-aware completion tracking

**New REST Endpoint**:
- `GET /api/checkpoints` - Returns checkpoints with completion status

**New WebSocket Events**:
- `checkpoints_list` - Initial checkpoint data
- `current_position_update` - New position after vote
- `checkpoint_reached` - Checkpoint completion notification

## Data Flow

### Initial Load
```
Client connects → GET /api/checkpoints → Receive all checkpoints + completion state →
Subscribe to WebSocket events → Render initial map with all layers
```

### Vote Cycle
```
Vote completes → Server saves vote history → Extract new position →
Check proximity to checkpoints (50m threshold) →
If near checkpoint: Mark complete in DB + emit checkpoint_reached →
Emit current_position_update →
Client receives events → Animate position marker →
Update checkpoint styling → Recalculate planned route
```

## Visual Design

### Marker Styles

**Current Position**:
- Blue circle (radius: 8px)
- Outer pulsing ring (radius: 16px)
- Opacity fade animation (1.0 → 0.2, 1.5s infinite)

**Checkpoints (Active)**:
- White circle with green border
- Black number text showing order
- Static display

**Checkpoints (Completed)**:
- Same as active but gray
- 40% opacity
- No animation

**Next Checkpoint**:
- Same as active checkpoint
- Additional animated green pulsing ring
- Scale animation (2s infinite)

**Planned Route**:
- Dashed line (dash: [4, 2])
- Width: 3px
- Color: #3B82F6 (blue)
- Connects remaining checkpoints in order

**Vote History** (existing):
- Gradient line (orange-red → yellow)
- Width: 4px
- Shows actual path taken

### Animations

**Position Transition**:
- Duration: 1.5 seconds
- Method: `map.flyTo()` with smooth easing
- Updates on `current_position_update` event

**Checkpoint Pulse**:
- Duration: 2 seconds infinite
- Effect: Scale animation on ring
- Applied to next checkpoint only

**Position Pulse**:
- Duration: 1.5 seconds infinite
- Effect: Opacity fade on outer ring
- Always active on current position

## WebSocket Event Specifications

### `checkpoints_list`
**Direction**: Server → Client
**Trigger**: On client connection
**Payload**:
```typescript
{
  checkpoints: GeoJSONFeatureCollection<CheckpointProperties>,
  completedIds: number[], // checkpoint order numbers
  nextCheckpoint: CheckpointDocument | null
}
```

### `current_position_update`
**Direction**: Server → Client
**Trigger**: After each vote cycle completes
**Payload**:
```typescript
{
  panoId: string,
  coordinates: [number, number], // [lng, lat]
  heading: number,
  timestamp: string
}
```

### `checkpoint_reached`
**Direction**: Server → Client
**Trigger**: When proximity detection marks checkpoint complete
**Payload**:
```typescript
{
  checkpointId: string,
  order: number,
  name: string,
  timestamp: string,
  distanceWhenReached: number // meters
}
```

## Server Implementation Details

### Checkpoint Proximity Service

**Method**: `checkProximityToCheckpoints(coords, sessionId)`

**Logic**:
1. Query uncompleted checkpoints for session
2. Calculate Haversine distance from position to each checkpoint
3. If distance ≤ 50 meters, mark as reached
4. Update `RouteProgressDocument.checkpointsReached`
5. Update `currentCheckpoint` in session
6. Return list of newly reached checkpoints

**Performance**:
- Only check uncompleted checkpoints (O(n) where n = remaining)
- Use MongoDB geospatial index for efficient queries
- Cache checkpoint list per session

### REST Endpoint

**Route**: `GET /api/checkpoints`
**Query Params**: `sessionId` (optional, defaults to current session)
**Response**:
```json
{
  "checkpoints": [...],
  "completedIds": [1, 3, 5],
  "nextCheckpoint": {...}
}
```

**Error Handling**:
- MongoDB unavailable → 503 with clear error message
- Session not found → Create new session or return empty state
- No checkpoints seeded → Return empty array with 200

## Client Implementation Details

### useCheckpoints Hook

**State**:
- `checkpoints`: GeoJSONFeatureCollection
- `completedIds`: Set<number> (for O(1) lookup)
- `nextCheckpoint`: CheckpointDocument | null
- `isLoading`: boolean

**Effects**:
- Fetch initial data via REST on mount
- Subscribe to `checkpoints_list` event
- Subscribe to `checkpoint_reached` event
- Update completedIds Set when checkpoints reached

**Returns**:
```typescript
{
  checkpoints: GeoJSONFeatureCollection,
  completedIds: Set<number>,
  nextCheckpoint: CheckpointDocument | null,
  isLoading: boolean
}
```

### useCurrentPosition Hook

**State**:
- `currentPosition`: { coords, panoId, heading } | null
- `previousPosition`: { coords, panoId, heading } | null
- `isLoading`: boolean

**Effects**:
- Subscribe to `current_position_update` event
- Store previous position before updating current
- Clear previous position after animation completes (1.5s delay)

**Returns**:
```typescript
{
  currentPosition: Position | null,
  previousPosition: Position | null,
  isLoading: boolean
}
```

### VoteHistoryMap Enhancements

**New Sources**:
- `planned-route` - GeoJSON LineString
- `checkpoints` - GeoJSON Point collection
- `current-position` - GeoJSON Point

**Layer Configuration**:

```javascript
// Planned route layer
{
  id: 'planned-route-line',
  type: 'line',
  source: 'planned-route',
  paint: {
    'line-color': '#3B82F6',
    'line-width': 3,
    'line-dasharray': [4, 2]
  }
}

// Checkpoint base circles
{
  id: 'checkpoints-base',
  type: 'circle',
  source: 'checkpoints',
  paint: {
    'circle-radius': 12,
    'circle-color': '#ffffff',
    'circle-stroke-color': '#10B981',
    'circle-stroke-width': 2
  }
}

// Checkpoint numbers
{
  id: 'checkpoints-labels',
  type: 'symbol',
  source: 'checkpoints',
  layout: {
    'text-field': ['get', 'order'],
    'text-size': 12,
    'text-font': ['Open Sans Bold']
  }
}

// Completed overlay (filter by completedIds)
{
  id: 'checkpoints-completed',
  type: 'circle',
  source: 'checkpoints',
  filter: ['in', ['get', 'order'], ['literal', completedIds]],
  paint: {
    'circle-color': '#gray',
    'circle-opacity': 0.4
  }
}

// Current position
{
  id: 'current-position',
  type: 'circle',
  source: 'current-position',
  paint: {
    'circle-radius': 8,
    'circle-color': '#3B82F6'
  }
}
```

**Update Logic**:
- When checkpoints change → Update `checkpoints` source
- When position updates → Animate with `map.flyTo()` → Update `current-position` source
- When checkpoint reached → Recalculate `planned-route` LineString → Update source

## Error Handling

### Client-Side

**No Checkpoints Available**:
- Display message: "No checkpoints configured"
- Hide checkpoint-related layers
- Keep vote history functional

**Lost WebSocket Connection**:
- Show warning overlay
- Attempt reconnection with exponential backoff
- Freeze animations during disconnect
- Resync state on reconnection

**Invalid Position Data**:
- Validate coordinates (lat: -90 to 90, lng: -180 to 180)
- Log error to console
- Don't update position marker
- Continue normal operation

**Race Conditions**:
- Use React state updater functions: `setState(prev => ...)`
- Prevent stale state overwrites
- Queue position updates if animation in progress

### Server-Side

**Missing MongoDB**:
- Return 503 from `/api/checkpoints`
- Skip proximity detection
- Log warning but don't crash
- WebSocket events not emitted

**Invalid Coordinates**:
- Validate lat/lng before calculations
- Return error to client
- Don't update position in database

**Duplicate Checkpoint Completion**:
- Use MongoDB `$addToSet` to prevent duplicates
- Idempotent operations
- Don't emit duplicate `checkpoint_reached` events

**Session Not Found**:
- Create new session automatically
- Initialize empty checkpointsReached array
- Continue normal operation

### Graceful Degradation

**If checkpoint system fails**:
- Map still shows vote history (existing functionality preserved)
- No checkpoint markers displayed
- No planned route shown
- Current position still updates (if available)

**If position updates fail**:
- Checkpoints still display (static view)
- Planned route remains visible
- Manual refresh recovers state

**Proximity detection timeout**:
- Maximum 5 seconds for calculations
- If timeout: Log error, skip checkpoint detection
- Continue with position update

## Testing Scenarios

1. **Empty State**: No checkpoints seeded → Show empty state UI
2. **All Complete**: All checkpoints reached → Show completion message
3. **Network Loss**: Disconnect during vote → Resync on reconnection
4. **Multiple Clients**: Each gets independent session tracking
5. **Rapid Votes**: Position updates queue properly, no race conditions
6. **Proximity Edge Case**: Position exactly at threshold → Checkpoint marks complete
7. **Invalid Data**: Server sends malformed coords → Client validates and rejects

## Implementation Checklist

- [ ] Write this design document
- [ ] Create checkpoint-proximity.service.ts
- [ ] Add GET /api/checkpoints endpoint
- [ ] Add WebSocket event emissions
- [ ] Integrate proximity checking into vote flow
- [ ] Create useCheckpoints hook
- [ ] Create useCurrentPosition hook
- [ ] Add MapLibre layers to VoteHistoryMap
- [ ] Add animations and styling
- [ ] Test complete implementation

## Future Enhancements

- Add distance indicator to next checkpoint
- Show estimated time to next checkpoint
- Add sound effects on checkpoint completion
- Implement checkpoint leaderboard
- Add replay mode to visualize past sessions
- Support custom checkpoint icons/images
