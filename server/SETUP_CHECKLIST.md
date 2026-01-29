# Setup Checklist - Phloop Server

## Prerequisites

- [x] Node.js >= 20.0.0
- [ ] Redis server installed and running
- [ ] Google Maps API key

---

## Quick Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

```bash
# Copy the example file
cp .env.example .env

# Edit .env and set these REQUIRED variables:
```

**Required in `.env`**:
```bash
# CRITICAL: Add your Google Maps API key
GOOGLE_MAPS_API_KEY=your-actual-google-maps-api-key-here

# Redis configuration (update if not using defaults)
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_PASSWORD=password
```

### 3. Start Redis

Choose one method:

**Option A: Local Redis**
```bash
redis-server
```

**Option B: Docker**
```bash
docker run -d -p 6379:6379 --name phloop-redis redis
```

**Verify Redis is running:**
```bash
redis-cli ping
# Should return: PONG
```

### 4. Build the Project

```bash
npm run build
```

Expected output:
```
> phloop-server@1.0.0 build
> tsc

# Should complete with no errors
```

### 5. Start the Server

**Development (with hot reload):**
```bash
npm run dev
```

**Production:**
```bash
npm run build
npm start
```

---

## Verification

When the server starts successfully, you should see:

```
╔══════════════════════════════════════╗
║  Phloop Server Started Successfully  ║
╚══════════════════════════════════════╝

🚀 Server running at: http://0.0.0.0:3000
📝 Environment: development
📊 Log level: info
```

### Test WebSocket Connection

**Method 1: Using wscat**
```bash
npm install -g wscat
wscat -c ws://localhost:3000
```

Expected:
```json
{"type":"connected","message":"Connected to Phloop Server"}
```

After 3 seconds:
```json
{"type":"vote_cycle","data":{"directions":[...],"timestamp":"..."}}
```

**Method 2: Using Test Client**
```bash
# Open in browser
open test-ws-client.html
```

---

## Common Issues

### ❌ "Google Maps API key is not configured"

**Problem**: Missing or empty `GOOGLE_MAPS_API_KEY` in `.env`

**Solution**:
```bash
# Edit .env file
GOOGLE_MAPS_API_KEY=AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

### ❌ "Redis connection error"

**Problem**: Redis server not running or wrong credentials

**Solution**:
1. Check Redis is running: `redis-cli ping`
2. Verify `.env` has correct Redis credentials
3. Check Redis logs for connection issues

### ❌ "Google Maps iframe failed to load"

**Problem**: API key invalid or Puppeteer timeout

**Solution**:
1. Verify API key is valid
2. Check internet connection
3. Increase timeout in `.env`:
   ```bash
   GOOGLE_MAPS_FRAME_RETRY_MAX=100
   GOOGLE_MAPS_SELECTOR_TIMEOUT=60000
   ```

### ❌ "Port 3000 already in use"

**Solution**:
```bash
# Change port in .env
PORT=3001
```

---

## Development Tips

### Debug Mode (See Browser)

Set in `.env`:
```bash
GOOGLE_MAPS_HEADLESS=false
```

This opens a visible Chrome window so you can see what Puppeteer is doing.

### Adjust Vote Cycle Timing

Currently hardcoded to 3 seconds in `src/services/vote.service.ts:88`

To change:
```typescript
}, 3000);  // Change to desired milliseconds
```

### View Logs

Logs use Pino with pretty printing in development.

Set log level in `.env`:
```bash
LOG_LEVEL=debug  # Options: debug, info, warn, error
```

---

## Environment Variables Reference

### Server
```bash
NODE_ENV=development          # development | production
PORT=3000                     # Server port
HOST=0.0.0.0                 # Bind address
PLUGIN_TIMEOUT=120000        # Plugin load timeout (ms)
```

### Logging
```bash
LOG_LEVEL=info               # debug | info | warn | error
```

### CORS
```bash
CORS_ORIGIN=http://localhost:5173  # Allowed origin for CORS
```

### Rate Limiting
```bash
RATE_LIMIT_MAX=100           # Max requests per window
RATE_LIMIT_TIME_WINDOW=60000 # Time window in ms
```

### Redis
```bash
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_PASSWORD=password
```

### Google Maps
```bash
GOOGLE_MAPS_API_KEY=your-key-here          # Required!
GOOGLE_MAPS_HEADLESS=true                  # false for debugging
GOOGLE_MAPS_FRAME_RETRY_MAX=30            # Retries before timeout
GOOGLE_MAPS_FRAME_RETRY_DELAY=300         # Delay between retries (ms)
GOOGLE_MAPS_SELECTOR_TIMEOUT=30000        # Element wait timeout (ms)
GOOGLE_MAPS_PAGE_LOAD_TIMEOUT=30000       # Page load timeout (ms)
```

---

## API Endpoints

### HTTP REST API

**Health Check**
```bash
GET /health
```

**Get Vote Choices**
```bash
GET /votes/choices
```

Response:
```json
{
  "success": true,
  "data": {
    "choices": [
      {"pano": "abc123", "label": "North"},
      {"pano": "def456", "label": "South"}
    ]
  }
}
```

### WebSocket API

**Connect**
```javascript
const ws = new WebSocket('ws://localhost:3000');
```

**Send Vote**
```javascript
ws.send(JSON.stringify({
  type: 'vote',
  pano: 'abc123'
}));
```

**Receive Messages**
```javascript
ws.onmessage = (event) => {
  const data = JSON.parse(event.data);
  console.log(data);
  // Possible types: connected, vote_cycle, vote_success, vote_error, error
};
```

---

## Production Deployment

### Environment Settings

```bash
NODE_ENV=production
GOOGLE_MAPS_HEADLESS=true
LOG_LEVEL=info
```

### Security Considerations

1. ✅ API keys in environment variables (not in code)
2. ✅ Helmet security headers enabled
3. ✅ CORS configured
4. ✅ Rate limiting enabled
5. ⚠️ Consider adding authentication for WebSocket connections
6. ⚠️ Use TLS/SSL in production (wss:// instead of ws://)
7. ⚠️ Secure Redis with strong password

### Docker Deployment (Optional)

Create `Dockerfile`:
```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY . .
RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]
```

Build and run:
```bash
docker build -t phloop-server .
docker run -p 3000:3000 --env-file .env phloop-server
```

---

## Troubleshooting

### Enable Debug Logging

```bash
LOG_LEVEL=debug npm run dev
```

### Check Redis Connection

```bash
npm install -g redis-cli
redis-cli -h 127.0.0.1 -p 6379 -a password ping
```

### Clear Redis Data

```bash
redis-cli -h 127.0.0.1 -p 6379 -a password FLUSHALL
```

### View Active Connections

Check server logs for WebSocket connection/disconnection messages.

---

## Getting Help

1. Check `CODE_REVIEW.md` for known issues
2. Check `CODE_REVIEW_FIXES.md` for recent fixes
3. Enable debug logging
4. Check server logs for error details

---

**Setup Complete!** 🎉

You're ready to start developing with Phloop Server.
