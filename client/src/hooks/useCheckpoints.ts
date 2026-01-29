import { useEffect, useState } from 'react';
import { useSocketContext } from '../contexts/SocketContext';
import type { GeoJSONFeatureCollection, GeoJSONPoint } from '../types/geojson';

interface CheckpointProperties {
  name: string;
  description?: string;
  order: number;
  panoId?: string;
  region?: string;
  metadata?: Record<string, unknown>;
}

interface NextCheckpoint {
  name: string;
  order: number;
  coordinates: [number, number];
}

interface CheckpointsListData {
  checkpoints: GeoJSONFeatureCollection<CheckpointProperties>;
  completedIds: number[];
  nextCheckpoint: NextCheckpoint | null;
}

interface CheckpointReachedData {
  checkpointId: string;
  order: number;
  name: string;
  timestamp: string;
  distance: number;
}

export function useCheckpoints() {
  const { socket } = useSocketContext();
  const [checkpoints, setCheckpoints] = useState<GeoJSONFeatureCollection<CheckpointProperties>>({
    type: 'FeatureCollection',
    features: [],
  });
  const [completedIds, setCompletedIds] = useState<Set<number>>(new Set());
  const [nextCheckpoint, setNextCheckpoint] = useState<NextCheckpoint | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!socket) return;

    // Handle initial checkpoints list
    const handleCheckpointsList = (data: CheckpointsListData) => {
      console.log('📍 Received checkpoints list:', data.checkpoints.features.length, 'checkpoints');
      setCheckpoints(data.checkpoints);
      setCompletedIds(new Set(data.completedIds));
      setNextCheckpoint(data.nextCheckpoint);
      setIsLoading(false);
    };

    // Handle checkpoint reached
    const handleCheckpointReached = (data: CheckpointReachedData) => {
      console.log(`🎯 Checkpoint ${data.order} "${data.name}" reached! Distance: ${data.distance.toFixed(2)}m`);

      setCompletedIds((prev) => {
        const newSet = new Set(prev);
        newSet.add(data.order);
        return newSet;
      });

      // Update next checkpoint (find first uncompleted checkpoint)
      setCheckpoints((currentCheckpoints) => {
        const uncompletedCheckpoint = currentCheckpoints.features
          .filter((feature) => !completedIds.has(feature.properties.order) && feature.properties.order !== data.order)
          .sort((a, b) => a.properties.order - b.properties.order)[0];

        if (uncompletedCheckpoint) {
          setNextCheckpoint({
            name: uncompletedCheckpoint.properties.name,
            order: uncompletedCheckpoint.properties.order,
            coordinates: (uncompletedCheckpoint.geometry as GeoJSONPoint).coordinates as [number, number],
          });
        } else {
          setNextCheckpoint(null); // All checkpoints completed!
        }

        return currentCheckpoints;
      });
    };

    // Attach event listeners
    socket.on('checkpoints_list', handleCheckpointsList);
    socket.on('checkpoint_reached', handleCheckpointReached);

    // Timeout: If no checkpoints received after 3 seconds, assume system is not configured
    const timeout = setTimeout(() => {
      if (isLoading) {
        console.log('📍 No checkpoints received (checkpoint system may not be configured)');
        setIsLoading(false);
      }
    }, 3000);

    // Cleanup
    return () => {
      clearTimeout(timeout);
      socket.off('checkpoints_list', handleCheckpointsList);
      socket.off('checkpoint_reached', handleCheckpointReached);
    };
  }, [socket, isLoading, completedIds]);

  return {
    checkpoints,
    completedIds,
    nextCheckpoint,
    isLoading,
  };
}
