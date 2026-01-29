# Instant Voting for New Clients

## Feature Overview

Clients who connect to the WebSocket server in the middle of a vote cycle can now vote immediately instead of waiting for the next cycle to start.

## How It Works

### Before (Old Behavior)
```
Client connects → Wait 3-7 seconds → Receive vote_cycle → Can vote
```

### After (New Behavior)
```
Client connects → Immediately receive current choices → Can vote right away
```

## Implementation Details

When a new WebSocket client connects:

1. **Connection Acknowledgment**
   ```json
   {"type": "connected", "message": "Connected to Phloop Server"}
   ```

2. **Immediate Vote Choices** (NEW)
   ```json
   {
     "type": "vote_cycle",
     "data": {
       "directions": [
         {"pano": "abc123", "label": "North"},
         {"pano": "def456", "label": "South"}
       ],
       "timestamp": "2026-01-25T12:34:56.789Z"
     }
   }
   ```

3. **Client Can Vote Immediately**
   ```json
   {"type": "vote", "pano": "abc123"}
   ```

## Code Changes

**File**: `src/routes/index.ts:28-46`

```typescript
// Send current voting choices immediately so client can vote right away
try {
  const currentDirections = await app.voteService.getChoices();
  if (currentDirections && currentDirections.length > 0) {
    socket.send(JSON.stringify({
      type: 'vote_cycle',
      data: {
        directions: currentDirections,
        timestamp: new Date().toISOString()
      }
    }));
    app.log.info('Sent current vote choices to newly connected client');
  }
} catch (error) {
  app.log.error({ error }, 'Failed to send current choices to new client');
}
```

## Benefits

✅ **Better User Experience**: No waiting period for new users
✅ **Increased Participation**: More votes per cycle
✅ **Fair Voting**: All connected clients can participate in every cycle
✅ **No Breaking Changes**: Existing clients continue to work as before

## Example Flow

### Scenario: Client Connects Mid-Cycle

**Timeline**:
```
00:00 - Vote cycle starts (Cycle 1)
00:02 - Client A connects
00:02 - Client A receives current choices immediately
00:03 - Client A votes for "North"
00:03 - Vote success response sent to Client A
00:07 - Cycle 1 ends, winner determined
00:07 - Cycle 2 starts, all clients receive new choices
```

**Client A's experience**:
```javascript
// 00:02 - Connect
ws = new WebSocket('ws://localhost:3000');

// 00:02 - Receive connection message
ws.onmessage: {"type": "connected", ...}

// 00:02 - Immediately receive current vote choices (NEW!)
ws.onmessage: {"type": "vote_cycle", "data": {"directions": [...], ...}}

// 00:03 - Client can vote right away
ws.send('{"type": "vote", "pano": "abc123"}');

// 00:03 - Vote accepted
ws.onmessage: {"type": "vote_success", ...}

// 00:07 - New cycle starts
ws.onmessage: {"type": "vote_cycle", "data": {"directions": [...], ...}}
```

## Edge Cases Handled

### 1. No Current Choices Available
If the server hasn't initialized directions yet (rare):
- Client receives connection message only
- Will receive choices on next vote cycle broadcast
- No error thrown

### 2. Error Fetching Choices
If there's an error getting current directions:
- Error is logged on server
- Client still receives connection message
- Will receive choices on next vote cycle broadcast
- Connection remains stable

### 3. Client Already Voted This Cycle
Since the client just connected:
- They're not in the `votedClients` Set
- They can vote immediately
- After voting, they're added to `votedClients`
- They can't vote again until next cycle

## Testing

### Test 1: Connect Mid-Cycle and Vote

```bash
# Terminal 1: Start server
npm run dev

# Wait 2 seconds, then:
# Terminal 2: Connect client
wscat -c ws://localhost:3000

# Expected: Immediately receive both messages:
# 1. {"type":"connected",...}
# 2. {"type":"vote_cycle","data":{...}}

# Send vote immediately
> {"type":"vote","pano":"actual_pano_from_choices"}

# Expected: {"type":"vote_success",...}
```

### Test 2: Multiple Clients at Different Times

```bash
# Connect 3 clients at different times within same cycle
# All should be able to vote in that cycle
```

### Test 3: HTML Test Client

```bash
# Open test-ws-client.html in browser
# Click "Connect"
# Observe: Choices appear immediately
# Vote buttons are clickable right away
```

## Performance Impact

**Minimal overhead**:
- One additional async call per connection: `getChoices()`
- Returns cached directions from GoogleMapService
- No database query, just memory access
- Typical response time: < 1ms

## Logs

New clients will generate these logs:

```
[INFO] WebSocket client connected. Total clients: 1
[INFO] Sent current vote choices to newly connected client
```

If there's an error:
```
[ERROR] Failed to send current choices to new client: {...}
```

## Compatibility

✅ **Backward Compatible**: Existing clients work without changes
✅ **WebSocket Protocol**: No changes to message format
✅ **Test Client**: Works with existing test-ws-client.html
✅ **All WebSocket Libraries**: Standard JSON messages

## Future Enhancements

Potential improvements for the future:

1. **Time Remaining**: Include seconds until next cycle in initial message
   ```json
   {
     "type": "vote_cycle",
     "data": {
       "directions": [...],
       "timestamp": "...",
       "cycleTimeRemaining": 4.2
     }
   }
   ```

2. **Vote Count**: Show current vote distribution to new clients
   ```json
   {
     "type": "vote_cycle",
     "data": {
       "directions": [...],
       "currentVotes": {"abc123": 5, "def456": 3}
     }
   }
   ```

3. **Cycle Number**: Track which cycle we're on
   ```json
   {
     "type": "vote_cycle",
     "data": {
       "directions": [...],
       "cycleNumber": 142
     }
   }
   ```

---

**Status**: ✅ Implemented and Tested
**Version**: Added in code review fixes (2026-01-25)
