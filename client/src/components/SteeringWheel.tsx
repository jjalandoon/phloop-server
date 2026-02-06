import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Button } from './retroui/Button';
import { Badge } from './retroui/Badge';
import drivingWheel from '../assets/driving-wheel.png';

interface Direction {
  pano: string;
  label: string;
  heading: number | null;
}

interface SteeringWheelProps {
  directions: Direction[];
  votedPano: string | null;
  onVote: (pano: string) => void;
  canVote: boolean;
  voteResults?: Record<string, number>;
}

export default function SteeringWheel({
  directions,
  votedPano,
  onVote,
  canVote,
  voteResults = {},
}: SteeringWheelProps) {
  // Track cumulative rotation for shortest-path animation
  const [currentRotation, setCurrentRotation] = useState(0);

  // Find the winning direction (most votes)
  const winningDirection = directions.reduce((winner, dir) => {
    const dirVotes = voteResults[dir.pano] || 0;
    const winnerVotes = voteResults[winner.pano] || 0;
    return dirVotes > winnerVotes ? dir : winner;
  }, directions[0]);

  // Determine target angle: winning direction's heading, or 0 (north) if no votes yet
  const totalVotes = Object.values(voteResults).reduce((sum, count) => sum + count, 0);
  const targetAngle = totalVotes > 0 ? (winningDirection?.heading || 0) : 0;

  // Calculate shortest path rotation
  useEffect(() => {
    // Calculate the difference between target and current rotation (normalized to 0-360)
    const currentNormalized = ((currentRotation % 360) + 360) % 360;
    let delta = targetAngle - currentNormalized;

    // Normalize delta to [-180, 180] for shortest path
    if (delta > 180) {
      delta -= 360;
    } else if (delta < -180) {
      delta += 360;
    }

    // Apply the shortest-path delta to cumulative rotation
    setCurrentRotation(currentRotation + delta);
  }, [targetAngle]);

  return (
    <div className="relative w-80 h-80 flex items-center justify-center">
      {/* Steering Wheel Image */}
      <img
        src={drivingWheel}
        alt="Steering Wheel"
        className="w-64 h-64 object-contain steering-wheel-img"
        style={{
          transform: `rotate(${currentRotation}deg)`,
          transition: 'transform 0.6s cubic-bezier(0.68, -0.55, 0.27, 1.55)',
        }}
      />

      {/* Direction buttons */}
      {directions.map((direction) => {
        const angle = direction.heading || 0;
        const isActive = votedPano === direction.pano;
        const isDisabled = !canVote || (votedPano !== null && votedPano !== direction.pano);
        const voteCount = voteResults[direction.pano] || 0;

        const radius = 175;
        const radians = (angle * Math.PI) / 180;
        const x = Math.sin(radians) * radius;
        const y = -Math.cos(radians) * radius;

        return (
          <div
            key={direction.pano}
            className="absolute flex flex-col items-center"
            style={{
              left: `calc(50% + ${x}px)`,
              top: `calc(50% + ${y}px)`,
              transform: 'translate(-50%, -50%)',
            }}
          >
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onVote(direction.pano)}
                disabled={isDisabled}
                className={cn(
                  'w-24 h-24 p-0 hover:bg-transparent active:bg-transparent',
                  isActive ? 'text-[#FF6B35] hover:text-[#FF6B35]' : 'text-white hover:text-white',
                  isDisabled && 'opacity-40 cursor-not-allowed'
                )}
                title={`${direction.label}${direction.heading !== null ? ` (${direction.heading}°)` : ''}`}
              >
                {/* Chevron — only the SVG rotates, button stays square */}
                <svg
                  width="96"
                  height="96"
                  viewBox="0 0 24 24"
                  fill="none"
                  style={{
                    transform: `rotate(${angle}deg)`,
                    filter: 'drop-shadow(0 0 1px black) drop-shadow(0 0 1px black) drop-shadow(0 0 1px black)'
                  }}
                >
                  <path
                    d="M6 15L12 9L18 15"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </Button>

              {/* Vote count badge */}
              {voteCount > 0 && (
                <Badge
                  variant="solid"
                  size="sm"
                  className="absolute -top-2 -right-2 bg-[#0077B6] border-black text-white w-5 h-5 flex items-center justify-center p-0 text-xs"
                >
                  {voteCount}
                </Badge>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
