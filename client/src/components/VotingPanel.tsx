import { useVoting } from '../hooks/useVoting';
import { useTimer } from '../hooks/useTimer';
import DirectionButton from './DirectionButton';
import ConnectionStatus from './ConnectionStatus';
import VoteFeedback from './VoteFeedback';
import VoteTimer from './VoteTimer';

export default function VotingPanel() {
  const voting = useVoting();
  const { timeRemaining, progress } = useTimer(voting.timerInfo);

  return (
    <>
      <ConnectionStatus status={voting.connectionStatus} onReconnect={voting.reconnect} />

      <VoteTimer timeRemaining={timeRemaining} progress={progress} />

      <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 z-10 px-8 py-8 pb-12 rounded-3xl bg-tropical-night/80 backdrop-blur-md border-2 border-tropical-teal/50 shadow-2xl">
        <div className="flex flex-col items-center gap-4">
          <span className="text-golden-yellow font-semibold text-center">
            Choose direction:
          </span>
          <div className="flex gap-6 items-center">
            {voting.directions.map((direction) => (
              <DirectionButton
                key={direction.pano}
                direction={direction}
                isVoted={voting.votedPano === direction.pano}
                disabled={!voting.canVote}
                onVote={voting.vote}
              />
            ))}
          </div>
        </div>
      </div>

      {voting.feedback && (
        <VoteFeedback
          type={voting.feedback.type}
          message={voting.feedback.message}
        />
      )}
    </>
  );
}
