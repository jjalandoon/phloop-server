import { useState } from 'react';
// import { useSocketContext } from '../contexts/SocketContext';

interface LocationMetadata {
  currentLocationName: string | null;
  currentRegion: string | null;
}

// NOTE: This hook is ready for when the server implements 'location_metadata' event
// For now, it returns null values until the server-side implementation is complete
export function useLocationMetadata() {
  const [metadata] = useState<LocationMetadata>({
    currentLocationName: null,
    currentRegion: null,
  });
  // const { socket } = useSocketContext();

  // TODO: Uncomment when server implements 'location_metadata' event
  // useEffect(() => {
  //   if (!socket) return;

  //   const handleLocationMetadata = (data: { name: string; region: string }) => {
  //     setMetadata({
  //       currentLocationName: data.name,
  //       currentRegion: data.region,
  //     });
  //   };

  //   socket.on('location_metadata', handleLocationMetadata);

  //   return () => {
  //     socket.off('location_metadata', handleLocationMetadata);
  //   };
  // }, [socket]);

  return metadata;
}
