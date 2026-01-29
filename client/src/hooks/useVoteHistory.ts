import { useEffect, useState } from 'react';
import { useSocketContext } from '../contexts/SocketContext';
import type {
  VoteHistoryFeature,
  VoteHistoryFeatureCollection,
} from '../types/geojson';

export function useVoteHistory() {
  const { socket } = useSocketContext();
  const [history, setHistory] = useState<VoteHistoryFeatureCollection>({
    type: 'FeatureCollection',
    features: [],
  });
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!socket) return;

    // Handle initial history load
    const handleInitialHistory = (data: VoteHistoryFeatureCollection) => {
      console.log('📍 Received initial vote history:', data.features.length, 'segments');
      setHistory(data);
      setIsLoading(false);
    };

    // Handle real-time updates
    const handleVoteHistoryUpdate = (feature: VoteHistoryFeature) => {
      console.log('📍 New vote segment:', feature.properties);
      setHistory((prev) => ({
        type: 'FeatureCollection',
        features: [...prev.features, feature],
      }));
    };

    // Attach event listeners
    socket.on('initial_history', handleInitialHistory);
    socket.on('vote_history_update', handleVoteHistoryUpdate);

    // Timeout: If no initial_history received after 3 seconds, assume MongoDB is not configured
    const timeout = setTimeout(() => {
      if (isLoading) {
        console.log('📍 No initial vote history received (MongoDB may not be configured)');
        setIsLoading(false);
      }
    }, 3000);

    // Cleanup
    return () => {
      clearTimeout(timeout);
      socket.off('initial_history', handleInitialHistory);
      socket.off('vote_history_update', handleVoteHistoryUpdate);
    };
  }, [socket, isLoading]);

  return {
    history,
    isLoading,
  };
}
