import { useTimer } from '../hooks/useTimer';
import { useVoteResults } from '../hooks/useVoteResults';

interface Direction {
  pano: string;
  label: string;
  heading: number | null;
}

interface VoteCountsHUDProps {
  directions: Direction[];
  timerInfo: {
    startTime: number;
    durationMs: number;
    remainingMs: number;
    elapsedMs: number;
  } | null;
}

export default function VoteCountsHUD({ directions, timerInfo }: VoteCountsHUDProps) {
  const { timeRemaining, progress } = useTimer(timerInfo);
  const { results: voteResults } = useVoteResults();

  // Calculate total votes
  const totalVotes = Object.values(voteResults).reduce((sum, count) => sum + count, 0);

  // Calculate percentages for each direction
  const directionStats = directions.map((dir) => ({
    ...dir,
    count: voteResults[dir.pano] || 0,
    percentage: totalVotes > 0 ? ((voteResults[dir.pano] || 0) / totalVotes) * 100 : 0,
  }));

  return (
    <div className="absolute top-4 right-4 bg-gray-800/85 backdrop-blur-sm rounded-xl p-4 text-white min-w-[200px] shadow-lg">
      {/* Timer with circular progress */}
      <div className="flex items-center justify-between mb-4">
        <div className="text-sm font-medium">Vote Timer</div>
        <div className="relative w-12 h-12">
          <svg className="transform -rotate-90" viewBox="0 0 48 48">
            {/* Background circle */}
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="#374151"
              strokeWidth="4"
            />
            {/* Progress circle */}
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="#1ABC9C"
              strokeWidth="4"
              strokeDasharray={`${2 * Math.PI * 20}`}
              strokeDashoffset={`${2 * Math.PI * 20 * (1 - progress / 100)}`}
              strokeLinecap="round"
              style={{
                transition: 'stroke-dashoffset 0.1s linear',
              }}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center text-lg font-bold">
            {timeRemaining}
          </div>
        </div>
      </div>

      {/* Vote counts for each direction */}
      <div className="space-y-2">
        {directionStats.map((dir) => (
          <div key={dir.pano} className="space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">{dir.label}</span>
              <span className="text-gray-400">{dir.count}</span>
            </div>
            {/* Progress bar */}
            <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 to-teal-500 transition-all duration-300"
                style={{ width: `${dir.percentage}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Total votes */}
      {totalVotes > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-700 text-xs text-gray-400">
          Total votes: {totalVotes}
        </div>
      )}
    </div>
  );
}
