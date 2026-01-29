import { useEffect, useState } from 'react';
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

          // Clear previous position after animation completes (1.5s)
          setTimeout(() => {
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
    const timeout = setTimeout(() => {
      if (isLoading) {
        console.log('📍 No initial position received');
        setIsLoading(false);
      }
    }, 3000);

    // Cleanup
    return () => {
      clearTimeout(timeout);
      socket.off('current_position_update', handlePositionUpdate);
    };
  }, [socket, isLoading]);

  return {
    currentPosition,
    previousPosition,
    isLoading,
  };
}
