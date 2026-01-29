# MongoDB Schema Documentation

This document describes the MongoDB collections used in the PH Loop project, designed for compatibility with MapLibre GL JS.

## Overview

The database uses GeoJSON format (RFC 7946) for all geographic data, ensuring seamless integration with MapLibre GL JS for client-side mapping.

## Collections

### 1. checkpoints

Stores checkpoint locations (goals/subgoals) that users need to visit to complete the PH Loop.

**Schema:**
```typescript
{
  _id: ObjectId,
  name: string,                    // Display name
  description?: string,             // Optional description
  order: number,                    // Sequence order (1, 2, 3, ...)
  location: GeoJSONPoint,           // { type: "Point", coordinates: [lng, lat] }
  panoId?: string,                  // Google Street View panorama ID
  heading?: number,                 // Default heading (0-360)
  region?: string,                  // Region/province in Philippines
  isActive: boolean,                // Whether checkpoint is active
  metadata?: {
    imageUrl?: string,
    difficulty?: "easy" | "medium" | "hard",
    estimatedTime?: number,         // Minutes
    tags?: string[]
  },
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `order` (unique)
- `location` (2dsphere - geospatial)
- `isActive`
- `region`

**Usage in MapLibre:**
```javascript
// Fetch checkpoints GeoJSON
const response = await fetch('/checkpoints');
const checkpointsGeoJSON = await response.json();

// Add to map as source
map.addSource('checkpoints', {
  type: 'geojson',
  data: checkpointsGeoJSON
});

// Add layer for visualization
map.addLayer({
  id: 'checkpoint-markers',
  type: 'circle',
  source: 'checkpoints',
  paint: {
    'circle-radius': 8,
    'circle-color': '#FF0000'
  }
});
```

---

### 2. vote_history

Tracks all voting cycles and the movements resulting from votes.

**Schema:**
```typescript
{
  _id: ObjectId,
  cycleStartTime: Date,
  cycleEndTime: Date,
  fromLocation: {
    panoId: string,
    heading: number,
    coordinates: GeoJSONPoint      // { type: "Point", coordinates: [lng, lat] }
  },
  toLocation: {
    panoId: string,
    heading: number,
    coordinates: GeoJSONPoint
  },
  votingOptions: [{
    panoId: string,
    label: string,
    heading: number | null,
    votes: number
  }],
  winningOption: {
    panoId: string,
    label: string,
    heading: number | null,
    votes: number
  },
  totalVoters: number,
  metadata?: {
    weatherCondition?: string,
    timeOfDay?: "morning" | "afternoon" | "evening" | "night"
  },
  createdAt: Date
}
```

**Indexes:**
- `cycleStartTime` (descending)
- `fromLocation.panoId`
- `toLocation.panoId`
- `createdAt` (descending)
- `fromLocation.coordinates` (2dsphere)
- `toLocation.coordinates` (2dsphere)

**Usage in MapLibre:**
```javascript
// Fetch vote history as GeoJSON LineStrings
const response = await fetch('/history?limit=100');
const historyGeoJSON = await response.json();

// Each feature is a LineString from fromLocation to toLocation
map.addSource('vote-history', {
  type: 'geojson',
  data: historyGeoJSON
});

// Add layer to show voting paths
map.addLayer({
  id: 'vote-paths',
  type: 'line',
  source: 'vote-history',
  paint: {
    'line-color': '#0000FF',
    'line-width': 2,
    'line-opacity': 0.6
  }
});
```

---

### 3. route_progress

Tracks the accumulated route as users progress through the PH Loop.

**Schema:**
```typescript
{
  _id: ObjectId,
  sessionId: string,                // Unique session identifier
  startTime: Date,
  lastUpdateTime: Date,
  route: GeoJSONLineString,         // { type: "LineString", coordinates: [[lng, lat], ...] }
  waypoints: [{
    panoId: string,
    heading: number,
    timestamp: Date,
    coordinates: [number, number]   // [lng, lat]
  }],
  currentCheckpoint?: ObjectId,     // Reference to checkpoints collection
  checkpointsReached: ObjectId[],   // Array of reached checkpoint IDs
  totalDistance?: number,           // Meters
  isActive: boolean,
  metadata?: {
    startLocation?: string,
    currentLocation?: string
  },
  createdAt: Date,
  updatedAt: Date
}
```

**Indexes:**
- `sessionId` (unique)
- `isActive`
- `lastUpdateTime` (descending)
- `currentCheckpoint`
- `route` (2dsphere)

**Usage in MapLibre:**
```javascript
// Fetch active routes
const response = await fetch('/routes?activeOnly=true');
const routesGeoJSON = await response.json();

// Add to map
map.addSource('active-routes', {
  type: 'geojson',
  data: routesGeoJSON
});

// Add layer to show routes
map.addLayer({
  id: 'route-lines',
  type: 'line',
  source: 'active-routes',
  paint: {
    'line-color': '#00FF00',
    'line-width': 3
  }
});
```

---

### 4. vote_statistics

Aggregated statistics for analytics (optional, for future use).

**Schema:**
```typescript
{
  _id: ObjectId,
  period: "hourly" | "daily" | "weekly" | "monthly",
  periodStart: Date,
  periodEnd: Date,
  totalVotes: number,
  totalCycles: number,
  uniqueLocationsVisited: number,
  popularDirections: [{
    label: string,
    count: number
  }],
  averageVotersPerCycle: number,
  metadata?: Record<string, unknown>,
  createdAt: Date
}
```

**Indexes:**
- `period`, `periodStart` (compound, descending)
- `periodStart` (descending)

---

## GeoJSON Format

All geographic data follows the [GeoJSON RFC 7946](https://datatracker.ietf.org/doc/html/rfc7946) specification:

### Point (for checkpoints and individual locations)
```json
{
  "type": "Point",
  "coordinates": [longitude, latitude]
}
```

### LineString (for routes and paths)
```json
{
  "type": "LineString",
  "coordinates": [
    [longitude1, latitude1],
    [longitude2, latitude2],
    [longitude3, latitude3]
  ]
}
```

### FeatureCollection (API response format)
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": {
        "type": "Point",
        "coordinates": [120.9842, 14.5995]
      },
      "properties": {
        "name": "Manila",
        "order": 1
      }
    }
  ]
}
```

**Important Notes:**
- Coordinates are ALWAYS `[longitude, latitude]` (longitude first!)
- Uses WGS 84 datum (same as Google Maps)
- Coordinates are in decimal degrees

---

## Integration with Google Maps

The system uses Google Street View panorama data, which is converted to GeoJSON format for MongoDB storage:

```typescript
// Google Maps coordinates
const googleCoords = { lat: "14.5995", lng: "120.9842" };

// Convert to GeoJSON Point
const geoJSONPoint = {
  type: "Point",
  coordinates: [parseFloat(googleCoords.lng), parseFloat(googleCoords.lat)]
};
```

---

## MongoDB Geospatial Queries

The 2dsphere indexes enable powerful geospatial queries:

### Find nearest checkpoint
```javascript
db.checkpoints.findOne({
  isActive: true,
  location: {
    $near: {
      $geometry: {
        type: "Point",
        coordinates: [120.9842, 14.5995]
      },
      $maxDistance: 1000  // meters
    }
  }
});
```

### Find checkpoints within a region
```javascript
db.checkpoints.find({
  location: {
    $geoWithin: {
      $geometry: {
        type: "Polygon",
        coordinates: [[
          [120.9, 14.5],
          [121.0, 14.5],
          [121.0, 14.6],
          [120.9, 14.6],
          [120.9, 14.5]
        ]]
      }
    }
  }
});
```

---

## Best Practices

1. **Always use GeoJSON format** for coordinates to ensure MapLibre compatibility
2. **Longitude comes first** in coordinate arrays: `[lng, lat]`
3. **Use 2dsphere indexes** for geospatial queries
4. **Store headings as numbers** (0-360 degrees)
5. **Include timestamps** for time-series analysis
6. **Use ObjectId references** for relationships between collections
