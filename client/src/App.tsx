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
  const [showStats, setShowStats] = useState(true);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-gradient-to-br from-orange-50 via-amber-50 to-yellow-50">
      {/* Tropical Header */}
      <header className="absolute top-0 left-0 right-0 z-30 bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 text-white shadow-lg">
        <div className="px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="text-3xl">🇵🇭</div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">PH Loop</h1>
              <p className="text-sm text-orange-100">Explore the Philippines Together</p>
            </div>
          </div>
          <button
            onClick={() => setShowStats(!showStats)}
            className="px-4 py-2 bg-white/20 hover:bg-white/30 backdrop-blur-sm rounded-lg transition-all"
          >
            {showStats ? '← Hide Stats' : 'Show Stats →'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="absolute top-[88px] left-0 right-0 bottom-0 flex">
        {/* Map Container */}
        <div className="flex-1 relative">
          <StreetView />
          <VotingPanel />
          <VoteHistoryMap />
        </div>

        {/* Tropical Stats Sidebar */}
        {showStats && (
          <aside className="w-80 bg-gradient-to-b from-blue-500 via-blue-600 to-indigo-600 text-white shadow-2xl overflow-y-auto">
            <div className="p-6 space-y-6">
              {/* Journey Stats */}
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                <h2 className="text-xl font-bold mb-3 flex items-center gap-2">
                  🗺️ Journey Progress
                </h2>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between items-center">
                    <span className="text-blue-100">Votes Cast:</span>
                    <span className="font-bold text-lg">{history.features.length}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-blue-100">Checkpoints:</span>
                    <span className="font-bold text-lg">
                      {completedIds.size} / {checkpoints.features.length}
                    </span>
                  </div>
                  {currentPosition && (
                    <div className="mt-3 pt-3 border-t border-white/20">
                      <div className="text-blue-100 text-xs mb-1">Current Location</div>
                      <div className="font-mono text-xs bg-black/20 rounded px-2 py-1">
                        {currentPosition.coordinates[1].toFixed(4)}°N,{' '}
                        {currentPosition.coordinates[0].toFixed(4)}°E
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Next Checkpoint */}
              {nextCheckpoint && (
                <div className="bg-gradient-to-br from-orange-400 to-red-500 rounded-xl p-4 shadow-lg">
                  <h3 className="text-sm font-semibold mb-2 text-orange-100">
                    🎯 Next Destination
                  </h3>
                  <div className="text-2xl font-bold mb-1">
                    #{nextCheckpoint.order}
                  </div>
                  <div className="text-lg font-semibold">
                    {nextCheckpoint.name}
                  </div>
                </div>
              )}

              {/* Checkpoints List */}
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                <h3 className="text-lg font-bold mb-3 flex items-center gap-2">
                  🏝️ Philippine Landmarks
                </h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {checkpoints.features.length === 0 ? (
                    <div className="text-sm text-blue-200 text-center py-4">
                      <div className="mb-2">⚠️ No checkpoints loaded</div>
                      <div className="text-xs">Run: npm run seed:checkpoints</div>
                    </div>
                  ) : (
                    checkpoints.features
                      .sort((a, b) => a.properties.order - b.properties.order)
                      .map((feature) => {
                        const isCompleted = completedIds.has(feature.properties.order);
                        const isNext = nextCheckpoint?.order === feature.properties.order;

                        return (
                          <div
                            key={feature.properties.order}
                            className={`
                              p-3 rounded-lg transition-all
                              ${isNext ? 'bg-orange-400/30 border-2 border-orange-300' :
                                isCompleted ? 'bg-gray-500/30 opacity-60' :
                                'bg-white/5 hover:bg-white/10'}
                            `}
                          >
                            <div className="flex items-center gap-3">
                              <div className={`
                                w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm
                                ${isCompleted ? 'bg-gray-400 text-gray-700' :
                                  isNext ? 'bg-orange-400 text-white' :
                                  'bg-blue-400 text-white'}
                              `}>
                                {feature.properties.order}
                              </div>
                              <div className="flex-1">
                                <div className={`font-semibold text-sm ${isCompleted ? 'line-through' : ''}`}>
                                  {feature.properties.name}
                                </div>
                                {feature.properties.region && (
                                  <div className="text-xs text-blue-200">
                                    {feature.properties.region}
                                  </div>
                                )}
                              </div>
                              {isCompleted && <span className="text-lg">✓</span>}
                              {isNext && <span className="text-lg animate-pulse">→</span>}
                            </div>
                          </div>
                        );
                      })
                  )}
                </div>
              </div>

              {/* Legend */}
              <div className="bg-white/10 backdrop-blur-sm rounded-xl p-4 border border-white/20">
                <h3 className="text-sm font-bold mb-3">Map Legend</h3>
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-red-500 border-2 border-white"></div>
                    <span>Your Current Position</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-white border-2 border-blue-600"></div>
                    <span>Checkpoint</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-4 h-4 rounded-full bg-gray-400 border-2 border-gray-600"></div>
                    <span>Completed</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-1.5 bg-red-500 rounded-full"></div>
                    <span>Path Traveled</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-0.5 border-t-2 border-dashed border-blue-200"></div>
                    <span>Route Ahead</span>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}

export default App;
