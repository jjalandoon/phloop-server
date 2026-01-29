import { useEffect, useRef } from 'react';
import { useStreetViewContext } from '../contexts/StreetViewContext';
import { buildStreetViewUrl } from '../utils/mapUtils';

export default function StreetView() {
  const { state, isInitialized } = useStreetViewContext();
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const firstIframeRef = useRef<HTMLIFrameElement>(null);
  const secondIframeRef = useRef<HTMLIFrameElement>(null);

  // Log state changes for debugging sync issues - MUST be before any returns
  useEffect(() => {
    if (isInitialized) {
      console.log('🎥 StreetView state:', {
        current: state.current,
        first: { pano: state.first.pano, heading: state.first.heading },
        second: { pano: state.second.pano, heading: state.second.heading },
      });
    }
  }, [state, isInitialized]);

  // Early returns AFTER all hooks
  if (!apiKey) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-tropical-night text-warm-sand">
        <p>Google Maps API key not configured</p>
      </div>
    );
  }

  // Show loading indicator while waiting for initial data
  if (!isInitialized) {
    return (
      <div className="street-view-loading">
        <div className="spinner"></div>
        <p>Loading Street View...</p>
      </div>
    );
  }

  // Build URLs for both iframes
  const firstSrc = buildStreetViewUrl({
    pano: state.first.pano,
    coordinates: state.first.coordinates,
    heading: state.first.heading,
    apiKey,
  });

  const secondSrc = buildStreetViewUrl({
    pano: state.second.pano,
    coordinates: state.second.coordinates,
    heading: state.second.heading,
    apiKey,
  });

  // Determine which iframe should be visible
  const isFirstVisible = state.current === 'first';
  const isSecondVisible = state.current === 'second';

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* First iframe */}
      <iframe
        ref={firstIframeRef}
        key="first"
        className={`absolute w-full h-full pointer-events-none select-none transition-opacity duration-1000 ease-in-out ${
          isFirstVisible ? 'opacity-100 z-10' : 'opacity-0 z-0'
        }`}
        style={{
          border: 'none',
          margin: '-80px -60px',
          width: 'calc(100% + 120px)',
          height: 'calc(100% + 160px)',
        }}
        referrerPolicy="no-referrer-when-downgrade"
        src={firstSrc}
        allowFullScreen
        title="Street View 1"
      />

      {/* Second iframe */}
      <iframe
        ref={secondIframeRef}
        key="second"
        className={`absolute w-full h-full pointer-events-none select-none transition-opacity duration-1000 ease-in-out ${
          isSecondVisible ? 'opacity-100 z-10' : 'opacity-0 z-0'
        }`}
        style={{
          border: 'none',
          margin: '-80px -60px',
          width: 'calc(100% + 120px)',
          height: 'calc(100% + 160px)',
        }}
        referrerPolicy="no-referrer-when-downgrade"
        src={secondSrc}
        allowFullScreen
        title="Street View 2"
      />
    </div>
  );
}
