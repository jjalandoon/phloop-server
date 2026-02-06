import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import { useVoteHistory } from '../hooks/useVoteHistory';
import { useCheckpoints } from '../hooks/useCheckpoints';
import { useCurrentPosition } from '../hooks/useCurrentPosition';
import type { GeoJSONPoint, GeoJSONLineString } from '../types/geojson';
import Card from './retroui/Card';
import { Button } from './retroui/Button';

interface VoteHistoryMapProps {
  embedded?: boolean;
}

export default function VoteHistoryMap({ embedded = false }: VoteHistoryMapProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<maplibregl.Map | null>(null);
  const { history } = useVoteHistory();
  const { checkpoints, completedIds, nextCheckpoint } = useCheckpoints();
  const { currentPosition, previousPosition } = useCurrentPosition();
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [isMapReady, setIsMapReady] = useState(false);

  // Initialize map
  useEffect(() => {
    if (!mapContainer.current) return;

    // Clean up existing map if present
    if (map.current) {
      map.current.remove();
      map.current = null;
      setIsMapReady(false);
    }

    console.log('🗺️ Initializing MapLibre map');

    map.current = new maplibregl.Map({
      container: mapContainer.current,
      style: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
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
        tolerance: 0, // Disable simplification to keep line visible at all zoom levels
      });

      // Add line layer for vote paths (thick solid red line for GPS-style visibility)
      map.current.addLayer({
        id: 'vote-path-line',
        type: 'line',
        source: 'vote-history',
        minzoom: 0,
        maxzoom: 24,
        paint: {
          'line-color': '#EF4444', // Red
          // Scale line width based on zoom: thick when zoomed out, thinner when zoomed in
          'line-width': [
            'interpolate',
            ['linear'],
            ['zoom'],
            0, 4,    // At zoom 0, 4px wide
            5, 6,    // At zoom 5, 6px wide
            10, 8,   // At zoom 10, 8px wide
            15, 10,  // At zoom 15, 10px wide
            20, 12   // At zoom 20, 12px wide
          ],
          'line-opacity': 1.0, // Full opacity for better visibility
        },
        layout: {
          'line-cap': 'round',
          'line-join': 'round',
        },
      });

      // Removed: vote-path-points layer - just show lines, no dots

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
  }, [isMapExpanded]); // Re-initialize when switching modes

  // Update map data when history changes
  useEffect(() => {
    if (!map.current || !isMapReady) return;

    const source = map.current.getSource('vote-history') as maplibregl.GeoJSONSource;
    if (source) {
      source.setData(history);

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
    } else {
      console.error('❌ Vote history source not found!');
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
        }
      }
    }
  }, [checkpoints, completedIds, nextCheckpoint, isMapReady]);

  // Update current position on map with animation
  useEffect(() => {
    if (!map.current || !isMapReady || !currentPosition) return;

    console.log('📍 Updating current position on map:', currentPosition);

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
    } else {
      console.warn('⚠️ Current position source not found on map');
    }
  }, [currentPosition, previousPosition, isMapReady, isMapExpanded]);

  // Resize map when expanded state changes
  useEffect(() => {
    if (!map.current || !isMapReady) return;
    // Give the DOM time to update before resizing
    const timer = setTimeout(() => {
      map.current?.resize();
    }, 100);
    return () => clearTimeout(timer);
  }, [isMapExpanded, isMapReady]);

  const toggleMapSize = () => {
    setIsMapExpanded(!isMapExpanded);
  };

  // Embedded mode with phone mockup frame
  if (embedded) {
    const portraitWidth = 220;
    const portraitHeight = 476;

    return (
      <>
        {/* Expanded view - square map */}
        <div
          className={`fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-50 bg-[#1e2a35] border-2 border-white shadow-[4px_4px_0px_rgba(0,0,0,0.7)] transition-all duration-700 ${
            isMapExpanded ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            width: '450px',
            height: '450px',
          }}
        >
          {/* Map container - only when expanded */}
          {isMapExpanded && <div ref={mapContainer} className="w-full h-full" />}

          {/* Minimize control */}
          <div className="absolute top-3 right-3 z-10">
            <Button
              variant="outline"
              size="icon"
              onClick={toggleMapSize}
              className="bg-[#1e2a35] border-white/60 text-white"
              title="Minimize map"
            >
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
            </Button>
          </div>
        </div>

        {/* Minimized view - phone mockup */}
        <div
          className={`fixed bottom-5 left-5 z-30 transition-all duration-700 ${
            isMapExpanded ? 'opacity-0 pointer-events-none' : 'opacity-100 pointer-events-auto'
          }`}
          style={{
            width: `${portraitWidth}px`,
            height: `${portraitHeight}px`,
          }}
        >
          {/* Phone frame container */}
          <div className="relative w-full h-full bg-[#2C2C2E] rounded-[42px] shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-2">
            {/* Side buttons */}
            <div className="absolute left-0 top-[100px] w-0.5 h-6 bg-[#2C2C2E] rounded-r-sm border-l border-[#1C1C1E]" />
            <div className="absolute left-0 top-[132px] w-0.5 h-6 bg-[#2C2C2E] rounded-r-sm border-l border-[#1C1C1E]" />
            <div className="absolute left-0 top-[164px] w-0.5 h-6 bg-[#2C2C2E] rounded-r-sm border-l border-[#1C1C1E]" />
            <div className="absolute right-0 top-[140px] w-0.5 h-12 bg-[#2C2C2E] rounded-l-sm border-r border-[#1C1C1E]" />

            {/* Screen bezel with notch */}
            <div className="relative w-full h-full bg-black rounded-[32px] overflow-hidden">
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-6 bg-black rounded-b-2xl z-20" />

              {/* Screen content area */}
              <div className="relative w-full h-full overflow-hidden rounded-[32px]">
                {/* Map container - only when minimized */}
                {!isMapExpanded && (
                  <div
                    ref={mapContainer}
                    className="w-full h-full"
                    style={{
                      transform: 'scale(1.3)',
                      transformOrigin: 'center center',
                    }}
                  />
                )}

                {/* Expand control */}
                <div className="absolute top-8 right-2 z-10">
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={toggleMapSize}
                    className="rounded-full bg-[#2C2C2E]/80 backdrop-blur-sm border-[#1C1C1E] text-white hover:bg-[#2C2C2E] hover:text-white h-8 w-8 p-0 flex items-center justify-center"
                    title="Enter fullscreen"
                  >
                    <svg
                      className="w-4 h-4"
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
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </>
    );
  }

  // Standalone mode
  return (
    <div
      className={`absolute transition-all duration-300 bg-[#1e2a35] overflow-hidden border-2 border-white shadow-[4px_4px_0px_rgba(0,0,0,0.7)] ${
        isMapExpanded
          ? 'top-4 left-4 right-4 bottom-4 z-50'
          : 'bottom-4 right-4 w-80 h-60 z-10'
      }`}
    >
      {/* Map container */}
      <div ref={mapContainer} className="w-full h-full" />

      {/* Expand / minimize control */}
      <div className="absolute top-3 right-3 z-10">
        <Button
          variant="outline"
          size="icon"
          onClick={toggleMapSize}
          className="bg-[#1e2a35] border-white/60 text-white"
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
        </Button>
      </div>
    </div>
  );
}
