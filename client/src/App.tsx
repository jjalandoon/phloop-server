import { useState } from 'react';
import StreetView from './components/StreetView';
import VotingPanel from './components/VotingPanel';
import VoteHistoryMap from './components/VoteHistoryMap';
import { useVoteHistory } from './hooks/useVoteHistory';
import { useCheckpoints } from './hooks/useCheckpoints';
import { useCurrentPosition } from './hooks/useCurrentPosition';
import './App.css';

function App() {
  const { history } = useVoteHistory();
  const { checkpoints, completedIds, nextCheckpoint } = useCheckpoints();
  const { currentPosition } = useCurrentPosition();
  const [showCheckpoints, setShowCheckpoints] = useState(true);

  return (
    <div className="relative w-screen h-screen overflow-hidden">
      {/* Full Screen Background: Map, StreetView, Voting */}
      <div className="absolute inset-0">
        <StreetView />
        <VotingPanel />
        <VoteHistoryMap />
      </div>

      {/* Floating Header */}
      <header className="absolute top-6 left-6 z-40">
        <div className="bg-gradient-to-r from-orange-500 to-amber-500 text-white px-6 py-3 rounded-2xl shadow-2xl backdrop-blur-sm">
          <div className="flex items-center gap-3">
            <div className="text-2xl">🇵🇭</div>
            <div>
              <h1 className="text-xl font-bold">PH Loop</h1>
              <p className="text-xs text-orange-100">Explore the Philippines</p>
            </div>
          </div>
        </div>
      </header>

      {/* Floating Journey Stats */}
      <div className="absolute top-6 right-6 z-40 bg-white/90 backdrop-blur-md rounded-2xl shadow-2xl p-4 min-w-[200px]">
        <h2 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
          🗺️ Journey
        </h2>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between items-center">
            <span className="text-gray-600">Votes:</span>
            <span className="font-bold text-orange-600">{history.features.length}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-gray-600">Progress:</span>
            <span className="font-bold text-blue-600">
              {completedIds.size}/{checkpoints.features.length}
            </span>
          </div>
        </div>
      </div>

      {/* Floating Next Checkpoint */}
      {nextCheckpoint && (
        <div className="absolute bottom-6 left-6 z-40 bg-gradient-to-br from-orange-400 to-red-500 text-white px-6 py-4 rounded-2xl shadow-2xl backdrop-blur-sm max-w-xs">
          <div className="text-xs font-semibold text-orange-100 mb-1">🎯 Next Stop</div>
          <div className="text-3xl font-bold mb-1">#{nextCheckpoint.order}</div>
          <div className="text-lg font-semibold">{nextCheckpoint.name}</div>
        </div>
      )}

      {/* Floating Checkpoints List (Collapsible) */}
      <div className="absolute bottom-6 right-6 z-40">
        <button
          onClick={() => setShowCheckpoints(!showCheckpoints)}
          className="mb-3 w-full bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-xl shadow-lg transition-all"
        >
          {showCheckpoints ? '⬇ Hide Landmarks' : '⬆ Show Landmarks'}
        </button>

        {showCheckpoints && (
          <div className="bg-white/95 backdrop-blur-md rounded-2xl shadow-2xl p-4 max-w-sm max-h-96 overflow-y-auto">
            <h3 className="text-sm font-bold text-gray-800 mb-3 flex items-center gap-2">
              🏝️ Philippine Landmarks
            </h3>
            {checkpoints.features.length === 0 ? (
              <div className="text-xs text-gray-500 text-center py-4">
                No checkpoints loaded
              </div>
            ) : (
              <div className="space-y-2">
                {checkpoints.features
                  .sort((a, b) => a.properties.order - b.properties.order)
                  .map((feature) => {
                    const isCompleted = completedIds.has(feature.properties.order);
                    const isNext = nextCheckpoint?.order === feature.properties.order;

                    return (
                      <div
                        key={feature.properties.order}
                        className={`
                          p-2 rounded-lg transition-all text-xs
                          ${isNext ? 'bg-orange-100 border-2 border-orange-400' :
                            isCompleted ? 'bg-gray-100 opacity-60' :
                            'bg-blue-50 hover:bg-blue-100'}
                        `}
                      >
                        <div className="flex items-center gap-2">
                          <div className={`
                            w-6 h-6 rounded-full flex items-center justify-center font-bold text-xs
                            ${isCompleted ? 'bg-gray-400 text-white' :
                              isNext ? 'bg-orange-500 text-white' :
                              'bg-blue-500 text-white'}
                          `}>
                            {feature.properties.order}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className={`font-semibold truncate ${isCompleted ? 'line-through text-gray-500' : 'text-gray-800'}`}>
                              {feature.properties.name}
                            </div>
                            {feature.properties.region && (
                              <div className="text-xs text-gray-500 truncate">
                                {feature.properties.region}
                              </div>
                            )}
                          </div>
                          {isCompleted && <span>✓</span>}
                          {isNext && <span className="animate-pulse">→</span>}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Floating Current Position (if available) */}
      {currentPosition && (
        <div className="absolute top-32 right-6 z-40 bg-black/80 backdrop-blur-md text-white px-3 py-2 rounded-xl shadow-lg text-xs font-mono">
          📍 {currentPosition.coordinates[1].toFixed(4)}°N, {currentPosition.coordinates[0].toFixed(4)}°E
        </div>
      )}
    </div>
  );
}

export default App;
