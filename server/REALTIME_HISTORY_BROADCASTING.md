# Real-time Vote History Broadcasting

## Overview

This feature enables real-time updates of vote history to all connected clients via Socket.IO, allowing MapLibre-based clients to dynamically update their UI as votes complete.

## Features Implemented

### 1. Real-time Broadcasting
When a vote cycle completes and a winner is determined, the server automatically broadcasts the new vote history segment to all connected clients.

**Event**: `vote_history_update`

**Data Format** (GeoJSON Feature with LineString):
```typescript
{
  type: 'Feature',
  geometry: {
    type: 'LineString',
    coordinates: [
      [fromLongitude, fromLatitude],
      [toLongitude, toLatitude]
    ]
  },
  properties: {
    cycleStartTime: string,      // ISO 8601 timestamp
    cycleEndTime: string,         // ISO 8601 timestamp
    fromPanoId: string,           // Starting panorama ID
    toPanoId: string,             // Destination panorama ID
    winningLabel: string,         // Direction label (e.g., "Forward", "Left")
    winningHeading: number | null,// Heading in degrees
    totalVotes: number,           // Votes for winning option
    totalVoters: number           // Total voters in cycle
  }
}
```

### 2. Initial History Loading
When a client first connects, the server sends the complete vote history (up to 100 most recent entries) for initial MapLibre rendering.

**Event**: `initial_history`

**Data Format** (GeoJSON FeatureCollection):
```typescript
{
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [[lng1, lat1], [lng2, lat2]]
      },
      properties: {
        cycleStartTime: string,
        cycleEndTime: string,
        fromPanoId: string,
        toPanoId: string,
        winningLabel: string,
        winningHeading: number | null,
        totalVotes: number,
        totalVoters: number
      }
    },
    // ... more features
  ]
}
```

## Implementation Details

### Files Modified

#### 1. `src/types/socket.ts`
Added two new Socket.IO events:
- `vote_history_update` - Broadcasts individual vote result as GeoJSON Feature
- `initial_history` - Sends complete history as GeoJSON FeatureCollection

Used existing GeoJSON types for type safety:
```typescript
import type { GeoJSONFeature, GeoJSONFeatureCollection } from './geojson.js';

export interface ServerToClientEvents {
  // ... existing events
  vote_history_update: (data: GeoJSONFeature<{
    cycleStartTime: string;
    cycleEndTime: string;
    fromPanoId: string;
    toPanoId: string;
    winningLabel: string;
    winningHeading: number | null;
    totalVotes: number;
    totalVoters: number;
  }>) => void;
  initial_history: (data: GeoJSONFeatureCollection<{
    cycleStartTime: string;
    cycleEndTime: string;
    fromPanoId: string;
    toPanoId: string;
    winningLabel: string;
    winningHeading: number | null;
    totalVotes: number;
    totalVoters: number;
  }>) => void;
}
```

#### 2. `src/services/vote.service.ts`
Updated `completeVoteCycle()` method to broadcast vote history after saving to MongoDB:

```typescript
// After saving to MongoDB
this.fastify.io.emit('vote_history_update', {
  type: 'Feature',
  geometry: {
    type: 'LineString',
    coordinates: [fromCoordinates, toCoordinates],
  },
  properties: {
    cycleStartTime: cycleStartTime.toISOString(),
    cycleEndTime: cycleEndTime.toISOString(),
    fromPanoId: fromPanoData.pano,
    toPanoId: pano,
    winningLabel: choices[winner].label,
    winningHeading: choices[winner].heading,
    totalVotes: max,
    totalVoters: this.fastify.votedClients.size,
  },
});
```

#### 3. `src/routes/index.ts`
Updated Socket.IO connection handler to send initial history on connection:

```typescript
// After sending vote choices
if (app.voteHistoryService) {
  try {
    const historyGeoJSON = await app.voteHistoryService.getVoteHistoryGeoJSON(100);
    socket.emit('initial_history', historyGeoJSON);
    app.log.info(
      { features: historyGeoJSON.features.length },
      'Sent initial vote history to new client'
    );
  } catch (error) {
    app.log.error({ error }, 'Failed to send initial vote history to new client');
  }
}
```

#### 4. `src/services/vote-history.service.ts`
Updated `getVoteHistoryGeoJSON()` to return complete properties matching socket event type:

```typescript
async getVoteHistoryGeoJSON(
  limit: number = 100,
  startDate?: Date,
  endDate?: Date
): Promise<GeoJSONFeatureCollection<{
  cycleStartTime: string;
  cycleEndTime: string;
  fromPanoId: string;
  toPanoId: string;
  winningLabel: string;
  winningHeading: number | null;
  totalVotes: number;
  totalVoters: number;
}>>
```

Properties now include:
- `cycleEndTime` - When vote cycle ended
- `winningHeading` - Direction heading in degrees
- `totalVotes` - Votes for winning option (renamed from `votes`)
- `totalVoters` - Total number of voters

## Client Integration

### MapLibre GL JS Example

```javascript
import maplibregl from 'maplibre-gl';
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000');
const map = new maplibregl.Map({
  container: 'map',
  style: 'https://demotiles.maplibre.org/style.json',
  center: [121.0, 14.5],
  zoom: 6
});

map.on('load', () => {
  // Initialize empty GeoJSON source
  map.addSource('vote-path', {
    type: 'geojson',
    data: {
      type: 'FeatureCollection',
      features: []
    }
  });

  // Add line layer
  map.addLayer({
    id: 'vote-path-line',
    type: 'line',
    source: 'vote-path',
    paint: {
      'line-color': '#0066FF',
      'line-width': 3,
      'line-opacity': 0.8
    }
  });

  // Listen for initial history
  socket.on('initial_history', (data) => {
    console.log('Received initial history:', data.features.length, 'segments');
    map.getSource('vote-path').setData(data);
  });

  // Listen for real-time updates
  socket.on('vote_history_update', (feature) => {
    console.log('New vote segment:', feature.properties);

    // Get current data
    const currentData = map.getSource('vote-path')._data;

    // Add new feature
    currentData.features.push(feature);

    // Update map
    map.getSource('vote-path').setData(currentData);

    // Optional: Animate to new location
    map.flyTo({
      center: feature.geometry.coordinates[1], // End point
      zoom: 16,
      duration: 2000
    });
  });
});
```

### React Example with State Management

```typescript
import { useEffect, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { io, Socket } from 'socket.io-client';

interface VoteHistoryFeature {
  type: 'Feature';
  geometry: {
    type: 'LineString';
    coordinates: [[number, number], [number, number]];
  };
  properties: {
    cycleStartTime: string;
    cycleEndTime: string;
    fromPanoId: string;
    toPanoId: string;
    winningLabel: string;
    winningHeading: number | null;
    totalVotes: number;
    totalVoters: number;
  };
}

function MapComponent() {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [map, setMap] = useState<maplibregl.Map | null>(null);
  const [voteHistory, setVoteHistory] = useState<VoteHistoryFeature[]>([]);

  useEffect(() => {
    // Connect to socket
    const newSocket = io('http://localhost:3000');
    setSocket(newSocket);

    // Initialize map
    const newMap = new maplibregl.Map({
      container: 'map',
      style: 'https://demotiles.maplibre.org/style.json',
      center: [121.0, 14.5],
      zoom: 6
    });

    newMap.on('load', () => {
      newMap.addSource('vote-path', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] }
      });

      newMap.addLayer({
        id: 'vote-path-line',
        type: 'line',
        source: 'vote-path',
        paint: {
          'line-color': '#0066FF',
          'line-width': 3
        }
      });

      setMap(newMap);
    });

    return () => {
      newSocket.close();
      newMap.remove();
    };
  }, []);

  useEffect(() => {
    if (!socket || !map) return;

    // Handle initial history
    socket.on('initial_history', (data) => {
      setVoteHistory(data.features);
      map.getSource('vote-path').setData(data);
    });

    // Handle real-time updates
    socket.on('vote_history_update', (feature) => {
      setVoteHistory(prev => [...prev, feature]);

      const updatedData = {
        type: 'FeatureCollection',
        features: [...voteHistory, feature]
      };

      map.getSource('vote-path').setData(updatedData);
    });

    return () => {
      socket.off('initial_history');
      socket.off('vote_history_update');
    };
  }, [socket, map, voteHistory]);

  return <div id="map" style={{ width: '100%', height: '100vh' }} />;
}
```

## Data Flow

```
┌─────────────────────────────────────────────────────────┐
│                     Vote Cycle Completes                 │
│  1. Winner determined                                    │
│  2. Panorama moves to new location                       │
│  3. Save to MongoDB (VoteHistoryService)                 │
└───────────────────┬─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│         Broadcast via Socket.IO (VoteService)            │
│  - Event: 'vote_history_update'                          │
│  - Data: GeoJSON Feature (LineString)                    │
└───────────────────┬─────────────────────────────────────┘
                    │
        ┌───────────┴───────────┐
        ▼                       ▼
┌──────────────┐        ┌──────────────┐
│   Client 1   │        │   Client 2   │
│              │   ...  │              │
│  MapLibre    │        │  MapLibre    │
│  updates UI  │        │  updates UI  │
└──────────────┘        └──────────────┘
```

## Benefits

1. **Real-time Updates**: Clients see vote results immediately without polling
2. **MapLibre Compatible**: All data in GeoJSON format, ready for rendering
3. **Efficient**: Only sends new segments, not entire history each time
4. **Type Safe**: Full TypeScript support for socket events
5. **Seamless Integration**: Works with existing voting system
6. **Initial State**: New clients receive complete history on connection

## Configuration

No additional configuration required. The feature automatically activates when:
- MongoDB is configured (`MONGODB_URI` in `.env`)
- VoteHistoryService is initialized
- Socket.IO is connected

## Performance Considerations

- **Initial History Limit**: Default 100 most recent entries (configurable in `routes/index.ts`)
- **Broadcast Overhead**: Each vote broadcasts ~500 bytes to all clients
- **Client Memory**: Each feature is ~300-400 bytes in memory
- **Map Performance**: MapLibre efficiently handles thousands of LineString features

## Troubleshooting

### No initial history received
```javascript
// Check if MongoDB is configured
socket.on('connect', () => {
  console.log('Connected to server');
});

socket.on('initial_history', (data) => {
  console.log('History features:', data.features.length);
  if (data.features.length === 0) {
    console.warn('No vote history available (MongoDB might not be configured)');
  }
});
```

### Updates not appearing
```javascript
socket.on('vote_history_update', (feature) => {
  console.log('Vote update:', feature.properties);
  // Verify feature is added to map source
  const source = map.getSource('vote-path');
  console.log('Current features:', source._data.features.length);
});
```

### Connection issues
```javascript
socket.on('connect_error', (error) => {
  console.error('Connection error:', error);
});

socket.on('disconnect', (reason) => {
  console.warn('Disconnected:', reason);
});
```

## API Reference

### Server Events

#### `initial_history`
Sent when client first connects.

**Payload**: `GeoJSONFeatureCollection` with vote history

**Client Handler**:
```javascript
socket.on('initial_history', (data) => {
  // data.type === 'FeatureCollection'
  // data.features = array of vote history LineStrings
});
```

#### `vote_history_update`
Broadcast when vote cycle completes.

**Payload**: `GeoJSONFeature` with single vote segment

**Client Handler**:
```javascript
socket.on('vote_history_update', (feature) => {
  // feature.type === 'Feature'
  // feature.geometry.type === 'LineString'
  // feature.geometry.coordinates = [[fromLng, fromLat], [toLng, toLat]]
  // feature.properties = vote metadata
});
```

## Next Steps

1. **Implement in Client**: Use examples above to integrate with your MapLibre map
2. **Add Animations**: Use MapLibre's `flyTo()` to animate camera following votes
3. **Styling**: Customize line colors based on vote properties (direction, votes, etc.)
4. **Filtering**: Allow users to filter history by date range or direction
5. **Replay**: Add ability to replay vote history animation from start

---

**Related Documentation**:
- [MONGODB_IMPLEMENTATION.md](./MONGODB_IMPLEMENTATION.md) - MongoDB schema and setup
- [docs/API_ENDPOINTS.md](./docs/API_ENDPOINTS.md) - REST API reference
- [docs/MAPLIBRE_INTEGRATION.md](./docs/MAPLIBRE_INTEGRATION.md) - MapLibre integration guide
