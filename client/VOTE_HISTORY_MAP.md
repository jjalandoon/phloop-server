# Vote History Map Feature

## Overview

The Vote History Map displays a real-time visualization of all vote paths taken during the PH Loop journey using MapLibre GL JS. It shows each voting cycle as a line segment connecting the starting and ending locations.

## Features

### 🗺️ Interactive Map
- **MapLibre GL JS** - Open-source map rendering
- **Philippines-centered** - Default view centered on the Philippines (121.0°E, 14.5°N)
- **Navigation controls** - Zoom, pan, and rotate
- **Expand/collapse** - Toggle between small corner view and full-screen view

### 📍 Vote Path Visualization
- **Gradient lines** - Vote paths colored with gradient from orange-red (oldest) to yellow (newest)
- **Auto-fitting bounds** - Map automatically adjusts to show all vote paths
- **Real-time updates** - New votes appear instantly as they're completed
- **Initial history** - Loads up to 100 most recent vote segments on connection

### 📊 Info Display
- **Vote counter** - Shows total number of votes
- **Recent votes panel** - Displays last 5 votes with details (in expanded view)
- **Vote metadata** - Direction label, vote count, voter count, and timestamp

## Component Structure

```
src/
├── components/
│   └── VoteHistoryMap.tsx      # Main map component
├── hooks/
│   └── useVoteHistory.ts       # Vote history state management
├── types/
│   └── geojson.ts              # GeoJSON type definitions
└── contexts/
    └── SocketContext.tsx       # Updated with history events
```

## Socket Events

### `initial_history`
Received when client first connects. Contains complete vote history.

**Data Structure:**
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
        cycleStartTime: '2024-01-29T12:00:00.000Z',
        cycleEndTime: '2024-01-29T12:00:07.000Z',
        fromPanoId: 'CAoSLEFGMVFpcE1...',
        toPanoId: 'CAoSLEFGMVFpcE2...',
        winningLabel: 'Forward',
        winningHeading: 0,
        totalVotes: 15,
        totalVoters: 28
      }
    }
  ]
}
```

### `vote_history_update`
Broadcast when a vote cycle completes. Contains single vote segment.

**Data Structure:**
```typescript
{
  type: 'Feature',
  geometry: {
    type: 'LineString',
    coordinates: [[fromLng, fromLat], [toLng, toLat]]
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
}
```

## Usage

The map is automatically added to the app and requires no configuration.

### Viewing the Map

**Default (minimized) view:**
- Located in bottom-right corner
- Size: 320px × 240px
- Shows vote count and legend

**Expanded view:**
- Click the expand button (top-left of map)
- Fills most of the screen with padding
- Shows recent votes panel with last 5 votes

### Map Controls

**Navigation:**
- **Click + drag** - Pan the map
- **Scroll wheel** - Zoom in/out
- **Right-click + drag** - Rotate map (if enabled)
- **Navigation control** - Use +/- buttons or compass

**Toggle size:**
- Click the expand/collapse button in top-left corner of map

## Customization

### Changing Map Style

Edit `VoteHistoryMap.tsx`:

```typescript
map.current = new maplibregl.Map({
  container: mapContainer.current,
  // Change this URL to use a different map style
  style: 'https://demotiles.maplibre.org/style.json',
  center: [121.0, 14.5],
  zoom: 5.5,
});
```

**Popular style options:**
- OpenStreetMap: See [MapLibre Styles](https://github.com/maplibre/demotiles)
- Custom styles: Create your own using [Maputnik](https://maputnik.github.io/)

### Changing Line Colors

Edit the `line-color` paint property in `VoteHistoryMap.tsx`:

```typescript
'line-color': [
  'interpolate',
  ['linear'],
  ['line-progress'],
  0, '#FF6B35',    // Start color (change this)
  0.5, '#F7931E',  // Middle color (change this)
  1, '#FDC830',    // End color (change this)
],
```

### Adjusting Map Size

Edit the `className` in `VoteHistoryMap.tsx`:

```typescript
// Minimized size
className={`... ${
  isMapExpanded
    ? 'top-4 left-4 right-4 bottom-4'  // Expanded size
    : 'bottom-4 right-4 w-80 h-60'     // Change w-80 h-60 here
}`}
```

## Performance

### Memory Usage
- Each vote segment: ~400 bytes
- 100 vote segments: ~40 KB
- MapLibre base: ~2-3 MB

### Rendering
- MapLibre uses WebGL for efficient rendering
- Can handle thousands of line segments smoothly
- Auto-throttles updates to prevent excessive re-renders

### Optimization Tips

**Limit history size:**
```typescript
// In useVoteHistory.ts
const MAX_FEATURES = 500;

setHistory((prev) => {
  const newFeatures = [...prev.features, feature];
  if (newFeatures.length > MAX_FEATURES) {
    newFeatures.shift(); // Remove oldest
  }
  return {
    type: 'FeatureCollection',
    features: newFeatures,
  };
});
```

## Troubleshooting

### Map not loading

**Check console for errors:**
```javascript
// Should see:
🗺️ Initializing MapLibre map
🗺️ MapLibre map loaded
```

**Common issues:**
- Network connection blocked
- Style URL inaccessible
- Container element not found

### No vote history appearing

**Check socket connection:**
```javascript
// Should see:
📍 Received initial vote history: X segments
```

**Possible causes:**
- Socket not connected
- MongoDB not configured on server
- No vote history in database

### Performance issues

**If map is laggy:**
- Reduce number of displayed segments (see Optimization Tips)
- Use simpler map style
- Disable animations in fitBounds

## Dependencies

- **maplibre-gl** (^5.0.0) - Map rendering library
- **react** (^19.0.0) - UI framework
- **socket.io-client** (^4.8.3) - Real-time communication

## Integration with Server

This feature requires the server to have:
- MongoDB configured
- Vote history service enabled
- Socket.IO events `initial_history` and `vote_history_update` implemented

See server documentation:
- [REALTIME_HISTORY_BROADCASTING.md](../server/REALTIME_HISTORY_BROADCASTING.md)
- [MONGODB_IMPLEMENTATION.md](../server/MONGODB_IMPLEMENTATION.md)

## Future Enhancements

Possible additions:
- [ ] Timeline scrubber to replay vote history
- [ ] Filter votes by date range
- [ ] Color-code paths by direction taken
- [ ] Click on path segment to see vote details
- [ ] Heatmap view of popular areas
- [ ] Export vote path as GPX/KML
- [ ] Clustering for dense vote areas
- [ ] Animation of votes in real-time

## Example: Adding Click Handlers

To show vote details when clicking a path:

```typescript
// In VoteHistoryMap.tsx, after map loads:

map.current.on('click', 'vote-path-line', (e) => {
  if (!e.features || e.features.length === 0) return;

  const feature = e.features[0];
  const props = feature.properties;

  new maplibregl.Popup()
    .setLngLat(e.lngLat)
    .setHTML(`
      <div class="text-sm">
        <div class="font-bold">${props.winningLabel}</div>
        <div>${props.totalVotes} votes</div>
        <div>${new Date(props.cycleEndTime).toLocaleString()}</div>
      </div>
    `)
    .addTo(map.current!);
});

// Change cursor on hover
map.current.on('mouseenter', 'vote-path-line', () => {
  if (map.current) map.current.getCanvas().style.cursor = 'pointer';
});

map.current.on('mouseleave', 'vote-path-line', () => {
  if (map.current) map.current.getCanvas().style.cursor = '';
});
```

## License

MIT

## Related Documentation

- [MapLibre GL JS Documentation](https://maplibre.org/maplibre-gl-js/docs/)
- [GeoJSON Specification](https://datatracker.ietf.org/doc/html/rfc7946)
- [Socket.IO Client Documentation](https://socket.io/docs/v4/client-api/)
