# MapLibre GL JS Integration Guide

This guide explains how to integrate the PH Loop backend with MapLibre GL JS for client-side mapping.

## Overview

The backend provides GeoJSON-formatted endpoints that are fully compatible with MapLibre GL JS. All geographic data follows the RFC 7946 GeoJSON specification.

## Setup

### 1. Install MapLibre GL JS

```bash
npm install maplibre-gl
```

Or via CDN:
```html
<link href="https://unpkg.com/maplibre-gl@latest/dist/maplibre-gl.css" rel="stylesheet" />
<script src="https://unpkg.com/maplibre-gl@latest/dist/maplibre-gl.js"></script>
```

### 2. Initialize the Map

```javascript
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://demotiles.maplibre.org/style.json', // or your own style
  center: [121.0, 14.5], // Center of Philippines [lng, lat]
  zoom: 6
});
```

## Displaying Checkpoints

### Fetch and Display as Markers

```javascript
async function loadCheckpoints() {
  const response = await fetch('http://localhost:3000/checkpoints');
  const geojson = await response.json();

  // Add source
  map.addSource('checkpoints', {
    type: 'geojson',
    data: geojson
  });

  // Add circle layer
  map.addLayer({
    id: 'checkpoint-circles',
    type: 'circle',
    source: 'checkpoints',
    paint: {
      'circle-radius': 12,
      'circle-color': '#FF4444',
      'circle-stroke-width': 2,
      'circle-stroke-color': '#FFFFFF'
    }
  });

  // Add labels
  map.addLayer({
    id: 'checkpoint-labels',
    type: 'symbol',
    source: 'checkpoints',
    layout: {
      'text-field': ['get', 'name'],
      'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
      'text-offset': [0, 1.5],
      'text-anchor': 'top',
      'text-size': 12
    },
    paint: {
      'text-color': '#000000',
      'text-halo-color': '#FFFFFF',
      'text-halo-width': 2
    }
  });
}

// Load checkpoints when map is ready
map.on('load', () => {
  loadCheckpoints();
});
```

### Add Click Interaction

```javascript
// Show popup when clicking a checkpoint
map.on('click', 'checkpoint-circles', (e) => {
  const coordinates = e.features[0].geometry.coordinates.slice();
  const properties = e.features[0].properties;

  new maplibregl.Popup()
    .setLngLat(coordinates)
    .setHTML(`
      <h3>${properties.name}</h3>
      <p>${properties.description || ''}</p>
      <p><strong>Order:</strong> ${properties.order}</p>
      <p><strong>Region:</strong> ${properties.region}</p>
    `)
    .addTo(map);
});

// Change cursor on hover
map.on('mouseenter', 'checkpoint-circles', () => {
  map.getCanvas().style.cursor = 'pointer';
});

map.on('mouseleave', 'checkpoint-circles', () => {
  map.getCanvas().style.cursor = '';
});
```

## Displaying Vote History Path

### Show Complete Path

```javascript
async function loadVotePath() {
  const response = await fetch('http://localhost:3000/history/path');
  const geojson = await response.json();

  map.addSource('vote-path', {
    type: 'geojson',
    data: geojson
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

  // Add animated dashes (optional)
  map.addLayer({
    id: 'vote-path-dashes',
    type: 'line',
    source: 'vote-path',
    paint: {
      'line-color': '#FFFFFF',
      'line-width': 3,
      'line-dasharray': [0, 4, 3]
    }
  });
}
```

### Animate the Path

```javascript
async function animateVotePath() {
  const response = await fetch('http://localhost:3000/history/path');
  const geojson = await response.json();

  const coordinates = geojson.geometry.coordinates;

  // Create empty LineString
  const animatedLine = {
    type: 'FeatureCollection',
    features: [{
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: []
      }
    }]
  };

  map.addSource('animated-path', {
    type: 'geojson',
    data: animatedLine
  });

  map.addLayer({
    id: 'animated-path-line',
    type: 'line',
    source: 'animated-path',
    paint: {
      'line-color': '#FF0000',
      'line-width': 4
    }
  });

  // Animate
  let index = 0;
  const animate = () => {
    if (index < coordinates.length) {
      animatedLine.features[0].geometry.coordinates.push(coordinates[index]);
      map.getSource('animated-path').setData(animatedLine);
      index++;
      requestAnimationFrame(animate);
    }
  };

  animate();
}
```

## Displaying Individual Vote Segments

```javascript
async function loadVoteHistory() {
  const response = await fetch('http://localhost:3000/history?limit=100');
  const geojson = await response.json();

  map.addSource('vote-history', {
    type: 'geojson',
    data: geojson
  });

  // Color-code by votes
  map.addLayer({
    id: 'vote-segments',
    type: 'line',
    source: 'vote-history',
    paint: {
      'line-color': [
        'interpolate',
        ['linear'],
        ['get', 'votes'],
        0, '#FFFF00',   // Yellow for low votes
        10, '#FF8800',  // Orange for medium
        20, '#FF0000'   // Red for high votes
      ],
      'line-width': [
        'interpolate',
        ['linear'],
        ['get', 'votes'],
        0, 2,
        20, 6
      ],
      'line-opacity': 0.7
    }
  });
}
```

## Displaying Active Routes

```javascript
async function loadActiveRoutes() {
  const response = await fetch('http://localhost:3000/routes?activeOnly=true');
  const geojson = await response.json();

  map.addSource('active-routes', {
    type: 'geojson',
    data: geojson
  });

  map.addLayer({
    id: 'active-route-lines',
    type: 'line',
    source: 'active-routes',
    paint: {
      'line-color': '#00FF00',
      'line-width': 4
    }
  });
}
```

## Real-time Updates with Socket.IO

### Update Map When User Votes

```javascript
import { io } from 'socket.io-client';

const socket = io('http://localhost:3000');

// Track current route session
let currentSession = 'session-' + Date.now();
let routeCoordinates = [];

// Listen for panorama updates
socket.on('panorama_update', async (data) => {
  const { pano, heading } = data;

  // Get coordinates for the new pano (you'd need to fetch this from Google Maps)
  // For now, we'll update the route from the backend
  const response = await fetch(`http://localhost:3000/routes/${currentSession}`);
  const routeGeoJSON = await response.json();

  // Update the map
  if (map.getSource('current-route')) {
    map.getSource('current-route').setData(routeGeoJSON);
  } else {
    map.addSource('current-route', {
      type: 'geojson',
      data: routeGeoJSON
    });

    map.addLayer({
      id: 'current-route-line',
      type: 'line',
      source: 'current-route',
      paint: {
        'line-color': '#00FF00',
        'line-width': 4
      }
    });
  }
});
```

## Combining All Layers

### Complete Example

```javascript
import maplibregl from 'maplibre-gl';

const map = new maplibregl.Map({
  container: 'map',
  style: 'https://demotiles.maplibre.org/style.json',
  center: [121.0, 14.5],
  zoom: 6
});

map.on('load', async () => {
  // Load checkpoints
  const checkpointsRes = await fetch('http://localhost:3000/checkpoints');
  const checkpointsData = await checkpointsRes.json();

  map.addSource('checkpoints', {
    type: 'geojson',
    data: checkpointsData
  });

  map.addLayer({
    id: 'checkpoints',
    type: 'circle',
    source: 'checkpoints',
    paint: {
      'circle-radius': 10,
      'circle-color': '#FF0000',
      'circle-stroke-width': 2,
      'circle-stroke-color': '#FFFFFF'
    }
  });

  // Load vote path
  const pathRes = await fetch('http://localhost:3000/history/path');
  const pathData = await pathRes.json();

  map.addSource('vote-path', {
    type: 'geojson',
    data: pathData
  });

  map.addLayer({
    id: 'vote-path',
    type: 'line',
    source: 'vote-path',
    paint: {
      'line-color': '#0066FF',
      'line-width': 3,
      'line-opacity': 0.7
    }
  });

  // Load active routes
  const routesRes = await fetch('http://localhost:3000/routes?activeOnly=true');
  const routesData = await routesRes.json();

  map.addSource('active-routes', {
    type: 'geojson',
    data: routesData
  });

  map.addLayer({
    id: 'active-routes',
    type: 'line',
    source: 'active-routes',
    paint: {
      'line-color': '#00FF00',
      'line-width': 4
    }
  });

  // Add checkpoint labels
  map.addLayer({
    id: 'checkpoint-labels',
    type: 'symbol',
    source: 'checkpoints',
    layout: {
      'text-field': ['concat', ['get', 'order'], '. ', ['get', 'name']],
      'text-font': ['Open Sans Semibold', 'Arial Unicode MS Bold'],
      'text-offset': [0, 1.5],
      'text-anchor': 'top',
      'text-size': 12
    },
    paint: {
      'text-color': '#000000',
      'text-halo-color': '#FFFFFF',
      'text-halo-width': 2
    }
  });
});
```

## Styling Tips

### Custom Checkpoint Icons

```javascript
// Load custom marker image
map.loadImage('path/to/marker-icon.png', (error, image) => {
  if (error) throw error;
  map.addImage('custom-marker', image);

  map.addLayer({
    id: 'checkpoint-icons',
    type: 'symbol',
    source: 'checkpoints',
    layout: {
      'icon-image': 'custom-marker',
      'icon-size': 0.5
    }
  });
});
```

### Heatmap for Vote Density

```javascript
map.addLayer({
  id: 'vote-heatmap',
  type: 'heatmap',
  source: 'vote-history',
  paint: {
    'heatmap-weight': ['get', 'votes'],
    'heatmap-intensity': 1,
    'heatmap-color': [
      'interpolate',
      ['linear'],
      ['heatmap-density'],
      0, 'rgba(0, 0, 255, 0)',
      0.2, 'royalblue',
      0.4, 'cyan',
      0.6, 'lime',
      0.8, 'yellow',
      1, 'red'
    ],
    'heatmap-radius': 20
  }
});
```

## Performance Optimization

### Cluster Checkpoints (for many points)

```javascript
map.addSource('checkpoints', {
  type: 'geojson',
  data: checkpointsData,
  cluster: true,
  clusterMaxZoom: 14,
  clusterRadius: 50
});

// Clusters
map.addLayer({
  id: 'clusters',
  type: 'circle',
  source: 'checkpoints',
  filter: ['has', 'point_count'],
  paint: {
    'circle-color': [
      'step',
      ['get', 'point_count'],
      '#51bbd6', 10,
      '#f1f075', 100,
      '#f28cb1'
    ],
    'circle-radius': [
      'step',
      ['get', 'point_count'],
      20, 10,
      30, 100,
      40
    ]
  }
});

// Cluster count
map.addLayer({
  id: 'cluster-count',
  type: 'symbol',
  source: 'checkpoints',
  filter: ['has', 'point_count'],
  layout: {
    'text-field': '{point_count_abbreviated}',
    'text-font': ['DIN Offc Pro Medium', 'Arial Unicode MS Bold'],
    'text-size': 12
  }
});

// Unclustered points
map.addLayer({
  id: 'unclustered-point',
  type: 'circle',
  source: 'checkpoints',
  filter: ['!', ['has', 'point_count']],
  paint: {
    'circle-color': '#11b4da',
    'circle-radius': 8,
    'circle-stroke-width': 1,
    'circle-stroke-color': '#fff'
  }
});
```

## Resources

- [MapLibre GL JS Documentation](https://maplibre.org/maplibre-gl-js/docs/)
- [GeoJSON Specification (RFC 7946)](https://datatracker.ietf.org/doc/html/rfc7946)
- [MapLibre Examples](https://maplibre.org/maplibre-gl-js/docs/examples/)
