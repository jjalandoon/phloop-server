import StreetView from './components/StreetView';
import ConnectionStatus from './components/ConnectionStatus';
import VoteFeedback from './components/VoteFeedback';
import SteeringWheel from './components/SteeringWheel';
import VoteHistoryMap from './components/VoteHistoryMap';
import LocationBanner from './components/LocationBanner';
import VoteCounterHUD from './components/VoteCounterHUD';
import { useVoting } from './hooks/useVoting';
import { useVoteResults } from './hooks/useVoteResults';
import './App.css';

function App() {
  const voting = useVoting();
  const { results: voteResults } = useVoteResults();

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {/* Background: StreetView */}
      <StreetView />

      {/* Top-Left: Connection Status */}
      <ConnectionStatus status={voting.connectionStatus} onReconnect={voting.reconnect} />

      {/* Top-Center: Location Banner */}
      <LocationBanner />

      {/* Top-Right: Vote Counter HUD */}
      <div className="absolute top-6 right-6 z-30">
        <VoteCounterHUD />
      </div>

      {/* Bottom-Left: Map Box */}
      <div className="absolute bottom-6 left-6 z-20">
        <VoteHistoryMap embedded />
      </div>

      {/* Bottom-Center: Steering Wheel */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20">
        <SteeringWheel
          directions={voting.directions}
          votedPano={voting.votedPano}
          onVote={voting.vote}
          canVote={voting.canVote}
          voteResults={voteResults}
        />
      </div>

      {/* Overlays: Vote Feedback */}
      {voting.feedback && (
        <VoteFeedback
          type={voting.feedback.type}
          message={voting.feedback.message}
        />
      )}
    </div>
  );
}

export default App;
