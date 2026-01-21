# Collaborative Canvas

A real-time drawing app where multiple people can draw together on the same canvas. Think of it like a shared whiteboard on the internet.

## What You Can Do

- **Draw in real-time** - When you draw something, other people see it instantly
- **See who's drawing** - Small colored dots show where other users are moving their cursors
- **Multiple colors** - Each person gets their own color automatically
- **Undo & Redo** - Made a mistake? Just click undo, it removes your entire stroke
- **Eraser tool** - Don't want to redo the whole thing? Use the eraser instead
- **Brush sizes** - Change how thick or thin your lines are

## Getting Started

Need Node.js version 14 or newer. You can check what you have with:

```bash
node --version
```

First, download the project files and open a terminal in that folder. Then:

```bash
npm install
npm start
```

Now open your web browser and go to `http://localhost:3000`. You should see a white canvas with a toolbar on top.

To test with multiple people, just open a second browser tab and go to the same URL. Draw in one tab and watch it show up in the other tab instantly.

## How to Use It

**Drawing:**
1. Click and drag your mouse to draw
2. Release to finish the line

**Colors:**
- Click the color box to pick a new color
- Your brush will switch from eraser mode (if it was on) back to drawing

**Width:**
- Use the slider to make lines thicker or thinner
- 1 is thin, 20 is very thick

**Eraser:**
- Click the eraser button to turn it on (it gets brighter)
- Click again to turn it off and go back to drawing
- When you erase, it still removes the whole stroke, not just parts of it

**Undo & Redo:**
- Click undo to remove your last stroke
- Click redo to bring it back
- Works great if you make a mistake but don't want to erase manually

**Seeing Others:**
- Small dots appear where other people are moving their mouse
- The dots are the color that person is assigned
- When someone leaves, their dot disappears

## Folder Structure

```
client/
  index.html         - The page that loads in the browser
  main.js            - Handles drawing, mouse clicks, buttons
  canvas.js          - Actually draws lines on the canvas
  websocket.js       - Talks to the server over the internet
  style.css          - Makes it look nice

server/
  server.js          - The main server that everyone connects to
  drawing-state.js   - Keeps track of all the drawing history

package.json         - Tells npm what to install
```

## Troubleshooting

**Can't connect to server?**
- Make sure you ran `npm start` and didn't close the terminal
- Check that you're going to `http://localhost:3000` not `https://`
- Try closing and reopening your browser tab

**Drawing isn't showing up in other tabs?**
- Make sure they're both on `http://localhost:3000`
- Try refreshing the page
- Check your internet connection (even local networks can be flaky)

**Lines look weird or jumpy?**
- This usually means your computer is slow or your network is busy
- It should smooth out after a second or two

**Undo is removing way too much?**
- That's actually correct - undo removes your entire last stroke, not just one line
- If you want to erase parts, use the eraser tool instead

## For Development

If you're making changes to the code, use:

```bash
npm run dev
```

This uses nodemon, which automatically restarts the server when you save files. Makes testing faster.

## Known Limitations

- No saving drawings - when you refresh the page, it's gone
- Works best with a decent internet connection
- Doesn't work on phones or tablets (mouse-only)
- If you have tons of people drawing really fast, it might get slow
- Eraser only works on things drawn after it was invented (can't erase strokes from before you turn it on... wait, that's how erasers work in real life too)

## Ideas for the Future

- Save drawings to a database
- Export as an image
- Different brush styles (chalk, marker, etc.)
- Text tool for writing
- Shape tool for boxes and circles
- Mobile support with touch
- Multiple canvases/rooms
- See other people's cursors with usernames

## Questions?

The code is pretty straightforward. Check out ARCHITECTURE.md if you want to understand how everything works under the hood.
