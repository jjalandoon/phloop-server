import Card from './retroui/Card';
import { useCheckpoints } from '../hooks/useCheckpoints';
import { useCurrentPosition } from '../hooks/useCurrentPosition';

export default function LocationBanner() {
  const { nextCheckpoint } = useCheckpoints();
  const { currentPosition } = useCurrentPosition();

  const formatCoords = (coords: [number, number] | undefined) => {
    if (!coords) return null;
    const [lng, lat] = coords;
    return `${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E`;
  };

  const coordsDisplay = formatCoords(currentPosition?.coordinates);

  return (
    <div className="absolute top-6 left-1/2 -translate-x-1/2 z-30">
      <Card className="min-w-[240px]">
        <div className="px-6 py-4 text-center">
          <p className="text-xs uppercase tracking-widest text-white/50 font-semibold">
            {nextCheckpoint ? 'Next Destination' : 'Exploring'}
          </p>
          <h1 className="text-2xl font-bold text-white mt-1">
            {nextCheckpoint ? nextCheckpoint.name : 'Philippines'}
          </h1>
          {coordsDisplay && (
            <p className="font-mono text-xs text-white/50 mt-2">{coordsDisplay}</p>
          )}
        </div>
      </Card>
    </div>
  );
}
