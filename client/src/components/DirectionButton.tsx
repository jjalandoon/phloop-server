interface DirectionButtonProps {
  direction: {
    pano: string;
    label: string;
    heading: number | null;
  };
  isVoted: boolean;
  disabled: boolean;
  onVote: (pano: string) => void;
}

export default function DirectionButton({ direction, isVoted, disabled, onVote }: DirectionButtonProps) {
  // Use heading for rotation, default to 0 if null
  const rotation = direction.heading ?? 0;

  return (
    <button
      onClick={() => onVote(direction.pano)}
      disabled={disabled}
      className={`
        relative flex flex-col items-center justify-center gap-2
        w-20 h-20 rounded-full
        transition-all duration-300 transform
        ${isVoted
          ? 'bg-gradient-to-br from-sunset-orange to-golden-yellow text-white shadow-tropical border-2 border-sunset-orange scale-110'
          : 'bg-warm-sand/90 text-ocean-blue border-3 border-tropical-teal hover:bg-tropical-teal/50 hover:text-white hover:scale-110'
        }
        ${disabled && !isVoted ? 'opacity-50 cursor-not-allowed' : 'hover:shadow-xl animate-bounce-gentle'}
      `}
    >
      {/* Arrow SVG that rotates based on heading */}
      <svg
        width="32"
        height="32"
        viewBox="0 0 24 24"
        fill="none"
        className="transition-transform duration-300"
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        <path
          d="M12 4L12 20M12 4L8 8M12 4L16 8"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      {/* Label below arrow */}
      <span className="text-xs font-medium absolute -bottom-6 whitespace-nowrap">
        {direction.label}
      </span>
    </button>
  );
}
