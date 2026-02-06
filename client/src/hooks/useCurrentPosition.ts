import { useEffect, useState, useRef } from 'react';
import { useSocketContext } from '../contexts/SocketContext';

interface Position {
  panoId: string;
  coordinates: [number, number]; // [lng, lat]
  heading: number;
  timestamp: string;
}

interface CurrentPositionUpdateData {
  panoId: string;
  coordinates: [number, number];
  heading: number;
  timestamp: string;
}

export function useCurrentPosition() {
  const { socket } = useSocketContext();
  const [currentPosition, setCurrentPosition] = useState<Position | null>(null);
  const [previousPosition, setPreviousPosition] = useState<Position | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const previousPositionTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isLoadingRef = useRef(isLoading);

  // Keep ref in sync with state
  useEffect(() => {
    isLoadingRef.current = isLoading;
  }, [isLoading]);

  useEffect(() => {
    if (!socket) return;

    // Handle current position updates
    const handlePositionUpdate = (data: CurrentPositionUpdateData) => {
      console.log('📍 Current position updated:', {
        panoId: data.panoId,
        coords: data.coordinates,
        heading: data.heading,
      });

      // Store current position as previous before updating
      setCurrentPosition((current) => {
        if (current) {
          setPreviousPosition(current);

          // Clear any existing timeout before setting a new one
          if (previousPositionTimeoutRef.current) {
            clearTimeout(previousPositionTimeoutRef.current);
          }

          // Clear previous position after animation completes (1.5s)
          previousPositionTimeoutRef.current = setTimeout(() => {
            setPreviousPosition(null);
          }, 1500);
        }

        setIsLoading(false);

        return {
          panoId: data.panoId,
          coordinates: data.coordinates,
          heading: data.heading,
          timestamp: data.timestamp,
        };
      });
    };

    // Attach event listener
    socket.on('current_position_update', handlePositionUpdate);

    // Timeout: If no position received after 3 seconds, mark as loaded
    const initialLoadTimeout = setTimeout(() => {
      if (isLoadingRef.current) {
        console.log('📍 No initial position received');
        setIsLoading(false);
      }
    }, 3000);

    // Cleanup
    return () => {
      clearTimeout(initialLoadTimeout);
      if (previousPositionTimeoutRef.current) {
        clearTimeout(previousPositionTimeoutRef.current);
      }
      socket.off('current_position_update', handlePositionUpdate);
    };
  }, [socket]);

  return {
    currentPosition,
    previousPosition,
    isLoading,
  };
}
