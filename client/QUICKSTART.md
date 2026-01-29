# Quick Start Guide

## Running the Phloop WebSocket Tester

### Prerequisites

1. Make sure you have Node.js installed (>= 20.0.0)
2. Ensure the Phloop server is running

### Start the Server (if not already running)

In a separate terminal:

```bash
cd ../server
npm run dev
```

The server should start on `http://localhost:3000`

### Start the Client

```bash
# Install dependencies (first time only)
npm install

# Start the development server
npm run dev
```

Open your browser to `http://localhost:5173`

## Testing the WebSocket Connection

1. The UI will load with a WebSocket URL input field (default: `ws://localhost:3000/`)
2. Click the **Connect** button
3. You should see:
   - Status indicator turns green (connected)
   - System message: "Connected to server"
   - Received message: "hello" (from the server)
4. Type a message in the input field and click **Send** or press Enter
5. Your message will appear in the message history
6. The server will automatically close the connection after receiving your message

## Troubleshooting

### Cannot connect to server

- Verify the server is running: `http://localhost:3000/health`
- Check the server logs for errors
- Ensure no firewall is blocking port 3000

### CORS errors

- The server is configured to allow `localhost:5173` by default
- If you change the client port, update the server's CORS configuration in `/server/src/config/index.ts`

### WebSocket connection fails immediately

- Check browser console for detailed error messages
- Verify the WebSocket URL format: `ws://localhost:3000/` (not `http://`)
- Try refreshing the page

## Next Steps

This client provides a foundation for your website UI. You can:

- Add new components in `src/components/`
- Create new pages/routes
- Extend the WebSocket functionality
- Add state management (Context API, Redux, etc.)
- Integrate with backend APIs
- Customize the styling in `src/App.css` and `src/index.css`

## Project Structure

```
client/
├── src/
│   ├── components/           # React components
│   │   └── WebSocketTest.tsx
│   ├── App.tsx              # Main app component
│   ├── App.css              # App styles
│   ├── index.css            # Global styles
│   └── main.tsx             # Entry point
├── public/                  # Static assets
├── vite.config.ts          # Vite configuration
└── package.json            # Dependencies & scripts
```

## Available Scripts

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production
- `npm run preview` - Preview production build locally
- `npm run lint` - Run ESLint to check code quality

## Building for Production

```bash
# Create optimized production build
npm run build

# Preview the production build locally
npm run preview
```

The build output will be in the `dist/` directory, ready to deploy to any static hosting service.
