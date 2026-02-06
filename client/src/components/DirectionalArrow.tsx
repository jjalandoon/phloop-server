interface DirectionalArrowProps {
  label: string;
  heading: number | null;
  isActive: boolean;
  isDisabled: boolean;
  voteCount?: number;
  onClick: () => void;
  angle: number; // Polar angle for positioning (0 = top, 90 = right, etc.)
}

export default function DirectionalArrow({
  label,
  heading,
  isActive,
  isDisabled,
  voteCount = 0,
  onClick,
  angle,
}: DirectionalArrowProps) {
  // Calculate position around the wheel (radius from center)
  const radius = 140; // Distance from wheel center
  const radians = (angle * Math.PI) / 180; // Convert heading to radians (0° = North/Up)
  const x = Math.sin(radians) * radius;
  const y = -Math.cos(radians) * radius; // Negative because y increases downward in CSS

  // Determine state classes
  const stateClass = isActive
    ? 'arrow-active'
    : isDisabled
    ? 'arrow-disabled'
    : 'arrow-inactive';

  return (
    <div
      className={`absolute ${stateClass}`}
      style={{
        left: `calc(50% + ${x}px)`,
        top: `calc(50% + ${y}px)`,
        transform: 'translate(-50%, -50%)',
      }}
    >
      <button
        onClick={onClick}
        disabled={isDisabled}
        className="relative focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
        title={`${label} ${heading !== null ? `(${heading}°)` : ''}`}
      >
        {/* Arrow SVG pointing in the direction */}
        <svg
          width="60"
          height="60"
          viewBox="0 0 60 60"
          className="arrow-svg"
          style={{ transform: `rotate(${angle}deg)` }}
        >
          <path
            d="M30 5 L45 25 L37 25 L37 45 L23 45 L23 25 L15 25 Z"
            className="arrow-path"
            strokeWidth="3"
          />
        </svg>

        {/* Vote count badge */}
        {voteCount > 0 && (
          <div className="absolute -top-1 -right-1 bg-vote-count-bg text-white rounded-full w-7 h-7 flex items-center justify-center text-xs font-bold shadow-md">
            {voteCount}
          </div>
        )}

        {/* Label */}
        <div className="absolute top-full mt-1 left-1/2 transform -translate-x-1/2 text-xs font-semibold whitespace-nowrap text-white drop-shadow-md">
          {label}
        </div>
      </button>
    </div>
  );
}
