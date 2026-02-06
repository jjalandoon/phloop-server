import Card from './retroui/Card';
import { Badge } from './retroui/Badge';
import { useVoteResults } from '../hooks/useVoteResults';
import { useVoting } from '../hooks/useVoting';
import { useTimer } from '../hooks/useTimer';

export default function VoteCounterHUD() {
  const { results, totalVotes } = useVoteResults();
  const { directions, timerInfo } = useVoting();
  const { timeRemaining: remainingSeconds, progress } = useTimer(timerInfo);

  return (
    <div className="flex flex-col items-end gap-2">
      {/* Timer */}
      <Card className="flex items-center gap-3 px-4 py-3">
        <div className="relative w-10 h-10">
          <svg className="w-10 h-10 -rotate-90" viewBox="0 0 36 36">
            <circle
              cx="18" cy="18" r="15"
              fill="none"
              stroke="rgba(255,255,255,0.15)"
              strokeWidth="3"
            />
            <circle
              cx="18" cy="18" r="15"
              fill="none"
              stroke="#FF6B35"
              strokeWidth="3"
              strokeLinecap="butt"
              strokeDasharray={`${progress * 0.942} 94.2`}
              className="transition-all duration-200"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-sm font-bold text-white">{remainingSeconds}</span>
          </div>
        </div>
        <span className="text-white/70 text-sm font-bold uppercase tracking-wider">sec</span>
      </Card>

      {/* Vote counts */}
      <Card className="min-w-[160px]">
        <div className="flex items-center justify-between px-4 pt-3 pb-2 border-b border-white/20">
          <span className="text-xs uppercase tracking-wider text-white/50 font-semibold">Votes</span>
          <Badge variant="solid" className="bg-[#0077B6] border-black text-white text-xs px-2 py-0.5">
            {totalVotes}
          </Badge>
        </div>
        <div className="p-3 flex flex-col gap-2">
          {directions.length > 0 ? (
            directions.map((direction) => {
              const count = results[direction.pano] || 0;
              const percentage = totalVotes > 0 ? (count / totalVotes) * 100 : 0;

              return (
                <div key={direction.pano} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-white/80 truncate max-w-[90px]">
                      {direction.label}
                    </span>
                    <Badge variant="solid" className="bg-[#0077B6] border-black text-white text-xs px-2 py-0.5">
                      {count}
                    </Badge>
                  </div>
                  {/* Retro progress bar — no rounding */}
                  <div className="h-1.5 bg-white/10">
                    <div
                      className="h-full bg-[#FF6B35] transition-all duration-300"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })
          ) : (
            <span className="text-sm text-white/40 italic">Waiting...</span>
          )}
        </div>
      </Card>
    </div>
  );
}
