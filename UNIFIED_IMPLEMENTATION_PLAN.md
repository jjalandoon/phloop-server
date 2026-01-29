# Unified Phloop Implementation Plan
## Single Server Architecture with Synchronized Client

## Overview
This unified plan combines server and client implementations to ensure a single Fastify server instance that both manages vote cycles and serves synchronized state to all connected clients. The client connects via WebSocket and stays in perfect sync with server-side state.

---

## Architecture: Single Source of Truth

### Core Principle
- **Single Server Instance** - One Fastify server manages all state
- **Server-Driven State** - All vote cycles, panorama updates, and timing controlled by server
- **Client Synchronization** - Clients receive state updates via WebSocket and render accordingly
- **No Client-Side State Conflicts** - Clients trust server state as the single source of truth

### Data Flow
```
Server (Single Instance)
├── VoteService (Singleton via Fastify Decorator)
│   ├── Manages vote cycles
│   ├── Tracks voted clients
│   ├── Determines winners
│   └── Controls panorama state
├── Google Maps Service
│   └── Manages Street View navigation
└── WebSocket Broadcaster
    └── Sends synchronized state to all clients

    ↓ (WebSocket Messages)

Clients (Multiple Instances)
├── Receive vote options
├── Cast votes
├── Display synchronized panorama
└── Show countdown timer (synced to server cycle)
```

---

## Part 1: Server Implementation

### Phase 1: Service Architecture Setup

**Goal**: Transform services into Fastify decorators for centralized access

#### 1.1 Install Dependencies
```bash
cd /home/jj/projects/phloop/server
npm install fastify-plugin
```

#### 1.2 Create Services Plugin
**File**: `src/plugins/services.plugin.ts` (NEW)

```typescript
import fp from 'fastify-plugin';
import { FastifyInstance } from 'fastify';
import { VoteService } from '../services/vote.service.js';

async function servicesPlugin(fastify: FastifyInstance) {
  // Instantiate VoteService with access to Fastify instance
  const voteService = new VoteService(fastify);

  // Register as decorator for global access
  fastify.decorate('voteService', voteService);

  fastify.log.info('Services registered as Fastify decorators');
}

// Use fastify-plugin to hoist decorators to parent scope
export default fp(servicesPlugin, {
  name: 'services-plugin',
  dependencies: ['@fastify/websocket'] // Ensure WebSocket is available
});
```

#### 1.3 Add TypeScript Type Definitions
**File**: `src/types/services.d.ts` (NEW)

```typescript
import { VoteService } from '../services/vote.service';

declare module 'fastify' {
  interface FastifyInstance {
    voteService: VoteService;
    // Future services can be added here:
    // googleMapService: GoogleMapService;
    // voteHistoryService: VoteHistoryService;
  }
}
```

#### 1.4 Update Type Exports
**File**: `src/types/index.ts` (MODIFY)

```typescript
// Existing exports...
import './services.d.ts'; // Ensure service type augmentations load globally
```

#### 1.5 Refactor VoteService to Class Export
**File**: `src/services/vote.service.ts` (MODIFY)

```typescript
// Change from: export default new VoteService()
// To: export class VoteService

export class VoteService {
  private fastify?: FastifyInstance;

  constructor(fastify?: FastifyInstance) {
    this.fastify = fastify;
  }

  // All existing methods remain the same...
  // startCycle(), castVote(), determineWinner(), etc.
}

// Optional: Keep singleton export for backward compatibility
export const voteService = new VoteService();
export default voteService;
```

#### 1.6 Register Services Plugin
**File**: `src/plugins/index.ts` (MODIFY)

```typescript
import servicesPlugin from './services.plugin.js';

export async function registerPlugins(app: FastifyInstance) {
  // Infrastructure plugins first
  await app.register(sensible);
  await app.register(helmet);
  await app.register(cors);
  await app.register(websocket);
  await app.register(rateLimit);
  await app.register(redis); // If using redis

  // Services plugin AFTER infrastructure, BEFORE routes
  await app.register(servicesPlugin);
}
```

### Phase 2: Vote Service Broadcasting

**Goal**: Add panorama broadcasting to keep clients synchronized

#### 2.1 Update Vote Service
**File**: `src/services/vote.service.ts` (MODIFY)

Add after `moveDirection()` call in `determineWinner()` method (around line 65):

```typescript
async determineWinner() {
  // ... existing vote counting logic ...

  const winner = panoKeys[winnerIndex];
  const winnerPano = winner.replace('pano:', '');

  // Move to new panorama
  await this.fastify.googleMapService.moveDirection(winnerPano);

  // NEW: Broadcast panorama update to all clients
  this.broadcastPanoUpdate(winnerPano);

  // ... rest of method ...
}

// NEW: Add broadcast method to VoteService class
private broadcastPanoUpdate(pano: string) {
  const message = JSON.stringify({
    type: 'panorama_update',
    data: {
      pano,
      timestamp: new Date().toISOString(),
    },
  });

  this.fastify.wsClients.forEach((client) => {
    if (client.readyState === 1) { // WebSocket.OPEN
      try {
        client.send(message);
      } catch (error) {
        this.fastify.log.warn({ error }, 'Failed to send panorama update');
      }
    }
  });
}
```

#### 2.2 Add Coordinate Broadcasting (Optional Enhancement)
To send latitude/longitude along with panorama updates:

```typescript
private async broadcastPanoUpdate(pano: string) {
  // Fetch coordinates from Google Maps service
  const coordinates = await this.fastify.googleMapService.getCurrentCoordinates();

  const message = JSON.stringify({
    type: 'panorama_update',
    data: {
      pano,
      coordinates: coordinates || null,
      timestamp: new Date().toISOString(),
    },
  });

  this.fastify.wsClients.forEach((client) => {
    if (client.readyState === 1) {
      try {
        client.send(message);
      } catch (error) {
        this.fastify.log.warn({ error }, 'Failed to send panorama update');
      }
    }
  });
}
```

### Phase 3: WebSocket Message Types

**File**: `src/types/websocket.ts` (NEW)

```typescript
// Server → Client Messages
export interface PanoramaUpdateMessage {
  type: 'panorama_update';
  data: {
    pano: string;
    coordinates?: { lat: number; lng: number } | null;
    timestamp: string;
  };
}

export interface VoteCycleMessage {
  type: 'vote_cycle';
  data: {
    directions: Array<{ pano: string; label: string }>;
    timestamp: string;
  };
}

export interface VoteSuccessMessage {
  type: 'vote_success';
  message: string;
  pano: string;
}

export interface VoteErrorMessage {
  type: 'vote_error';
  message: string;
  pano?: string;
}

export interface ConnectedMessage {
  type: 'connected';
  message: string;
}

// Client → Server Messages
export interface VotePayload {
  type: 'vote';
  pano: string;
}
```

---

## Part 2: Client Implementation

### Phase 1: Theme & Foundation

#### 1.1 Update Tailwind Config
**File**: `tailwind.config.js` (UPDATE)

Replace existing color scheme with Philippines/Tropical theme:

```javascript
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        'sunset-orange': '#FF6B35',
        'golden-yellow': '#F7931E',
        'tropical-teal': '#00B4D8',
        'ocean-blue': '#0077B6',
        'palm-green': '#2D6A4F',
        'bamboo': '#8B9556',
        'warm-sand': '#F4E8C1',
        'tropical-night': '#1A2634',
      },
      animation: {
        'wave': 'wave 3s ease-in-out infinite',
        'float-gentle': 'float-gentle 4s ease-in-out infinite',
        'slide-down': 'slide-down 0.3s ease-out',
      },
      keyframes: {
        'wave': {
          '0%, 100%': { transform: 'translateX(0) translateY(0)' },
          '50%': { transform: 'translateX(5px) translateY(-5px)' },
        },
        'float-gentle': {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        'slide-down': {
          '0%': { transform: 'translate(-50%, -100%)', opacity: 0 },
          '100%': { transform: 'translate(-50%, 0)', opacity: 1 },
        },
      },
    },
  },
  plugins: [],
};
```

#### 1.2 Update CSS
**File**: `src/index.css` (UPDATE)

```css
@tailwind base;
@tailwind components;
@tailwind utilities;

@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&family=Poppins:wght@500;600&display=swap');

body {
  font-family: 'Nunito', sans-serif;
  margin: 0;
  padding: 0;
  background: linear-gradient(135deg, #1A2634 0%, #2D4654 100%);
}

h1, h2, h3, button {
  font-family: 'Poppins', sans-serif;
}
```

#### 1.3 Create Type Definitions
**File**: `src/types/websocket.ts`

```typescript
export interface Direction {
  pano: string;
  label: string;
}

export interface PanoramaUpdateMessage {
  type: 'panorama_update';
  data: {
    pano: string;
    coordinates?: { lat: number; lng: number } | null;
    timestamp: string;
  };
}

export interface VoteCycleMessage {
  type: 'vote_cycle';
  data: {
    directions: Direction[];
    timestamp: string;
  };
}

export interface VoteSuccessMessage {
  type: 'vote_success';
  message: string;
  pano: string;
}

export interface VoteErrorMessage {
  type: 'vote_error';
  message: string;
  pano?: string;
}

export interface ConnectedMessage {
  type: 'connected';
  message: string;
}

export type WebSocketMessage =
  | PanoramaUpdateMessage
  | VoteCycleMessage
  | VoteSuccessMessage
  | VoteErrorMessage
  | ConnectedMessage;

export interface VotePayload {
  type: 'vote';
  pano: string;
}
```

#### 1.4 Create Map Utilities
**File**: `src/utils/mapUtils.ts`

```typescript
export function buildStreetViewUrl(pano: string, apiKey: string): string {
  const params = new URLSearchParams({
    key: apiKey,
    pano: pano,
    heading: '210',
    pitch: '10',
    fov: '35',
  });
  return `https://www.google.com/maps/embed/v1/streetview?${params.toString()}`;
}

export function parseDirectionLabel(label: string): string {
  return label; // Can add formatting logic here
}
```

### Phase 2: WebSocket Synchronization Hook

**File**: `src/hooks/useWebSocket.ts`

**Critical Feature**: Auto-reconnect to maintain server synchronization

```typescript
import { useState, useEffect, useRef, useCallback } from 'react';
import { WebSocketMessage, VotePayload } from '../types/websocket';

export function useWebSocket(url: string) {
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('connecting');
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectDelayRef = useRef(1000);

  const connect = useCallback(() => {
    const ws = new WebSocket(url);

    ws.onopen = () => {
      setStatus('connected');
      reconnectDelayRef.current = 1000; // Reset reconnection delay
    };

    ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data) as WebSocketMessage;
        setLastMessage(message);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    ws.onerror = () => {
      setStatus('error');
    };

    ws.onclose = () => {
      setStatus('disconnected');
      // Auto-reconnect with exponential backoff
      setTimeout(() => {
        connect();
        reconnectDelayRef.current = Math.min(reconnectDelayRef.current * 2, 30000);
      }, reconnectDelayRef.current);
    };

    wsRef.current = ws;
  }, [url]);

  useEffect(() => {
    connect();
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [connect]);

  const sendVote = useCallback((pano: string) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const payload: VotePayload = { type: 'vote', pano };
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  return {
    status,
    lastMessage,
    sendVote,
    reconnect: connect,
  };
}
```

### Phase 3: Voting State Hook

**File**: `src/hooks/useVoting.ts`

**Critical Feature**: Synchronizes with server state, resets vote eligibility each cycle

```typescript
import { useState, useEffect, useCallback } from 'react';
import { Direction } from '../types/websocket';
import { useWebSocket } from './useWebSocket';

export function useVoting(ws: ReturnType<typeof useWebSocket>) {
  const [directions, setDirections] = useState<Direction[]>([]);
  const [votedPano, setVotedPano] = useState<string | null>(null);
  const [currentPano, setCurrentPano] = useState<string>('laWlGxVwI_FKexEqoY4K0w'); // Default Manila
  const [cycleTimestamp, setCycleTimestamp] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  useEffect(() => {
    if (!ws.lastMessage) return;

    const msg = ws.lastMessage;

    // SYNC POINT 1: New vote cycle from server
    if (msg.type === 'vote_cycle') {
      setDirections(msg.data.directions);
      setCycleTimestamp(msg.data.timestamp);
      setVotedPano(null); // Reset - can vote again
    }
    // SYNC POINT 2: Panorama update from server
    else if (msg.type === 'panorama_update') {
      setCurrentPano(msg.data.pano); // Update displayed panorama
    }
    // SYNC POINT 3: Vote confirmation
    else if (msg.type === 'vote_success') {
      setFeedback({ type: 'success', message: msg.message });
      setTimeout(() => setFeedback(null), 3000);
    }
    // SYNC POINT 4: Vote error handling
    else if (msg.type === 'vote_error') {
      setFeedback({ type: 'error', message: msg.message });
      setVotedPano(null); // Reset if vote failed
      setTimeout(() => setFeedback(null), 3000);
    }
  }, [ws.lastMessage]);

  const vote = useCallback((pano: string) => {
    if (votedPano) return; // Already voted this cycle
    setVotedPano(pano); // Optimistic update
    ws.sendVote(pano);
  }, [votedPano, ws]);

  return {
    directions,
    votedPano,
    currentPano,
    cycleTimestamp,
    canVote: !votedPano,
    vote,
    feedback,
  };
}
```

### Phase 4: Timer Synchronization Hook

**File**: `src/hooks/useTimer.ts`

**Critical Feature**: Syncs countdown with server cycle timestamp

```typescript
import { useState, useEffect } from 'react';

export function useTimer(cycleTimestamp: string | null) {
  const [timeRemaining, setTimeRemaining] = useState(7);
  const [progress, setProgress] = useState(100); // 0-100%

  useEffect(() => {
    if (!cycleTimestamp) return;

    const cycleStart = new Date(cycleTimestamp).getTime();
    const cycleDuration = 7000; // 7 seconds

    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = now - cycleStart;
      const remaining = Math.max(0, cycleDuration - elapsed);

      setTimeRemaining(Math.ceil(remaining / 1000));
      setProgress((remaining / cycleDuration) * 100);

      if (remaining === 0) {
        clearInterval(interval);
      }
    }, 100); // Update every 100ms for smooth animation

    return () => clearInterval(interval);
  }, [cycleTimestamp]);

  return { timeRemaining, progress };
}
```

### Phase 5: UI Components

#### 5.1 Street View Component
**File**: `src/components/StreetView.tsx` (MODIFY)

```typescript
import { buildStreetViewUrl } from '../utils/mapUtils';

interface StreetViewProps {
  pano: string;
}

export default function StreetView({ pano }: StreetViewProps) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-tropical-night text-warm-sand">
        <p>Google Maps API key not configured</p>
      </div>
    );
  }

  const src = buildStreetViewUrl(pano, apiKey);

  return (
    <iframe
      className="w-full h-full"
      frameBorder="0"
      referrerPolicy="no-referrer-when-downgrade"
      src={src}
      allowFullScreen
      title="Street View"
    />
  );
}
```

#### 5.2 Direction Button Component
**File**: `src/components/DirectionButton.tsx`

```typescript
import { Direction } from '../types/websocket';

interface DirectionButtonProps {
  direction: Direction;
  isVoted: boolean;
  disabled: boolean;
  onVote: (pano: string) => void;
}

export default function DirectionButton({ direction, isVoted, disabled, onVote }: DirectionButtonProps) {
  return (
    <button
      onClick={() => onVote(direction.pano)}
      disabled={disabled}
      className={`
        px-6 py-3 rounded-full font-medium text-lg
        transition-all duration-300 transform
        ${isVoted
          ? 'bg-sunset-orange text-white shadow-lg shadow-sunset-orange/50 scale-105'
          : 'bg-warm-sand/20 text-warm-sand border-2 border-tropical-teal hover:bg-tropical-teal/30 hover:scale-105'
        }
        ${disabled && !isVoted ? 'opacity-50 cursor-not-allowed' : 'hover:shadow-xl animate-float-gentle'}
      `}
    >
      {direction.label}
    </button>
  );
}
```

#### 5.3 Voting Panel Component
**File**: `src/components/VotingPanel.tsx`

```typescript
import { Direction } from '../types/websocket';
import DirectionButton from './DirectionButton';

interface VotingPanelProps {
  directions: Direction[];
  votedPano: string | null;
  canVote: boolean;
  onVote: (pano: string) => void;
}

export default function VotingPanel({ directions, votedPano, canVote, onVote }: VotingPanelProps) {
  if (directions.length === 0) {
    return (
      <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 px-8 py-4 rounded-2xl bg-tropical-night/80 backdrop-blur-md border-2 border-palm-green/30">
        <p className="text-warm-sand text-lg">Waiting for directions...</p>
      </div>
    );
  }

  return (
    <div className="fixed bottom-8 left-1/2 transform -translate-x-1/2 px-8 py-5 rounded-3xl bg-tropical-night/80 backdrop-blur-md border-2 border-tropical-teal/50 shadow-2xl">
      <div className="flex gap-4 items-center">
        <span className="text-golden-yellow font-semibold mr-2">Choose direction:</span>
        {directions.map((direction) => (
          <DirectionButton
            key={direction.pano}
            direction={direction}
            isVoted={votedPano === direction.pano}
            disabled={!canVote}
            onVote={onVote}
          />
        ))}
      </div>
    </div>
  );
}
```

#### 5.4 Vote Timer Component
**File**: `src/components/VoteTimer.tsx`

```typescript
interface VoteTimerProps {
  timeRemaining: number;
  progress: number;
}

export default function VoteTimer({ timeRemaining, progress }: VoteTimerProps) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <div className="fixed top-6 right-6 flex flex-col items-center">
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
```

#### 5.5 Connection Status Component
**File**: `src/components/ConnectionStatus.tsx`

```typescript
interface ConnectionStatusProps {
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
  onReconnect: () => void;
}

export default function ConnectionStatus({ status, onReconnect }: ConnectionStatusProps) {
  if (status === 'connected') {
    return (
      <div className="fixed top-6 left-6 px-4 py-2 rounded-full bg-palm-green/80 backdrop-blur-sm border border-palm-green flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-white animate-pulse" />
        <span className="text-white text-sm font-medium">Connected</span>
      </div>
    );
  }

  const statusConfig = {
    connecting: { color: 'bg-golden-yellow', text: 'Connecting...' },
    disconnected: { color: 'bg-sunset-orange', text: 'Disconnected' },
    error: { color: 'bg-red-500', text: 'Connection Error' },
  };

  const config = statusConfig[status];

  return (
    <div className={`fixed top-6 left-6 px-4 py-2 rounded-full ${config.color}/80 backdrop-blur-sm border border-white/30 flex items-center gap-3`}>
      <span className="text-white text-sm font-medium">{config.text}</span>
      {(status === 'disconnected' || status === 'error') && (
        <button
          onClick={onReconnect}
          className="text-xs bg-white/20 hover:bg-white/30 px-2 py-1 rounded"
        >
          Retry
        </button>
      )}
    </div>
  );
}
```

#### 5.6 Vote Feedback Component
**File**: `src/components/VoteFeedback.tsx`

```typescript
interface VoteFeedbackProps {
  type: 'success' | 'error';
  message: string;
}

export default function VoteFeedback({ type, message }: VoteFeedbackProps) {
  const isSuccess = type === 'success';

  return (
    <div className={`
      fixed top-20 left-1/2 transform -translate-x-1/2
      px-6 py-3 rounded-2xl backdrop-blur-md
      border-2 ${isSuccess ? 'bg-palm-green/80 border-palm-green' : 'bg-sunset-orange/80 border-sunset-orange'}
      animate-slide-down shadow-2xl
    `}>
      <div className="flex items-center gap-3">
        <span className="text-2xl">{isSuccess ? '✓' : '✗'}</span>
        <span className="text-white font-medium">{message}</span>
      </div>
    </div>
  );
}
```

### Phase 6: Main App Integration

**File**: `src/App.tsx` (MODIFY)

```typescript
import { useWebSocket } from './hooks/useWebSocket';
import { useVoting } from './hooks/useVoting';
import { useTimer } from './hooks/useTimer';
import StreetView from './components/StreetView';
import VotingPanel from './components/VotingPanel';
import VoteTimer from './components/VoteTimer';
import ConnectionStatus from './components/ConnectionStatus';
import VoteFeedback from './components/VoteFeedback';
import './App.css';

function App() {
  const wsUrl = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';

  // Establish single WebSocket connection to server
  const ws = useWebSocket(wsUrl);

  // Sync voting state with server
  const voting = useVoting(ws);

  // Sync timer with server cycle
  const timer = useTimer(voting.cycleTimestamp);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-tropical-night">
      {/* Fullscreen Street View - synchronized with server panorama state */}
      <StreetView pano={voting.currentPano} />

      {/* Overlay UI - All components synchronized with server */}
      <ConnectionStatus status={ws.status} onReconnect={ws.reconnect} />
      <VoteTimer timeRemaining={timer.timeRemaining} progress={timer.progress} />
      <VotingPanel
        directions={voting.directions}
        votedPano={voting.votedPano}
        canVote={voting.canVote}
        onVote={voting.vote}
      />
      {voting.feedback && <VoteFeedback type={voting.feedback.type} message={voting.feedback.message} />}
    </div>
  );
}

export default App;
```

### Phase 7: Environment Configuration

**File**: `.env` (UPDATE)

```env
VITE_GOOGLE_MAPS_API_KEY=AIzaSyDCtEp7VdUt2AJTTSjqoAT2KWv4GWZklu4
VITE_WS_URL=ws://localhost:3000
```

---

## Synchronization Points

### Critical Sync Mechanisms

1. **Server Cycle Start** → Client Resets Vote Eligibility
   - Server sends `vote_cycle` message
   - Client resets `votedPano` to `null`
   - Client updates directions list
   - Client syncs timer to `cycleTimestamp`

2. **Server Panorama Update** → Client Updates Display
   - Server determines winner
   - Server moves to new panorama
   - Server broadcasts `panorama_update`
   - Client updates `currentPano`
   - Client iframe refreshes to new location

3. **Client Vote** → Server Validates & Confirms
   - Client sends vote to server
   - Server validates eligibility
   - Server confirms with `vote_success` or `vote_error`
   - Client shows feedback

4. **Timer Synchronization**
   - Server includes exact timestamp in `vote_cycle` message
   - Client calculates remaining time based on server timestamp
   - Prevents timer drift across clients

---

## Testing & Verification

### Server Verification

1. **Build & Start Server**
   ```bash
   cd /home/jj/projects/phloop/server
   npm install
   npm run build
   npm run dev
   ```

2. **Verify Logs**
   - Check for "Services registered as Fastify decorators"
   - Verify panorama_update broadcasts after each cycle

### Client Verification

1. **Start Client**
   ```bash
   cd /home/jj/projects/phloop/client
   npm install
   npm run dev
   ```
   Client should be at http://localhost:5173

2. **Single Client Test**
   - Verify "Connected" badge appears
   - Wait for directions to appear
   - Cast vote, verify highlight and toast
   - Verify Street View updates after 7 seconds
   - Verify timer countdown is smooth

3. **Multi-Client Sync Test** (Critical!)
   - Open 2-3 browser tabs to http://localhost:5173
   - All should show same panorama
   - All should show same countdown timer
   - Vote differently in each tab
   - After 7 seconds, all tabs should move to winner's panorama simultaneously
   - All timers should reset at the same moment

### Edge Cases

- **Start client before server**: Should auto-reconnect when server starts
- **Network interruption**: Client should reconnect and resync state
- **Multiple rapid votes**: Only first vote should be accepted per cycle
- **Timer drift**: All clients should have synchronized timers (±200ms)

---

## File Summary

### Server Files

**New Files:**
- `src/plugins/services.plugin.ts` - Service decorator registration
- `src/types/services.d.ts` - TypeScript service augmentation
- `src/types/websocket.ts` - WebSocket message types

**Modified Files:**
- `src/services/vote.service.ts` - Add panorama broadcasting, class export
- `src/plugins/index.ts` - Register services plugin
- `src/types/index.ts` - Import service types

### Client Files

**New Files:**
- `src/types/websocket.ts` - WebSocket message types
- `src/utils/mapUtils.ts` - Street View URL utilities
- `src/hooks/useWebSocket.ts` - WebSocket connection management
- `src/hooks/useVoting.ts` - Voting state synchronization
- `src/hooks/useTimer.ts` - Timer synchronization
- `src/components/DirectionButton.tsx`
- `src/components/VotingPanel.tsx`
- `src/components/VoteTimer.tsx`
- `src/components/ConnectionStatus.tsx`
- `src/components/VoteFeedback.tsx`

**Modified Files:**
- `src/components/StreetView.tsx` - Accept pano prop, fullscreen
- `src/App.tsx` - Integrate all hooks and components
- `tailwind.config.js` - Tropical theme
- `src/index.css` - Tropical fonts and styles
- `.env` - WebSocket URL

---

## Benefits of Single Server Architecture

✅ **Single Source of Truth** - All state managed by one server instance
✅ **Perfect Synchronization** - All clients see identical state
✅ **No Race Conditions** - Server controls all state transitions
✅ **Simplified Debugging** - One place to inspect state
✅ **Scalable** - Can handle hundreds of clients via WebSocket broadcasting
✅ **Type-Safe** - Full TypeScript support across client and server
✅ **Auto-Recovery** - Clients automatically reconnect and resync

---

## Success Criteria

- [ ] Server starts with services registered as decorators
- [ ] Client connects via WebSocket and shows "Connected"
- [ ] Multiple clients display identical panorama simultaneously
- [ ] Multiple clients have synchronized countdown timers (±200ms)
- [ ] Voting in multiple clients results in majority winner
- [ ] All clients move to winner's panorama at the same moment
- [ ] Clients auto-reconnect after network interruption
- [ ] TypeScript compilation has no errors
- [ ] All UI components follow tropical theme

This unified implementation ensures a single Fastify server instance acts as the authoritative source of state, with all clients perfectly synchronized via WebSocket broadcasting.
