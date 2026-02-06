interface Direction {
  pano: string;
  label: string;
  heading: number | null;
}

interface CompactVotingPanelProps {
  directions: Direction[];
  votedPano: string | null;
  voteResults?: Record<string, number>;
  timeRemaining: number;
  progress: number;
}

export default function CompactVotingPanel({
  directions,
  votedPano,
  voteResults = {},
  timeRemaining,
  progress,
}: CompactVotingPanelProps) {
  // Calculate total votes
  const totalVotes = Object.values(voteResults).reduce((sum, count) => sum + count, 0);

  // Calculate progress ring
  const radius = 24;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="absolute top-6 right-6 z-40 bg-warm-sand/95 backdrop-blur-md rounded-2xl shadow-tropical border-2 border-tropical-teal/30 p-4 min-w-[280px] max-w-[320px]">
      {/* Header with Timer */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-bold text-gray-800 flex items-center gap-2">
          🗳️ Vote Status
        </h2>

        {/* Circular Timer */}
        <div className="relative">
          <svg width="56" height="56" className="transform -rotate-90">
            {/* Background circle */}
            <circle
              cx="28"
              cy="28"
              r={radius}
              fill="none"
              stroke="rgba(0, 119, 182, 0.2)"
              strokeWidth="4"
            />
            {/* Progress circle */}
            <circle
              cx="28"
              cy="28"
              r={radius}
              fill="none"
              stroke="#F7931E"
              strokeWidth="4"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="round"
              className="transition-all duration-100"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-xl font-bold text-sunset-orange">{timeRemaining}</span>
          </div>
        </div>
      </div>

      {/* Vote Options List */}
      <div className="space-y-2">
        {directions.length === 0 ? (
          <div className="text-xs text-gray-500 text-center py-4">
            Waiting for options...
          </div>
        ) : (
          directions.map((direction) => {
            const voteCount = voteResults[direction.pano] || 0;
            const percentage = totalVotes > 0 ? Math.round((voteCount / totalVotes) * 100) : 0;
            const isVoted = votedPano === direction.pano;

            return (
              <div
                key={direction.pano}
                className={`
                  relative p-2 rounded-lg transition-all
                  ${isVoted
                    ? 'bg-sunset-orange/20 border-2 border-sunset-orange'
                    : 'bg-white/50 border border-gray-200'
                  }
                `}
              >
                {/* Progress bar background */}
                {totalVotes > 0 && (
                  <div
                    className="absolute inset-0 bg-tropical-teal/10 rounded-lg transition-all duration-300"
                    style={{ width: `${percentage}%` }}
                  />
                )}

                {/* Content */}
                <div className="relative flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    {/* Arrow indicator */}
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      className="flex-shrink-0"
                      style={{ transform: `rotate(${direction.heading ?? 0}deg)` }}
                    >
                      <path
                        d="M12 4L12 20M12 4L8 8M12 4L16 8"
                        stroke={isVoted ? '#FF6B35' : '#0077B6'}
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>

                    <span className={`text-sm font-semibold truncate ${isVoted ? 'text-sunset-orange' : 'text-gray-700'}`}>
                      {direction.label}
                    </span>

                    {isVoted && (
                      <span className="text-xs">✓</span>
                    )}
                  </div>

                  {/* Vote count/percentage */}
                  {totalVotes > 0 && (
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <span className="text-xs font-bold text-tropical-teal">
                        {percentage}%
                      </span>
                      <span className="text-xs text-gray-500">
                        ({voteCount})
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Total votes footer */}
      {totalVotes > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-200 text-xs text-gray-600 text-center">
          Total votes: <span className="font-bold text-tropical-teal">{totalVotes}</span>
        </div>
      )}
    </div>
  );
}
