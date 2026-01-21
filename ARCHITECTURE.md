# How the Collaborative Canvas Actually Works

This explains the technical side of things - what happens when you draw, how data moves between computers, and why we made certain choices.

**Live App:** https://collabarative-canvas-production.up.railway.app/  
**Source Code:** https://github.com/hiox2004/collabarative-canvas  
**Tech Stack:** Node.js + Express + Socket.io on the backend, Vanilla JavaScript on the frontend

## The Big Picture

```
Browser #1          Network            Browser #2
---------           ------             ---------
You draw  ------>  WebSocket  ------->  They see it
You move  ------>  WebSocket  ------->  Cursor appears
          <------  WebSocket  <--------  They draw
          <------  WebSocket  <--------  Their cursor
```

The server sits in the middle. When you do something (draw, move mouse), it tells the server. The server broadcasts that to everyone else. Everyone's canvas ends up looking the same because they all get the same events in the same order.

## Drawing - What Happens Step by Step

### When You Click and Drag

1. Your mouse moves
2. Browser detects mousemove event
3. Code reads your mouse position
4. Draws a line from your last position to your new position
5. Sends that line to the server
6. Server saves it in history
7. Server sends it to everyone (including you, to confirm)
8. Everyone draws the same line on their canvas

### The Actual Data

When you draw, this is what gets sent:

```javascript
{
  type: 'draw',
  userId: 'socket-id-xyz',
  color: '#000000',
  width: 2,
  points: [[100, 50], [105, 55]],
  isEraser: false,
  strokeId: '1234567890.abc'
}
```

- `points` is just two points: where the line starts and where it ends
- Multiple segments make up one stroke (one continuous line)
- We group segments by `strokeId` so undo can remove the whole stroke

### Why Two Points Per Segment?

We could send every single pixel, but that's wasteful. Sending start and end points lets us redraw the line perfectly between them. The math is simple and fast.

## Server History Management

The server keeps an array of every operation that's happened:

```javascript
operations = [
  { type: 'draw', points: [...], strokeId: 'abc', ... },
  { type: 'draw', points: [...], strokeId: 'abc', ... },
  { type: 'draw', points: [...], strokeId: 'def', ... },
  { type: 'draw', points: [...], strokeId: 'def', ... },
  { type: 'draw', points: [...], strokeId: 'def', ... }
]
```

There's a pointer that tracks where we are:

```
Normal state (pointer at end):
[op1, op2, op3, op4, op5]
                        ^-- pointer here

After undo (pointer moves back):
[op1, op2, op3, op4, op5]
          ^-- pointer here now

After redo (pointer moves forward):
[op1, op2, op3, op4, op5]
                    ^-- pointer here
```

When you undo, we move the pointer backward but only remove complete strokes (all operations with the same strokeId). When you redo, we move forward.

If you undo and then draw something new, we throw away everything that was after the pointer:

```
Start: [op1, op2, op3, op4, op5]
Undo twice: [op1, op2, op3, op4, op5]  <- pointer at op3
Draw new: [op1, op2, op3, new_op1, new_op2]  <- op4 and op5 are gone
```

This is how undo/redo works in pretty much every app.

## User Colors - Keeping Track of People

When you first connect, the server doesn't know who you are. So it does this:

1. You connect
2. Server picks a color from its color palette (8 colors)
3. Server tells you "you are color #FF6B6B"
4. Server broadcasts to everyone "new person with color #FF6B6B"
5. Other people's code stores that color
6. When they see cursor movement from you, they use your color to draw your cursor dot

Colors cycle through the palette. Person 1 gets red, person 2 gets teal, person 3 gets blue, etc. If person 9 connects, they cycle back to red (but the IDs are different so we know it's not person 1).

The palette is hardcoded:
```javascript
const userColors = [
  '#FF6B6B',  // red
  '#4ECDC4',  // teal
  '#45B7D1',  // blue
  '#FFA07A',  // salmon
  '#98D8C8',  // mint
  '#F7DC6F',  // yellow
  '#BB8FCE',  // purple
  '#85C1E2',  // light blue
];
```

## Cursor Tracking - Showing Where People Are

When you move your mouse, we could send every single movement. But that's hundreds of events per second. Instead:

1. Mouse moves
2. Check: has it been 40 milliseconds since we last sent a cursor update?
3. If no, ignore it (don't send)
4. If yes, send the position to the server
5. Server sends it to everyone else
6. Everyone draws a colored dot at that position

The 40 millisecond throttle is the key. It reduces cursor updates from ~100 per second to ~25 per second. Still smooth to the eye, but doesn't overwhelm the network.

When someone disconnects, we send a `cursor_left` event so we can erase their dot immediately instead of waiting for it to time out.

## Undo & Redo - Why It's Stroke-Based

When you click undo, you probably expect your entire last stroke to disappear. Not just the last tiny segment.

So when undoing, we find the pointer location, then scan backward looking for strokes with the same `strokeId`, and remove all of them at once.

Example:
```
User draws stroke A (3 segments): [A1, A2, A3]
User draws stroke B (2 segments): [A1, A2, A3, B1, B2]
User clicks undo
Result: [A1, A2, A3]  <-- entire B is gone
```

Why not just remove the last operation? Because a single "stroke" from the user's perspective is multiple operations in our system. We need to group them by strokeId to match user expectations.

## The Canvas Redraw on Undo

When undo happens:
1. Client clicks undo button
2. Client sends 'undo' message to server
3. Server moves pointer backward (removing complete strokes)
4. Server sends ALL operations from the start up to the new pointer
5. Client clears canvas completely
6. Client redraws all those operations

Yes, we redraw the entire canvas. This might seem inefficient, but it's actually simpler and more reliable than trying to track "which operation to remove visually". The canvas is fast enough that this is not a bottleneck for reasonable drawing amounts.

## WebSocket Protocol

We use Socket.io for communication. Here are the main messages:

**Client sends:**
- `draw_line` - "I drew a line"
- `cursor_move` - "My cursor is at position X,Y"
- `undo` - "Remove my last stroke"
- `redo` - "Bring back my last stroke"

**Server sends:**
- `init` - "Here's all the current drawings and your ID"
- `draw_line` - "Someone drew a line"
- `cursor_update` - "Someone's cursor moved"
- `cursor_left` - "Someone disconnected"
- `user_list` - "Here's everyone connected and their colors"
- `canvas_sync` - "Here's the new state after undo/redo"

## Preventing Duplicate Drawing

A potential bug: when you draw, you draw it locally, then the server sends it back to you. Do you draw it twice?

No. The client has duplicate detection:

```javascript
function isSameSegment(op1, op2) {
  // Check if they're the same operation (same ID, same points)
  return op1.id === op2.id && 
         op1.points[0] === op2.points[0] &&
         op1.points[1] === op2.points[1];
}

// When server sends draw_line back:
if (isSameSegment(operation, lastSentOperation)) {
  // Skip it, we already drew it
} else {
  // Draw it normally
}
```

This way, your strokes appear instantly (you draw them locally) but they still stay in sync with everyone else.

## Performance Thoughts

**Current bottleneck:** probably the canvas itself, not the networking. Drawing operations are fast. But if someone draws a million lines, redrawing the canvas on undo gets slow.

**If it gets slow:**
- Could use canvas offscreen buffers
- Could track changes and only redraw affected areas
- Could send more intelligent diffs instead of full redraws
- But for now, full redraw is simple and works fine

**Network:** 25 cursor updates per second per person is tiny. Even 100 people wouldn't stress the network. Only thing that could get big is if people draw really fast with thick brushes.

## Scalability

**Local (single server):**
- Works fine up to hundreds of people
- Node.js can handle it

**Internet scale (thousands of people):**
- Would need load balancing
- Would need a database for persistence
- Would probably split into rooms (each room is a separate canvas)
- Might want Redis for broadcast optimization

**For an assignment or small group project:** Current setup is perfect. It's simple, understandable, and works.

## Why We Made Certain Choices

**Full canvas redraw instead of surgical removal:**
Simple. Reliable. Fast enough. Premature optimization is the root of all evil.

**Stroke-based undo instead of operation-based:**
Matches user expectations. When someone says "undo", they mean undo the action they took, not undo the system operation.

**Cursor throttling:**
Prevents network flooding. 40ms is a sweet spot - smooth enough to look natural, but not so frequent that it overwhelms the socket.

**Two-point segments:**
Good compression. Simple math. Fast rendering.

**Color palette cycling:**
Cheap way to give people identity without needing a login system.

**Separate cursor canvas:**
Keeps cursor rendering from interfering with drawing. Cursors aren't part of the saved drawing, just a temporary UI element.

## Deployment

This app is deployed on Railway. Both the backend (Node.js server) and frontend (static HTML/CSS/JS) run on a single Railway service.

**How it works:**
- Express serves the client files (HTML, CSS, JS) as static content from the `/client` folder
- Socket.io handles WebSocket connections on the same port
- The server automatically listens on the port Railway assigns (via `process.env.PORT`)
- No configuration needed — Railway detects the Node.js project and runs `npm start`

**To deploy your own:**
1. Push to GitHub
2. Go to railway.app and connect your repo
3. Railway auto-deploys and gives you a live URL
4. Share the URL with anyone

The live version at https://collabarative-canvas-production.up.railway.app/ uses the exact same code, just running on Railway's servers instead of localhost.

## Testing It

Open two browser tabs, both on localhost:3000. In one tab, draw something. Watch it appear in the other tab instantly. Try undoing - it removes the whole stroke. Move your mouse in one tab - you should see a colored dot following in the other.

That's basically the whole system working.
