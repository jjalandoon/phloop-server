interface VoteTimerProps {
  timeRemaining: number;
  progress: number;
}

export default function VoteTimer({ timeRemaining, progress }: VoteTimerProps) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="fixed top-6 right-6 z-10 flex flex-col items-center">
      <div className="relative">
        <svg width="80" height="80" className="transform -rotate-90">
          {/* Background circle */}
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="rgba(244, 232, 193, 0.2)"
            strokeWidth="6"
          />
          {/* Progress circle */}
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="#F7931E"
            strokeWidth="6"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            strokeLinecap="round"
            className="transition-all duration-100"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-3xl font-bold text-golden-yellow">{timeRemaining}</span>
        </div>
      </div>
      <span className="text-warm-sand text-sm mt-2">Next cycle</span>
    </div>
  );
}
