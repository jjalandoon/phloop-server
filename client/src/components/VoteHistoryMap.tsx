import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useVoteHistory } from '../hooks/useVoteHistory';
import { useCheckpoints } from '../hooks/useCheckpoints';
import { useCurrentPosition } from '../hooks/useCurrentPosition';
import type { GeoJSONPoint, GeoJSONLineString } from '../types/geojson';

export default function VoteHistoryMap() {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const { history, isLoading } = useVoteHistory();
  const { checkpoints, completedIds, nextCheckpoint } = useCheckpoints();
  const { currentPosition, previousPosition } = useCurrentPosition();
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    console.log('🗺️ Initializing MapLibre map');

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: {
        version: 8,
        sources: {
          'osm-tiles': {
            type: 'raster',
            tiles: [
              'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
              'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
              'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png',
            ],
            tileSize: 256,
            attribution: '© OpenStreetMap contributors',
          },
        },
        layers: [
          {
            id: 'osm-tiles-layer',
            type: 'raster',
            source: 'osm-tiles',
            minzoom: 0,
            maxzoom: 19,
          },
        ],
      },
      center: [121.0, 14.5], // Center on Philippines
      zoom: 5.5,
      attributionControl: false,
    });

    map.current.addControl(
      new maplibregl.AttributionControl({ compact: true }),
      'bottom-right'
    );

    map.current.addControl(new maplibregl.NavigationControl(), 'top-right');

    map.current.on('error', (e) => {
      console.error('🗺️ MapLibre error:', e);
    });

    map.current.on('load', () => {
      console.log('🗺️ MapLibre map loaded');

      if (!map.current) return;

      // Add vote history source
      map.current.addSource('vote-history', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [],
        },
      });

      // Add line layer for vote paths (thick red line)
      map.current.addLayer({
        id: 'vote-path-line',
        type: 'line',
        source: 'vote-history',
        paint: {
          'line-color': '#EF4444', // Red
          'line-width': [
            'interpolate',
            ['exponential', 1.5],
            ['zoom'],
            5, 3,    // At zoom 5, width is 3px
            10, 5,   // At zoom 10, width is 5px
            15, 7,   // At zoom 15, width is 7px
            20, 10   // At zoom 20, width is 10px
          ],
          'line-opacity': 0.8,
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
      });

      // Add start/end markers layer (red to match)
      map.current.addLayer({
        id: 'vote-path-points',
        type: 'circle',
        source: 'vote-history',
        paint: {
          'circle-radius': 5,
          'circle-color': '#EF4444',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#FFFFFF',
          'circle-opacity': 0.9,
        },
      });

      // Add planned route source (will be updated with checkpoint data)
      map.current.addSource('planned-route', {
        type: 'geojson',
        data: {
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [],
          },
          properties: {},
        },
      });

      // Add planned route layer (dashed line, more subtle)
      map.current.addLayer({
        id: 'planned-route-line',
        type: 'line',
        source: 'planned-route',
        paint: {
          'line-color': '#1E40AF', // Darker blue
          'line-width': 2,
          'line-dasharray': [6, 3],
          'line-opacity': 0.6,
        },
      });

      // Add checkpoints source
      map.current.addSource('checkpoints', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [],
        },
      });

      // Add checkpoint circles (cleaner, unified blue theme)
      map.current.addLayer({
        id: 'checkpoints-base',
        type: 'circle',
        source: 'checkpoints',
        paint: {
          'circle-radius': 16,
          'circle-color': '#FFFFFF',
          'circle-stroke-color': '#2563EB', // Blue
          'circle-stroke-width': 3,
        },
      });

      // Add checkpoint labels (numbers - larger and bold)
      map.current.addLayer({
        id: 'checkpoints-labels',
        type: 'symbol',
        source: 'checkpoints',
        layout: {
          'text-field': ['get', 'order'],
          'text-size': 16,
          'text-font': ['Open Sans Bold', 'Arial Unicode MS Bold'],
        },
        paint: {
          'text-color': '#1E40AF',
        },
      });

      // Add completed checkpoints overlay (simplified gray)
      map.current.addLayer({
        id: 'checkpoints-completed',
        type: 'circle',
        source: 'checkpoints',
        filter: ['==', ['get', 'isCompleted'], true],
        paint: {
          'circle-radius': 16,
          'circle-color': '#D1D5DB',
          'circle-opacity': 0.8,
          'circle-stroke-color': '#9CA3AF',
          'circle-stroke-width': 3,
        },
      });

      // Add current position source
      map.current.addSource('current-position', {
        type: 'geojson',
        data: {
          type: 'FeatureCollection',
          features: [],
        },
      });

      // Add current position marker (prominent red for visibility)
      map.current.addLayer({
        id: 'current-position',
        type: 'circle',
        source: 'current-position',
        paint: {
          'circle-radius': 10,
          'circle-color': '#EF4444', // Red to stand out
          'circle-stroke-width': 3,
          'circle-stroke-color': '#FFFFFF',
        },
      });

      // Mark map as ready
      setIsMapReady(true);
    });

    return () => {
      map.current?.remove();
      map.current = null;
      setIsMapReady(false);
    };
  }, []);

  // Update map data when history changes
  useEffect(() => {
    if (!map.current || !isMapReady) return;

    const source = map.current.getSource('vote-history') as maplibregl.GeoJSONSource;
    if (source) {
      source.setData(history);
      console.log('🗺️ Updated vote history on map:', history.features.length, 'segments');

      // If there are features, fit map to bounds
      if (history.features.length > 0) {
        const bounds = new maplibregl.LngLatBounds();
        history.features.forEach((feature) => {
          if (feature.geometry.type === 'LineString') {
            feature.geometry.coordinates.forEach((coord) => {
              bounds.extend(coord as [number, number]);
            });
          }
        });

        // Only fit bounds if we have valid bounds
        if (!bounds.isEmpty()) {
          map.current?.fitBounds(bounds, {
            padding: 50,
            maxZoom: 15,
            duration: 1000,
          });
        }
      }
    }
  }, [history, isMapReady]);

  // Update checkpoints on map when checkpoint data changes
  useEffect(() => {
    if (!map.current || !isMapReady) return;

    const source = map.current.getSource('checkpoints') as maplibregl.GeoJSONSource;
    if (source && checkpoints.features.length > 0) {
      // Update checkpoints with completion status
      const checkpointsWithStatus = {
        ...checkpoints,
        features: checkpoints.features.map((feature) => ({
          ...feature,
          properties: {
            ...feature.properties,
            isCompleted: completedIds.has(feature.properties.order),
            isNext: nextCheckpoint?.order === feature.properties.order,
          },
        })),
      };

      source.setData(checkpointsWithStatus);
      console.log('📍 Updated checkpoints on map:', checkpoints.features.length);

      // Calculate and update planned route through remaining checkpoints
      const uncompletedCheckpoints = checkpoints.features
        .filter((f) => !completedIds.has(f.properties.order))
        .sort((a, b) => a.properties.order - b.properties.order);

      if (uncompletedCheckpoints.length > 0) {
        const plannedRoute: GeoJSONLineString = {
          type: 'LineString',
          coordinates: uncompletedCheckpoints.map(
            (f) => (f.geometry as GeoJSONPoint).coordinates
          ),
        };

        const plannedRouteSource = map.current.getSource(
          'planned-route'
        ) as maplibregl.GeoJSONSource;
        if (plannedRouteSource) {
          plannedRouteSource.setData({
            type: 'Feature',
            geometry: plannedRoute,
            properties: {},
          });
          console.log('🗺️ Updated planned route:', uncompletedCheckpoints.length, 'checkpoints');
        }
      }
    }
  }, [checkpoints, completedIds, nextCheckpoint, isMapReady]);

  // Update current position on map with animation
  useEffect(() => {
    if (!map.current || !isMapReady || !currentPosition) return;

    const source = map.current.getSource('current-position') as maplibregl.GeoJSONSource;
    if (source) {
      source.setData({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: {
              type: 'Point',
              coordinates: currentPosition.coordinates,
            },
            properties: {
              panoId: currentPosition.panoId,
              heading: currentPosition.heading,
            },
          },
        ],
      });

      // Animate map to new position if there was a previous position
      if (previousPosition) {
        map.current.flyTo({
          center: currentPosition.coordinates,
          duration: 1500,
          essential: true,
        });
      } else {
        // Just center without animation on first position
        map.current.setCenter(currentPosition.coordinates);
      }

      console.log('📍 Updated current position on map:', currentPosition.coordinates);
    }
  }, [currentPosition, previousPosition, isMapReady]);

  const toggleMapSize = () => {
    setIsMapExpanded(!isMapExpanded);
  };

  return (
    <div
      className={`absolute transition-all duration-300 bg-white rounded-lg shadow-lg overflow-hidden ${
        isMapExpanded
          ? 'top-4 left-4 right-4 bottom-4 z-50'
          : 'bottom-4 right-4 w-80 h-60 z-10'
      }`}
    >
      {/* Map container */}
      <div ref={mapContainer} className="w-full h-full" />

      {/* Controls overlay */}
      <div className="absolute top-2 left-2 z-10 flex flex-col gap-2">
        {/* Expand/Collapse button */}
        <button
          onClick={toggleMapSize}
          className="bg-white hover:bg-gray-100 text-gray-800 p-2 rounded shadow-md transition-colors"
          title={isMapExpanded ? 'Minimize map' : 'Expand map'}
        >
          {isMapExpanded ? (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 9V4.5M9 9H4.5M9 9L3.75 3.75M9 15v4.5M9 15H4.5M9 15l-5.25 5.25M15 9h4.5M15 9V4.5M15 9l5.25-5.25M15 15h4.5M15 15v4.5m0-4.5l5.25 5.25"
              />
            </svg>
          ) : (
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5v-4m0 4h-4m4 0l-5-5"
              />
            </svg>
          )}
        </button>

        {/* Status badge - shows what's loaded */}
        <div className="bg-white bg-opacity-95 px-3 py-2 rounded shadow-md max-w-xs">
          <div className="text-xs space-y-1">
            <div className="font-semibold text-gray-800 mb-1">Map Status:</div>
            <div className="text-gray-700">
              📍 Votes: {history.features.length}
            </div>
            <div className="text-gray-700">
              🎯 Checkpoints: {checkpoints.features.length}
              {checkpoints.features.length > 0 && ` (${completedIds.size} done)`}
            </div>
            {currentPosition && (
              <div className="text-gray-700">
                📌 Position: {currentPosition.coordinates[0].toFixed(4)}, {currentPosition.coordinates[1].toFixed(4)}
              </div>
            )}
            {nextCheckpoint && (
              <div className="text-blue-700 font-semibold">
                → Next: #{nextCheckpoint.order} {nextCheckpoint.name}
              </div>
            )}
            {checkpoints.features.length === 0 && !isLoading && (
              <div className="text-amber-600 text-xs mt-1">
                ⚠️ No checkpoints (run seed script)
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Legend */}
      {!isMapExpanded && (
        <div className="absolute bottom-2 left-2 bg-white bg-opacity-95 px-3 py-2 rounded shadow-md text-xs">
          <div className="font-semibold text-gray-800 mb-2">Legend:</div>
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500 border-2 border-white"></div>
              <span className="text-gray-700">Current Position</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-white border-2 border-blue-600"></div>
              <span className="text-gray-700">Checkpoints</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-gray-300 border-2 border-gray-500"></div>
              <span className="text-gray-700">Completed</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-1 bg-red-500 rounded-full"></div>
              <span className="text-gray-700">Vote Path</span>
            </div>
            <div className="flex items-center gap-2">
              <div className="w-6 h-0.5 border-t-2 border-dashed border-blue-800"></div>
              <span className="text-gray-700">Planned Route</span>
            </div>
          </div>
        </div>
      )}

      {/* Expanded view info panel */}
      {isMapExpanded && history.features.length > 0 && (
        <div className="absolute top-2 right-2 bg-white bg-opacity-95 px-4 py-3 rounded shadow-md max-w-xs">
          <div className="text-sm font-semibold text-gray-700 mb-2">Recent Votes</div>
          <div className="space-y-2 max-h-40 overflow-y-auto">
            {history.features.slice(-5).reverse().map((feature, idx) => (
              <div key={idx} className="text-xs border-b border-gray-200 pb-2">
                <div className="font-medium text-gray-800">
                  {feature.properties.winningLabel}
                </div>
                <div className="text-gray-600">
                  {feature.properties.totalVotes} vote
                  {feature.properties.totalVotes !== 1 ? 's' : ''} •{' '}
                  {feature.properties.totalVoters} voter
                  {feature.properties.totalVoters !== 1 ? 's' : ''}
                </div>
                <div className="text-gray-500">
                  {new Date(feature.properties.cycleEndTime).toLocaleTimeString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
