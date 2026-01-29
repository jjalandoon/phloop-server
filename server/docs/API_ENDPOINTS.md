# API Endpoints Documentation

## Base URL
```
http://localhost:3000
```

---

## Checkpoints Endpoints

### GET /checkpoints
Get all active checkpoints in GeoJSON format for MapLibre.

**Response:**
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
        "name": "Manila City Hall",
        "description": "Historic landmark in Manila",
        "order": 1,
        "panoId": "CAoSLEFGMVFpcE1...",
        "region": "Metro Manila"
      }
    }
  ]
}
```

---

### GET /checkpoints/:order
Get a specific checkpoint by order number.

**Parameters:**
- `order` (number) - Checkpoint sequence number

**Response:**
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "name": "Manila City Hall",
  "order": 1,
  "location": {
    "type": "Point",
    "coordinates": [120.9842, 14.5995]
  },
  "isActive": true,
  "createdAt": "2024-01-15T10:00:00.000Z",
  "updatedAt": "2024-01-15T10:00:00.000Z"
}
```

---

### POST /checkpoints
Create a new checkpoint.

**Request Body:**
```json
{
  "name": "Banaue Rice Terraces",
  "description": "UNESCO World Heritage Site",
  "order": 5,
  "longitude": 121.0583,
  "latitude": 16.9285,
  "panoId": "CAoSLEFGMVFpcE1...",
  "heading": 180,
  "region": "Ifugao",
  "isActive": true,
  "metadata": {
    "difficulty": "hard",
    "estimatedTime": 120,
    "tags": ["unesco", "nature"]
  }
}
```

**Response:** (201 Created)
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "name": "Banaue Rice Terraces",
  ...
}
```

---

### GET /checkpoints/nearest/:lng/:lat
Find the nearest checkpoint to given coordinates.

**Parameters:**
- `lng` (number) - Longitude
- `lat` (number) - Latitude

**Query Parameters:**
- `maxDistance` (optional, number) - Maximum distance in meters (default: 1000)

**Example:**
```
GET /checkpoints/nearest/120.9842/14.5995?maxDistance=5000
```

**Response:**
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "name": "Manila City Hall",
  "order": 1,
  ...
}
```

---

## Vote History Endpoints

### GET /history
Get recent vote history as GeoJSON for MapLibre.

**Query Parameters:**
- `limit` (optional, number) - Maximum results (default: 100)
- `startDate` (optional, ISO 8601) - Filter by start date
- `endDate` (optional, ISO 8601) - Filter by end date

**Example:**
```
GET /history?limit=50&startDate=2024-01-01T00:00:00Z
```

**Response:**
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [120.9842, 14.5995],
          [120.9852, 14.6005]
        ]
      },
      "properties": {
        "cycleStartTime": "2024-01-15T10:00:00.000Z",
        "fromPanoId": "CAoSLEFGMVFpcE1...",
        "toPanoId": "CAoSLEFGMVFpcE2...",
        "winningLabel": "Forward",
        "votes": 15
      }
    }
  ]
}
```

---

### GET /history/path
Get the complete path taken as a GeoJSON LineString.

**Query Parameters:**
- `startDate` (optional, ISO 8601)
- `endDate` (optional, ISO 8601)

**Response:**
```json
{
  "type": "Feature",
  "geometry": {
    "type": "LineString",
    "coordinates": [
      [120.9842, 14.5995],
      [120.9852, 14.6005],
      [120.9862, 14.6015]
    ]
  },
  "properties": {
    "startDate": "2024-01-01T00:00:00Z",
    "endDate": "2024-01-15T00:00:00Z"
  }
}
```

---

### GET /history/statistics
Get vote statistics for a time period.

**Query Parameters (Required):**
- `startDate` (ISO 8601)
- `endDate` (ISO 8601)

**Example:**
```
GET /history/statistics?startDate=2024-01-01T00:00:00Z&endDate=2024-01-31T23:59:59Z
```

**Response:**
```json
{
  "totalCycles": 1500,
  "totalVoters": 45000,
  "averageVotersPerCycle": 30,
  "uniqueLocations": 250,
  "topDirections": [
    { "label": "Forward", "count": 450 },
    { "label": "Right", "count": 380 },
    { "label": "Left", "count": 320 }
  ]
}
```

---

### GET /history/recent
Get recent vote history in non-GeoJSON format.

**Query Parameters:**
- `limit` (optional, number) - Default: 50
- `skip` (optional, number) - Default: 0

**Response:**
```json
{
  "total": 50,
  "skip": 0,
  "limit": 50,
  "data": [
    {
      "_id": "507f1f77bcf86cd799439011",
      "cycleStartTime": "2024-01-15T10:00:00.000Z",
      "cycleEndTime": "2024-01-15T10:00:07.000Z",
      "fromLocation": { ... },
      "toLocation": { ... },
      ...
    }
  ]
}
```

---

## Routes Endpoints

### GET /routes
Get all routes as GeoJSON FeatureCollection.

**Query Parameters:**
- `activeOnly` (optional, boolean) - Show only active routes (default: false)

**Example:**
```
GET /routes?activeOnly=true
```

**Response:**
```json
{
  "type": "FeatureCollection",
  "features": [
    {
      "type": "Feature",
      "geometry": {
        "type": "LineString",
        "coordinates": [
          [120.9842, 14.5995],
          [120.9852, 14.6005],
          [120.9862, 14.6015]
        ]
      },
      "properties": {
        "sessionId": "session-123",
        "startTime": "2024-01-15T10:00:00.000Z",
        "waypointCount": 15,
        "checkpointsReached": 2,
        "isActive": true
      }
    }
  ]
}
```

---

### GET /routes/:sessionId
Get a specific route by session ID as GeoJSON LineString.

**Parameters:**
- `sessionId` (string)

**Response:**
```json
{
  "type": "Feature",
  "geometry": {
    "type": "LineString",
    "coordinates": [
      [120.9842, 14.5995],
      [120.9852, 14.6005]
    ]
  },
  "properties": {
    "sessionId": "session-123"
  }
}
```

---

### GET /routes/:sessionId/details
Get detailed route progress information.

**Response:**
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "sessionId": "session-123",
  "startTime": "2024-01-15T10:00:00.000Z",
  "lastUpdateTime": "2024-01-15T10:30:00.000Z",
  "route": { ... },
  "waypoints": [ ... ],
  "currentCheckpoint": "507f1f77bcf86cd799439012",
  "checkpointsReached": ["507f1f77bcf86cd799439012"],
  "totalDistance": 15420.5,
  "isActive": true
}
```

---

### POST /routes
Create a new route session.

**Request Body:**
```json
{
  "sessionId": "session-123",
  "panoId": "CAoSLEFGMVFpcE1...",
  "heading": 180,
  "longitude": 120.9842,
  "latitude": 14.5995
}
```

**Response:** (201 Created)
```json
{
  "_id": "507f1f77bcf86cd799439011",
  "sessionId": "session-123",
  ...
}
```

---

### PUT /routes/:sessionId/waypoint
Add a waypoint to an active route.

**Request Body:**
```json
{
  "panoId": "CAoSLEFGMVFpcE2...",
  "heading": 90,
  "longitude": 120.9852,
  "latitude": 14.6005
}
```

**Response:**
```json
{
  "message": "Waypoint added successfully"
}
```

---

### PUT /routes/:sessionId/end
End a route session.

**Response:**
```json
{
  "message": "Route session ended successfully"
}
```

---

## Error Responses

All endpoints return standard error responses:

### 400 Bad Request
```json
{
  "error": "Invalid coordinates"
}
```

### 404 Not Found
```json
{
  "error": "Checkpoint not found"
}
```

### 503 Service Unavailable
```json
{
  "error": "MongoDB is not configured"
}
```

---

## MapLibre Integration Examples

### Fetch and display checkpoints
```javascript
const response = await fetch('http://localhost:3000/checkpoints');
const checkpointsGeoJSON = await response.json();

map.addSource('checkpoints', {
  type: 'geojson',
  data: checkpointsGeoJSON
});

map.addLayer({
  id: 'checkpoint-markers',
  type: 'circle',
  source: 'checkpoints',
  paint: {
    'circle-radius': 10,
    'circle-color': '#FF0000',
    'circle-stroke-width': 2,
    'circle-stroke-color': '#FFFFFF'
  }
});
```

### Display vote history path
```javascript
const response = await fetch('http://localhost:3000/history/path');
const pathGeoJSON = await response.json();

map.addSource('vote-path', {
  type: 'geojson',
  data: pathGeoJSON
});

map.addLayer({
  id: 'vote-path-line',
  type: 'line',
  source: 'vote-path',
  paint: {
    'line-color': '#0000FF',
    'line-width': 3,
    'line-opacity': 0.7
  }
});
```

### Update route in real-time
```javascript
// Add waypoint when user moves
async function addWaypoint(sessionId, panoId, heading, lng, lat) {
  await fetch(`http://localhost:3000/routes/${sessionId}/waypoint`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ panoId, heading, longitude: lng, latitude: lat })
  });

  // Refresh route on map
  const response = await fetch(`http://localhost:3000/routes/${sessionId}`);
  const routeGeoJSON = await response.json();
  map.getSource('active-route').setData(routeGeoJSON);
}
```
