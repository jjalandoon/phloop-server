import VoteHistoryMap from './VoteHistoryMap';

interface DashboardMapPanelProps {
  nextCheckpointName?: string;
  distanceToCheckpoint?: number;
}

export default function DashboardMapPanel({
  nextCheckpointName,
  distanceToCheckpoint,
}: DashboardMapPanelProps) {
  return (
    <div className="relative w-full h-full">
      {/* Screen bezel with glowing border */}
      <div className="absolute inset-0 rounded-2xl overflow-hidden border-4 border-teal-500 shadow-glow-teal">
        {/* Map content */}
        <VoteHistoryMap embedded={true} />
      </div>

      {/* Info overlay - Next checkpoint */}
      {nextCheckpointName && (
        <div className="absolute bottom-4 left-4 right-4 bg-gray-900/90 backdrop-blur-sm rounded-lg px-4 py-2 text-white">
          <div className="text-xs text-gray-400">Next Checkpoint</div>
          <div className="text-sm font-bold">{nextCheckpointName}</div>
          {distanceToCheckpoint !== undefined && (
            <div className="text-xs text-teal-400">
              {distanceToCheckpoint < 1000
                ? `${Math.round(distanceToCheckpoint)}m`
                : `${(distanceToCheckpoint / 1000).toFixed(1)}km`}
            </div>
          )}
        </div>
      )}

      {/* Decorative screws in corners */}
      <div className="absolute top-2 left-2 w-3 h-3 rounded-full bg-gray-700 border border-gray-600" />
      <div className="absolute top-2 right-2 w-3 h-3 rounded-full bg-gray-700 border border-gray-600" />
      <div className="absolute bottom-2 left-2 w-3 h-3 rounded-full bg-gray-700 border border-gray-600" />
      <div className="absolute bottom-2 right-2 w-3 h-3 rounded-full bg-gray-700 border border-gray-600" />
    </div>
  );
}
