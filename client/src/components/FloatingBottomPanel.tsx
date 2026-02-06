import type { ReactNode } from 'react';
import { useFloatingPanel, type PanelTab } from '../hooks/useFloatingPanel';
import VoteHistoryMap from './VoteHistoryMap';

interface FloatingBottomPanelProps {
  children: ReactNode;
  defaultSize?: 'small' | 'medium' | 'large';
  defaultTab?: PanelTab;
}

export default function FloatingBottomPanel({ children, defaultSize = 'medium', defaultTab = 'directions' }: FloatingBottomPanelProps) {
  const { state, dimensions, startDrag, startResize, setSize, setTab, toggleMinimize } = useFloatingPanel(defaultSize, defaultTab);

  const tabs: { id: PanelTab; label: string; icon: string }[] = [
    { id: 'directions', label: 'Directions', icon: '🧭' },
    { id: 'map', label: 'Map', icon: '🗺️' },
    { id: 'radio', label: 'Radio', icon: '📻' },
    { id: 'video', label: 'Video', icon: '📺' },
  ];

  return (
    <div
      className="absolute z-50 bg-warm-sand/95 backdrop-blur-md rounded-3xl shadow-panel border-2 border-tropical-teal/30 overflow-hidden transition-all duration-300"
      style={{
        left: `${state.position.x}px`,
        top: `${state.position.y}px`,
        width: state.isMinimized ? '200px' : `${dimensions.width}px`,
        height: state.isMinimized ? '60px' : `${dimensions.height}px`,
        transform: 'translate(-50%, -50%)',
        cursor: state.isDragging ? 'grabbing' : 'auto',
      }}
    >
      {/* Drag Handle */}
      <div
        className="flex items-center justify-between px-4 py-2 bg-gradient-to-r from-sunset-orange to-golden-yellow cursor-grab active:cursor-grabbing"
        onMouseDown={startDrag}
      >
        <div className="flex items-center gap-2">
          <div className="text-white text-sm font-bold">PH Loop Navigation</div>
        </div>

        <div className="flex items-center gap-2">
          {/* Size Presets */}
          {!state.isMinimized && (
            <div className="flex gap-1">
              <button
                onClick={() => setSize('small')}
                className={`w-6 h-6 rounded transition-all ${
                  state.size === 'small' ? 'bg-white text-sunset-orange' : 'bg-white/20 text-white hover:bg-white/40'
                }`}
                title="Small"
              >
                S
              </button>
              <button
                onClick={() => setSize('medium')}
                className={`w-6 h-6 rounded transition-all ${
                  state.size === 'medium' ? 'bg-white text-sunset-orange' : 'bg-white/20 text-white hover:bg-white/40'
                }`}
                title="Medium"
              >
                M
              </button>
              <button
                onClick={() => setSize('large')}
                className={`w-6 h-6 rounded transition-all ${
                  state.size === 'large' ? 'bg-white text-sunset-orange' : 'bg-white/20 text-white hover:bg-white/40'
                }`}
                title="Large"
              >
                L
              </button>
            </div>
          )}

          {/* Minimize/Expand Toggle */}
          <button
            onClick={toggleMinimize}
            className="w-8 h-8 flex items-center justify-center bg-white/20 hover:bg-white/40 rounded transition-all text-white"
            title={state.isMinimized ? 'Expand' : 'Minimize'}
          >
            {state.isMinimized ? '⬆' : '⬇'}
          </button>
        </div>
      </div>

      {/* Tabs */}
      {!state.isMinimized && (
        <div className="flex border-b border-tropical-teal/20">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setTab(tab.id)}
              className={`flex-1 px-4 py-2 text-sm font-semibold transition-all ${
                state.currentTab === tab.id
                  ? 'bg-white text-sunset-orange border-b-2 border-sunset-orange'
                  : 'text-gray-600 hover:bg-white/50'
              }`}
            >
              <span className="mr-2">{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>
      )}

      {/* Content Area */}
      {!state.isMinimized && (
        <div className="relative flex-1 overflow-auto" style={{ height: `calc(${dimensions.height}px - 120px)` }}>
          {state.currentTab === 'directions' && <div className="p-4">{children}</div>}
          {state.currentTab === 'map' && <VoteHistoryMap embedded />}
          {state.currentTab === 'radio' && <div className="text-gray-500 text-center py-8 p-4">Radio tab coming soon...</div>}
          {state.currentTab === 'video' && <div className="text-gray-500 text-center py-8 p-4">Video tab coming soon...</div>}
        </div>
      )}

      {/* Resize Handle (bottom-right corner) */}
      {!state.isMinimized && (
        <div
          className="absolute bottom-0 right-0 w-6 h-6 cursor-nwse-resize"
          onMouseDown={startResize}
        >
          <div className="absolute bottom-1 right-1 w-3 h-3 border-r-2 border-b-2 border-tropical-teal/50" />
        </div>
      )}
    </div>
  );
}
