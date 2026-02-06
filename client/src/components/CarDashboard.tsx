import SteeringWheel from './SteeringWheel';
import DashboardMapPanel from './DashboardMapPanel';
import RearviewMirrorDisplay from './RearviewMirrorDisplay';
import type { ViewMode } from '../hooks/useViewMode';
import { useCheckpoints } from '../hooks/useCheckpoints';

interface Direction {
  pano: string;
  label: string;
  heading: number | null;
}

interface CarDashboardProps {
  directions: Direction[];
  votedPano: string | null;
  onVote: (pano: string) => void;
  canVote: boolean;
  viewMode: ViewMode;
  voteResults?: Record<string, number>;
}

export default function CarDashboard({
  directions,
  votedPano,
  onVote,
  canVote,
  viewMode,
  voteResults,
}: CarDashboardProps) {
  const { nextCheckpoint } = useCheckpoints();

  // Distance calculation happens in child components
  const distanceToCheckpoint: number | undefined = undefined;

  return (
    <div
      className={`left-0 right-0 transition-all duration-500 ease-in-out overflow-hidden z-20 ${
        viewMode === 'windshield'
          ? 'bottom-0 h-[45%] bg-dashboard-bg'
          : 'top-0 bottom-0 bg-dashboard-bg'
      }`}
      style={{
        position: 'absolute',
        ...(viewMode === 'windshield' ? { bottom: 0, height: '45%' } : { top: 0, bottom: 0 })
      }}
    >
      {/* Gradient fade at top edge (windshield mode only) */}
      {viewMode === 'windshield' && (
        <div className="absolute top-0 left-0 right-0 h-12 bg-gradient-to-b from-transparent via-dashboard-bg/50 to-dashboard-bg z-10 pointer-events-none" />
      )}

      {/* Dashboard content */}
      <div className="relative h-full flex flex-col items-center justify-center py-6">
        {viewMode === 'interior' && (
          /* Rearview Mirror - only in interior mode, top center */
          <div className="absolute top-8 left-1/2 transform -translate-x-1/2 z-10">
            <RearviewMirrorDisplay />
          </div>
        )}

        {/* Main dashboard layout */}
        <div className="flex items-center justify-center gap-6 w-full max-w-7xl px-8">
          {/* Left: Steering Wheel */}
          <div className="flex-shrink-0">
            <SteeringWheel
              directions={directions}
              votedPano={votedPano}
              onVote={onVote}
              canVote={canVote}
              voteResults={voteResults}
            />
          </div>

          {/* Center: Map Panel */}
          <div className="flex-grow h-72 max-w-lg">
            <DashboardMapPanel
              nextCheckpointName={nextCheckpoint?.name}
              distanceToCheckpoint={distanceToCheckpoint}
            />
          </div>

          {/* Right: Rearview Mirror (windshield mode only) */}
          {viewMode === 'windshield' && (
            <div className="flex-shrink-0 flex items-center">
              <RearviewMirrorDisplay />
            </div>
          )}
        </div>
      </div>

      {/* Texture overlay */}
      <div className="absolute inset-0 pointer-events-none bg-canvas-grain" />
    </div>
  );
}
