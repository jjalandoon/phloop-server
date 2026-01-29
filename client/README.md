# Phloop Client

A React + TypeScript + Vite application for the PH Loop project, featuring real-time Street View navigation and vote history visualization.

## Features

### 🗺️ Interactive Voting System
- Real-time Google Street View display
- Socket.IO-based voting for navigation directions
- Vote timer and live results
- Directional voting (Forward, Left, Right, etc.)

### 📍 Vote History Map
- **MapLibre GL JS** integration for vote path visualization
- Real-time updates as votes complete
- Gradient-colored paths (orange-red → yellow)
- Expandable map view
- Shows vote metadata (direction, votes, timestamp)
- Auto-fits bounds to display all vote paths

### 🔌 Real-time Communication
- Socket.IO client for live updates
- Connection status monitoring
- Automatic reconnection
- Event-driven architecture

## Prerequisites

- Node.js >= 20.0.0
- npm or yarn
- Phloop server running (default: `localhost:3000`)

## Getting Started

### Installation

```bash
npm install
```

### Development

Start the development server:

```bash
npm run dev
```

The application will be available at `http://localhost:5173`

### Build

Build for production:

```bash
npm run build
```

### Preview

Preview the production build:

```bash
npm run preview
```

## Usage

### Running the Application

1. **Start the Phloop server** (see server documentation)
   ```bash
   cd ../server
   npm run dev
   ```

2. **Configure environment** (if needed)
   ```bash
   # Create .env file
   cp .env.example .env

   # Edit .env to set server URL
   VITE_WS_URL=http://localhost:3000
   ```

3. **Start the client**
   ```bash
   npm run dev
   ```

4. Open browser at `http://localhost:5173`

### Using the Vote History Map

The vote history map appears in the bottom-right corner:

**Minimized view:**
- Shows current vote count
- Displays vote path gradient legend
- Click expand button to enlarge

**Expanded view:**
- Full-screen map with padding
- Recent votes panel (last 5 votes)
- Vote details on hover
- Navigation controls

**Controls:**
- **Pan:** Click and drag
- **Zoom:** Mouse wheel or +/- buttons
- **Toggle size:** Click expand/collapse button

See [VOTE_HISTORY_MAP.md](./VOTE_HISTORY_MAP.md) for detailed documentation.

## Project Structure

```
client/
├── src/
│   ├── components/
│   │   ├── StreetView.tsx          # Google Street View component
│   │   ├── VotingPanel.tsx         # Voting interface
│   │   ├── VoteHistoryMap.tsx      # MapLibre vote visualization
│   │   ├── VoteTimer.tsx           # Countdown timer
│   │   ├── DirectionButton.tsx     # Vote button component
│   │   ├── ConnectionStatus.tsx    # Socket connection status
│   │   └── VoteFeedback.tsx        # Vote result feedback
│   ├── contexts/
│   │   ├── SocketContext.tsx       # Socket.IO context
│   │   └── StreetViewContext.tsx   # Street View state
│   ├── hooks/
│   │   ├── useSocket.ts            # Socket connection hook
│   │   ├── useVoting.ts            # Voting logic hook
│   │   ├── useVoteHistory.ts       # Vote history hook
│   │   ├── useStreetView.ts        # Street View hook
│   │   └── useTimer.ts             # Timer hook
│   ├── types/
│   │   ├── geojson.ts              # GeoJSON type definitions
│   │   ├── pano.ts                 # Panorama types
│   │   └── google-maps.d.ts        # Google Maps types
│   ├── utils/
│   │   └── mapUtils.ts             # Map utility functions
│   ├── App.tsx                     # Main application
│   └── main.tsx                    # Entry point
├── public/                         # Static assets
├── VOTE_HISTORY_MAP.md            # Vote history documentation
└── package.json                    # Dependencies
```

## Technologies Used

- **React 19** - UI library
- **TypeScript** - Type safety
- **Vite** - Build tool and dev server
- **Socket.IO Client** - Real-time communication
- **MapLibre GL JS** - Open-source map rendering
- **TailwindCSS** - Utility-first CSS
- **ESLint** - Code linting
- **Prettier** - Code formatting

## Server Integration

This client requires the Phloop Fastify server with the following features:

### Required Server Features
- **Socket.IO server** on port 3000
- **MongoDB** configured for vote history storage
- **Google Street View** integration via Puppeteer
- **Vote system** with real-time broadcasting

### Socket.IO Events

**Client → Server:**
- `vote` - Cast a vote for a direction

**Server → Client:**
- `connected` - Connection acknowledgment
- `panorama_update` - Street View panorama update
- `panorama_coordinates` - Coordinate update
- `vote_cycle` - New voting cycle with options
- `vote_success` / `vote_error` - Vote result
- `initial_history` - Complete vote history on connect
- `vote_history_update` - Real-time vote segment broadcast

See server documentation:
- [REALTIME_HISTORY_BROADCASTING.md](../server/REALTIME_HISTORY_BROADCASTING.md)
- [MONGODB_IMPLEMENTATION.md](../server/MONGODB_IMPLEMENTATION.md)

## Vote History Map

The map component automatically:
1. **Connects** to Socket.IO when app loads
2. **Receives** initial vote history (up to 100 segments)
3. **Renders** all vote paths as colored lines
4. **Updates** in real-time as new votes complete
5. **Auto-fits** bounds to show all paths

Each vote segment is a GeoJSON LineString:
```json
{
  "type": "Feature",
  "geometry": {
    "type": "LineString",
    "coordinates": [[fromLng, fromLat], [toLng, toLat]]
  },
  "properties": {
    "winningLabel": "Forward",
    "totalVotes": 15,
    "totalVoters": 28,
    ...
  }
}
```

## Environment Variables

```env
# WebSocket server URL
VITE_WS_URL=http://localhost:3000

# Google Maps API Key (for Street View)
VITE_GOOGLE_MAPS_API_KEY=your-api-key-here
```

## Future Enhancements

Possible additions:
- [ ] Vote path timeline scrubber/replay
- [ ] Filter votes by date range
- [ ] Click path segments for vote details
- [ ] Heatmap view of popular routes
- [ ] Export vote paths as GPX/KML
- [ ] User statistics dashboard
- [ ] Leaderboards and achievements

## Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## License

MIT
