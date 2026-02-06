import { useCurrentPosition } from '../hooks/useCurrentPosition';
import { useCheckpoints } from '../hooks/useCheckpoints';
import { useLocationMetadata } from '../hooks/useLocationMetadata';

function calculateDistance(
  coord1: [number, number],
  coord2: [number, number]
): number {
  const [lng1, lat1] = coord1;
  const [lng2, lat2] = coord2;

  const R = 6371e3; // Earth radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lng2 - lng1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // Distance in meters
}

export default function RearviewMirrorDisplay() {
  const { currentPosition } = useCurrentPosition();
  const { nextCheckpoint } = useCheckpoints();
  const { currentLocationName } = useLocationMetadata();

  // Calculate distance to next checkpoint
  let distanceToNext: number | null = null;
  if (currentPosition && nextCheckpoint) {
    distanceToNext = calculateDistance(
      currentPosition.coordinates,
      nextCheckpoint.coordinates
    );
  }

  return (
    <div className="relative w-80 h-24">
      {/* Trapezoid mirror shape using clip-path */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-gray-800 to-gray-900 border-4 border-gray-400"
        style={{
          clipPath: 'polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)',
        }}
      >
        {/* Reflection gradient overlay */}
        <div
          className="absolute inset-0 bg-gradient-to-br from-white/10 to-transparent"
          style={{
            clipPath: 'polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)',
          }}
        />

        {/* Content */}
        <div className="relative h-full flex flex-col items-center justify-center text-white px-6">
          {/* Current location */}
          <div className="text-center">
            <div className="text-xs text-gray-400">Current Location</div>
            <div className="text-sm font-bold font-display">
              {currentLocationName || 'Unknown'}
            </div>
          </div>

          {/* Distance to checkpoint */}
          {nextCheckpoint && distanceToNext !== null && (
            <div className="text-center mt-1">
              <div className="text-xs text-teal-400">
                {nextCheckpoint.name} •{' '}
                {distanceToNext < 1000
                  ? `${Math.round(distanceToNext)}m`
                  : `${(distanceToNext / 1000).toFixed(1)}km`}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
