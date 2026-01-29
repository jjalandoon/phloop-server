import { useReducer, useRef, useState, useEffect } from 'react';
import { useSocketContext } from '../contexts/SocketContext';

export interface StreetViewDetails {
  pano: string | null;
  coordinates: string | null;
  heading: string;
}

export interface StreetViewState {
  current: 'first' | 'second' | null;
  first: StreetViewDetails;
  second: StreetViewDetails;
}

export type StreetViewAction =
  | {
      type: 'UPDATE_VIEW';
      payload: StreetViewDetails;
    }
  | {
      type: 'INITIALIZE_VIEW';
      payload: StreetViewDetails;
    };

const initialStreetViewState: StreetViewState = {
  current: null,
  first: {
    pano: null,
    coordinates: null,
    heading: '0',
  },
  second: {
    pano: null,
    coordinates: null,
    heading: '0',
  },
};

function streetViewReducer(
  state: StreetViewState,
  action: StreetViewAction
): StreetViewState {
  switch (action.type) {
    case 'INITIALIZE_VIEW': {
      return { ...state, first: action.payload, current: 'first' };
    }
    case 'UPDATE_VIEW':
      // Load new panorama into the inactive iframe, then switch to it
      if (state.current === 'first') {
        // Currently showing first, so load into second and switch
        return { ...state, second: action.payload, current: 'second' };
      } else {
        // Currently showing second (or null), so load into first and switch
        return { ...state, first: action.payload, current: 'first' };
      }
    default:
      return state;
  }
}

export function useStreetViewReducer() {
  const [state, dispatch] = useReducer(
    streetViewReducer,
    initialStreetViewState
  );

  const isInitializedRef = useRef(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const { socket, status } = useSocketContext();

  useEffect(() => {
    if (!socket) {
      console.log('⏳ Waiting for socket connection...');
      return;
    }

    console.log('🎧 Setting up panorama event listeners, socket status:', status);

    const handlePanoramaUpdate = (data: {
      pano: string;
      heading: string;
      timestamp: string;
    }) => {
      console.log('📍 Panorama update received:', {
        pano: data.pano,
        heading: data.heading,
        timestamp: data.timestamp,
      });

      const details = {
        pano: data.pano,
        coordinates: null,
        heading: data.heading,
      };

      if (!isInitializedRef.current) {
        console.log('🎬 Initializing first view');
        dispatch({ type: 'INITIALIZE_VIEW', payload: details });
        isInitializedRef.current = true;
        setIsInitialized(true);
      } else {
        console.log('🔄 Updating to new panorama (will crossfade)');
        dispatch({ type: 'UPDATE_VIEW', payload: details });
      }
    };

    const handlePanoramaCoordinates = (data: {
      coordinates: { lat: number; lng: number };
      heading: string;
      timestamp: string;
    }) => {
      console.log('📍 Panorama coordinates received:', {
        lat: data.coordinates.lat,
        lng: data.coordinates.lng,
        heading: data.heading,
      });

      const details = {
        pano: null,
        coordinates: `${data.coordinates.lat},${data.coordinates.lng}`,
        heading: data.heading,
      };

      if (!isInitializedRef.current) {
        dispatch({ type: 'INITIALIZE_VIEW', payload: details });
        isInitializedRef.current = true;
        setIsInitialized(true);
      } else {
        dispatch({ type: 'UPDATE_VIEW', payload: details });
      }
    };

    socket.on('panorama_update', handlePanoramaUpdate);
    socket.on('panorama_coordinates', handlePanoramaCoordinates);

    console.log('✅ Panorama event listeners attached');

    // Fallback: If no panorama received after 5 seconds, initialize with default
    const fallbackTimer = setTimeout(() => {
      if (!isInitializedRef.current) {
        console.warn('⚠️ No panorama received from server, using fallback coordinates');
        const fallbackDetails = {
          pano: null,
          coordinates: '18.6048306,120.8551126',
          heading: '45',
        };
        dispatch({ type: 'INITIALIZE_VIEW', payload: fallbackDetails });
        isInitializedRef.current = true;
        setIsInitialized(true);
      }
    }, 5000);

    return () => {
      clearTimeout(fallbackTimer);
      socket.off('panorama_update', handlePanoramaUpdate);
      socket.off('panorama_coordinates', handlePanoramaCoordinates);
      console.log('🔇 Panorama event listeners removed');
    };
  }, [socket, status]);

  return { state, dispatch, isInitialized };
}
