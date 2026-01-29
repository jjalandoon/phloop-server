# MongoDB Integration for PH Loop

## Overview

This MongoDB implementation provides a complete database solution for the PH Loop project with:

- **GeoJSON-compatible schema** for seamless MapLibre GL JS integration
- **Checkpoint tracking** for Philippines tour goals/subgoals
- **Vote history** recording all user voting cycles and movements
- **Route progress** tracking cumulative paths taken
- **RESTful API endpoints** for client consumption
- **Geospatial queries** using MongoDB 2dsphere indexes

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure MongoDB

```bash
# Copy environment template
cp .env.example .env

# Edit .env and set your MongoDB URI
# For local: MONGODB_URI=mongodb://localhost:27017/phloop
# For Atlas: MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/phloop
```

### 3. Start Server

```bash
npm run dev
```

The server will automatically:
- Connect to MongoDB
- Create database indexes
- Register API endpoints

### 4. Seed Sample Data (Optional)

```bash
npm run build
npm run seed:checkpoints
```

## Architecture

```
┌─────────────────────────────────────────────────┐
│                  Client (MapLibre)               │
│  - Displays checkpoints as markers              │
│  - Shows vote history as path lines             │
│  - Visualizes routes in real-time               │
└─────────────────┬───────────────────────────────┘
                  │ HTTP/WebSocket
┌─────────────────▼───────────────────────────────┐
│           Fastify Server (Node.js)               │
│  ┌──────────────────────────────────────────┐   │
│  │        API Routes                        │   │
│  │  - GET /checkpoints                      │   │
│  │  - GET /history                          │   │
│  │  - GET /routes                           │   │
│  └────────────────┬─────────────────────────┘   │
│  ┌────────────────▼─────────────────────────┐   │
│  │        Services Layer                    │   │
│  │  - CheckpointService                     │   │
│  │  - VoteHistoryService                    │   │
│  │  - RouteProgressService                  │   │
│  └────────────────┬─────────────────────────┘   │
│  ┌────────────────▼─────────────────────────┐   │
│  │      DatabaseService                     │   │
│  │  - Connection management                 │   │
│  │  - Index initialization                  │   │
│  │  - Collection accessors                  │   │
│  └────────────────┬─────────────────────────┘   │
└───────────────────┼─────────────────────────────┘
                    │ @fastify/mongodb
┌───────────────────▼─────────────────────────────┐
│              MongoDB Database                    │
│  ┌──────────────────────────────────────────┐   │
│  │ Collections:                             │   │
│  │  - checkpoints (GeoJSON Points)          │   │
│  │  - vote_history (GeoJSON LineStrings)    │   │
│  │  - route_progress (GeoJSON LineStrings)  │   │
│  │  - vote_statistics (Aggregations)        │   │
│  └──────────────────────────────────────────┘   │
└─────────────────────────────────────────────────┘
```

## Collections

### checkpoints
Stores locations users visit to complete the PH Loop.

**Key Features:**
- GeoJSON Point geometry for MapLibre compatibility
- Sequential ordering (1, 2, 3...)
- Regional categorization
- Difficulty ratings
- Google Street View integration (pano IDs)

**Example Document:**
```json
{
  "_id": ObjectId("..."),
  "name": "Banaue Rice Terraces",
  "description": "Ancient rice terraces carved into mountains",
  "order": 3,
  "location": {
    "type": "Point",
    "coordinates": [121.0583, 16.9285]
  },
  "panoId": "CAoSLEFGMVFpcE1...",
  "heading": 180,
  "region": "Ifugao",
  "isActive": true,
  "metadata": {
    "difficulty": "hard",
    "estimatedTime": 180,
    "tags": ["unesco", "nature", "culture"]
  },
  "createdAt": "2024-01-15T10:00:00.000Z",
  "updatedAt": "2024-01-15T10:00:00.000Z"
}
```

### vote_history
Tracks all voting cycles and resulting movements.

**Key Features:**
- Records vote options and results
- Stores from/to locations as GeoJSON Points
- Tracks voter participation
- Timestamps for analytics

**Example Document:**
```json
{
  "_id": ObjectId("..."),
  "cycleStartTime": "2024-01-15T10:00:00.000Z",
  "cycleEndTime": "2024-01-15T10:00:07.000Z",
  "fromLocation": {
    "panoId": "CAoSLEFGMVFpcE1...",
    "heading": 180,
    "coordinates": {
      "type": "Point",
      "coordinates": [120.9842, 14.5995]
    }
  },
  "toLocation": {
    "panoId": "CAoSLEFGMVFpcE2...",
    "heading": 90,
    "coordinates": {
      "type": "Point",
      "coordinates": [120.9852, 14.6005]
    }
  },
  "votingOptions": [
    { "panoId": "...", "label": "Forward", "heading": 0, "votes": 15 },
    { "panoId": "...", "label": "Right", "heading": 90, "votes": 8 },
    { "panoId": "...", "label": "Left", "heading": 270, "votes": 5 }
  ],
  "winningOption": {
    "panoId": "CAoSLEFGMVFpcE2...",
    "label": "Forward",
    "heading": 0,
    "votes": 15
  },
  "totalVoters": 28,
  "createdAt": "2024-01-15T10:00:07.000Z"
}
```

### route_progress
Tracks cumulative routes as users progress.

**Key Features:**
- GeoJSON LineString for complete path
- Waypoint tracking with timestamps
- Checkpoint progress monitoring
- Distance calculations

**Example Document:**
```json
{
  "_id": ObjectId("..."),
  "sessionId": "session-123",
  "startTime": "2024-01-15T10:00:00.000Z",
  "lastUpdateTime": "2024-01-15T10:30:00.000Z",
  "route": {
    "type": "LineString",
    "coordinates": [
      [120.9842, 14.5995],
      [120.9852, 14.6005],
      [120.9862, 14.6015]
    ]
  },
  "waypoints": [
    {
      "panoId": "CAoSLEFGMVFpcE1...",
      "heading": 180,
      "timestamp": "2024-01-15T10:00:00.000Z",
      "coordinates": [120.9842, 14.5995]
    }
  ],
  "currentCheckpoint": ObjectId("..."),
  "checkpointsReached": [ObjectId("..."), ObjectId("...")],
  "totalDistance": 1542.5,
  "isActive": true,
  "createdAt": "2024-01-15T10:00:00.000Z",
  "updatedAt": "2024-01-15T10:30:00.000Z"
}
```

## API Endpoints

### Checkpoints
- `GET /checkpoints` - Get all checkpoints as GeoJSON FeatureCollection
- `GET /checkpoints/:order` - Get specific checkpoint
- `POST /checkpoints` - Create new checkpoint
- `GET /checkpoints/nearest/:lng/:lat` - Find nearest checkpoint

### Vote History
- `GET /history` - Get vote history as GeoJSON (LineStrings)
- `GET /history/path` - Get complete path as single LineString
- `GET /history/statistics` - Get aggregated statistics
- `GET /history/recent` - Get recent history (non-GeoJSON)

### Routes
- `GET /routes` - Get all routes as GeoJSON
- `GET /routes/:sessionId` - Get specific route
- `GET /routes/:sessionId/details` - Get detailed route info
- `POST /routes` - Create new route session
- `PUT /routes/:sessionId/waypoint` - Add waypoint
- `PUT /routes/:sessionId/end` - End route session

See [API_ENDPOINTS.md](./API_ENDPOINTS.md) for detailed documentation.

## MapLibre Integration

All endpoints return GeoJSON format compatible with MapLibre GL JS:

```javascript
// Fetch and display checkpoints
const response = await fetch('http://localhost:3000/checkpoints');
const geojson = await response.json();

map.addSource('checkpoints', {
  type: 'geojson',
  data: geojson
});

map.addLayer({
  id: 'checkpoint-markers',
  type: 'circle',
  source: 'checkpoints',
  paint: {
    'circle-radius': 10,
    'circle-color': '#FF0000'
  }
});
```

See [MAPLIBRE_INTEGRATION.md](./MAPLIBRE_INTEGRATION.md) for complete integration guide.

## GeoJSON Format

All geographic data follows RFC 7946:

### Point (Checkpoints, Locations)
```json
{
  "type": "Point",
  "coordinates": [longitude, latitude]
}
```

### LineString (Routes, Paths)
```json
{
  "type": "LineString",
  "coordinates": [
    [lon1, lat1],
    [lon2, lat2],
    [lon3, lat3]
  ]
}
```

### FeatureCollection (API Responses)
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": { "type": "Point", "coordinates": [120.9842, 14.5995] },
      "properties": { "name": "Manila" }
    }
  ]
}
```

**Important:** Coordinates are ALWAYS `[longitude, latitude]` (longitude first!)

## Geospatial Queries

MongoDB 2dsphere indexes enable powerful location queries:

### Find Nearest Checkpoint
```javascript
const nearest = await db.checkpoints.findOne({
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

### Find Within Region
```javascript
const within = await db.checkpoints.find({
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

## Libraries Used

### @fastify/mongodb
Official Fastify MongoDB plugin providing:
- Connection pool management
- Type-safe MongoDB client
- Automatic reconnection
- Fastify lifecycle integration

**Why chosen:**
- Official support from Fastify team
- Uses MongoDB Node.js driver v6.x
- Simple configuration
- Better performance than ORMs for GeoJSON operations

**Alternatives considered:**
- Mongoose: Too heavy, unnecessary abstraction for GeoJSON
- Prisma: Limited geospatial support
- Raw MongoDB driver: Less Fastify integration

## TypeScript Types

Fully typed MongoDB documents:

```typescript
import type { CheckpointDocument } from './types/mongodb.js';
import type { GeoJSONPoint, GeoJSONLineString } from './types/geojson.js';

// All services and collections are type-safe
const checkpoint: CheckpointDocument = await checkpointService.getCheckpointByOrder(1);
```

## Performance Optimizations

### Indexes
- `checkpoints.location` - 2dsphere index for geospatial queries
- `checkpoints.order` - Unique index for sequential access
- `vote_history.cycleStartTime` - Descending index for recent queries
- `vote_history.*.coordinates` - 2dsphere indexes for location queries
- `route_progress.sessionId` - Unique index for session lookup

### Connection Pooling
- Managed by @fastify/mongodb
- Reuses connections across requests
- Automatic reconnection on failure

### Query Optimization
- Geospatial queries use indexes
- Projection to return only needed fields
- Pagination support for large datasets

## File Structure

```
server/
├── src/
│   ├── types/
│   │   ├── geojson.ts              # GeoJSON type definitions
│   │   ├── mongodb.ts              # MongoDB document types
│   │   └── fastify.d.ts            # Fastify augmentation
│   ├── services/
│   │   ├── database.service.ts     # Database connection manager
│   │   ├── checkpoint.service.ts   # Checkpoint operations
│   │   ├── vote-history.service.ts # Vote history tracking
│   │   └── route-progress.service.ts # Route tracking
│   ├── routes/
│   │   ├── checkpoints.ts          # Checkpoint API
│   │   ├── history.ts              # History API
│   │   └── routes.ts               # Routes API
│   ├── plugins/
│   │   └── mongodb.ts              # MongoDB plugin registration
│   └── config/
│       └── index.ts                # Configuration (updated)
├── scripts/
│   └── seed-checkpoints.ts         # Database seeding script
└── docs/
    ├── MONGODB_SCHEMA.md           # Schema documentation
    ├── API_ENDPOINTS.md            # API reference
    ├── MAPLIBRE_INTEGRATION.md     # Frontend integration guide
    ├── SETUP.md                    # Setup instructions
    └── MONGODB_README.md           # This file
```

## Testing

```bash
# Start server
npm run dev

# Test health endpoint
curl http://localhost:3000/health

# Test checkpoints endpoint
curl http://localhost:3000/checkpoints

# Test with jq for pretty JSON
curl http://localhost:3000/checkpoints | jq

# Create a checkpoint
curl -X POST http://localhost:3000/checkpoints \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Checkpoint",
    "order": 99,
    "longitude": 120.9842,
    "latitude": 14.5995,
    "isActive": true
  }'
```

## Environment Variables

```env
# Required
MONGODB_URI=mongodb://localhost:27017/phloop
MONGODB_DATABASE=phloop

# Optional (with defaults)
MONGODB_DATABASE=phloop  # defaults to 'phloop'
```

## Backup and Restore

```bash
# Backup
mongodump --uri="mongodb://localhost:27017/phloop" --out=./backup

# Restore
mongorestore --uri="mongodb://localhost:27017/phloop" ./backup/phloop

# Export as JSON (for checkpoints)
mongoexport --uri="mongodb://localhost:27017/phloop" \
  --collection=checkpoints \
  --out=checkpoints.json \
  --pretty
```

## Migration from Redis to MongoDB

The system now uses:
- **Redis:** Temporary vote tracking (current cycle only)
- **MongoDB:** Persistent storage (checkpoints, history, routes)

This hybrid approach provides:
- Fast real-time voting (Redis)
- Long-term analytics (MongoDB)
- GeoJSON compatibility (MongoDB)

## Future Enhancements

- [ ] Real-time route updates via Socket.IO
- [ ] Checkpoint progress achievements
- [ ] Vote statistics dashboards
- [ ] User session tracking
- [ ] Path replay animation
- [ ] Heatmap generation for popular routes
- [ ] Export routes as GPX/KML

## Documentation

- [Setup Guide](./SETUP.md) - Installation and configuration
- [Schema Documentation](./MONGODB_SCHEMA.md) - Database schema details
- [API Reference](./API_ENDPOINTS.md) - Complete API documentation
- [MapLibre Integration](./MAPLIBRE_INTEGRATION.md) - Frontend integration

## Support

For issues or questions:
1. Check the documentation files above
2. Review MongoDB logs: Check server console output
3. Verify MongoDB connection: Use MongoDB Compass
4. Test API endpoints: Use curl or Postman

## License

MIT
