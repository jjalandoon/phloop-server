import StreetView from './components/StreetView';
import VotingPanel from './components/VotingPanel';
import VoteHistoryMap from './components/VoteHistoryMap';
import './App.css';

function App() {
  return (
    <div className="relative w-screen h-screen overflow-hidden bg-tropical-night">
      <StreetView />
      <VotingPanel />
      <VoteHistoryMap />
    </div>
  );
}

export default App;
