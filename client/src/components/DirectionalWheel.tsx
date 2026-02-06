import DirectionButton from './DirectionButton';
import { CompassRose } from './CompassRose';

interface Direction {
  pano: string;
  label: string;
  heading: number | null;
}

interface DirectionalWheelProps {
  directions: Direction[];
  votedPano: string | null;
  canVote: boolean;
  onVote: (pano: string) => void;
  wheelRadius?: number;
}

export default function DirectionalWheel({
  directions,
  votedPano,
  canVote,
  onVote,
  wheelRadius = 120,
}: DirectionalWheelProps) {
  // Calculate button positions based on heading angles
  const getButtonPosition = (heading: number | null, index: number) => {
    // Use heading if available, otherwise distribute evenly
    const angle = heading !== null
      ? heading - 90 // Start from top (0° = up, 90° = right, etc.)
      : (360 / directions.length) * index - 90;

    const angleRad = (angle * Math.PI) / 180;
    const x = wheelRadius * Math.cos(angleRad);
    const y = wheelRadius * Math.sin(angleRad);

    return { x, y };
  };

  return (
    <div className="relative flex items-center justify-center" style={{ minHeight: `${wheelRadius * 2 + 120}px` }}>
      {/* CompassRose at center */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
        <CompassRose className="w-20 h-20 opacity-60" />
      </div>

      {/* Direction buttons positioned in wheel */}
      {directions.map((direction, index) => {
        const pos = getButtonPosition(direction.heading, index);

        return (
          <div
            key={direction.pano}
            className="absolute transition-all duration-500 ease-out"
            style={{
              left: '50%',
              top: '50%',
              transform: `translate(calc(-50% + ${pos.x}px), calc(-50% + ${pos.y}px))`,
            }}
          >
            <DirectionButton
              direction={direction}
              isVoted={votedPano === direction.pano}
              disabled={!canVote}
              onVote={onVote}
            />
          </div>
        );
      })}
    </div>
  );
}
