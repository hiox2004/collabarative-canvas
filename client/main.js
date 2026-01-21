// client/main.js

const canvasApi = createCanvas();
const socketApi = createSocket();

let isDrawing = false;
let lastPoint = null;
let currentColor = '#000000';
let currentWidth = 2;
let isEraser = false;
let allOperations = [];
let currentStrokeId = null;
let userId = null;
let userColor = null;
let connectedUsers = {};
let remoteCursors = {};
let isConnected = false;
let lastCursorSent = 0;
const CURSOR_THROTTLE_MS = 40;

// init canvas size
canvasApi.initSize();

// redraw all operations when canvas is resized
function redrawAll() {
  canvasApi.clear();
  allOperations.forEach((op) => {
    canvasApi.drawLine(op);
  });
  resizeCursorLayer();
  drawAllCursors();
}

canvasApi.setOnResizeCallback(redrawAll);

const colorPicker = document.getElementById('colorPicker');
const widthSlider = document.getElementById('widthSlider');
const undoBtn = document.getElementById('undoBtn');
const redoBtn = document.getElementById('redoBtn');
const eraserBtn = document.getElementById('eraserBtn');
const statusText = document.getElementById('statusText');
const usersOnline = document.getElementById('usersOnline');

colorPicker.addEventListener('input', () => {
  currentColor = colorPicker.value;
  isEraser = false;
  eraserBtn.style.opacity = '0.5';
});

widthSlider.addEventListener('input', () => {
  currentWidth = parseInt(widthSlider.value, 10);
});

undoBtn.addEventListener('click', () => {
  socketApi.sendUndo();
});

redoBtn.addEventListener('click', () => {
  socketApi.sendRedo();
});

eraserBtn.addEventListener('click', () => {
  isEraser = !isEraser;
  if (isEraser) {
    eraserBtn.style.opacity = '1';
  } else {
    eraserBtn.style.opacity = '0.5';
  }
});

const canvas = canvasApi.canvas;
const cursorCanvas = document.getElementById('cursorLayer');
const cursorCtx = cursorCanvas.getContext('2d');

function resizeCursorLayer() {
  cursorCanvas.width = canvas.width;
  cursorCanvas.height = canvas.height;
}

function drawCursorDot(position, color) {
  if (!position) return;
  const [x, y] = position;
  const size = 10;

  cursorCtx.fillStyle = color;
  cursorCtx.beginPath();
  cursorCtx.arc(x, y, size / 2, 0, Math.PI * 2);
  cursorCtx.fill();

  cursorCtx.strokeStyle = '#fff';
  cursorCtx.lineWidth = 2;
  cursorCtx.beginPath();
  cursorCtx.arc(x, y, size / 2, 0, Math.PI * 2);
  cursorCtx.stroke();
}

function drawAllCursors() {
  cursorCtx.clearRect(0, 0, cursorCanvas.width, cursorCanvas.height);
  Object.values(remoteCursors).forEach((cursor) => {
    drawCursorDot(cursor.position, cursor.color);
  });
}

function updateUserDisplay() {
  const users = Object.values(connectedUsers)
    .filter(user => user.id !== userId)
    .map(user => {
      return `<span class="user-indicator"><span class="user-color-dot" style="background-color: ${user.color}"></span></span>`;
    })
    .join('');

  const count = Object.keys(connectedUsers).length;
  usersOnline.innerHTML = users + ` <small>(${count} online)</small>`;
}

canvas.addEventListener('mousedown', (e) => {
  isDrawing = true;
  lastPoint = getPos(e);
  currentStrokeId = Date.now() + Math.random();
});

canvas.addEventListener('mousemove', (e) => {
  const currentPoint = getPos(e);

  if (isConnected) {
    const now = Date.now();
    if (now - lastCursorSent > CURSOR_THROTTLE_MS) {
      socketApi.sendCursorMove(currentPoint);
      lastCursorSent = now;
    }
  }

  if (!isDrawing) return;

  const op = {
    color: isEraser ? '#ffffff' : currentColor,
    width: currentWidth,
    points: [lastPoint, currentPoint],
    isEraser: isEraser,
    strokeId: currentStrokeId,
  };

  // draw locally
  canvasApi.drawLine(op);
  // add to local operations immediately
  allOperations.push(op);
  // send to server
  socketApi.sendDrawLine(op);

  lastPoint = currentPoint;
});

canvas.addEventListener('mouseup', () => {
  isDrawing = false;
  lastPoint = null;
  currentStrokeId = null;
});

canvas.addEventListener('mouseleave', () => {
  isDrawing = false;
  lastPoint = null;
});

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  return [e.clientX - rect.left, e.clientY - rect.top];
}

// socket events

socketApi.onInit((data) => {
  userId = data.userId || null;
  userColor = data.userColor || null;
  allOperations = data.operations || [];
  redrawAll();
  statusText.textContent = 'Ready';
  statusText.style.color = '#27ae60';
});

socketApi.onDrawLine((op) => {
  if (!op || !op.id) return;

  const exists = allOperations.some(existing => existing.id === op.id);
  if (exists) return;

  const localIndex = allOperations.findIndex(existing => isSameSegment(existing, op));
  if (localIndex !== -1) {
    allOperations[localIndex] = op;
  } else {
    allOperations.push(op);
  }

  canvasApi.drawLine(op);
});

socketApi.onCanvasSync((data) => {
  allOperations = data.operations || [];
  redrawAll();
});

socketApi.onUserList((data) => {
  connectedUsers = {};
  (data.users || []).forEach(user => {
    connectedUsers[user.id] = { id: user.id, color: user.color };
  });
  updateUserDisplay();
});

socketApi.onCursorUpdate((data) => {
  if (!data || !data.userId || !data.position) return;
  if (data.userId === userId) return;

  remoteCursors[data.userId] = {
    position: data.position,
    color: data.color || '#000000',
  };

  drawAllCursors();
});

socketApi.onCursorLeft((data) => {
  if (!data || !data.userId) return;
  delete remoteCursors[data.userId];
  drawAllCursors();
});

socketApi.onConnect(() => {
  isConnected = true;
  statusText.textContent = 'Connected';
  statusText.style.color = '#27ae60';
});

socketApi.onDisconnect(() => {
  isConnected = false;
  statusText.textContent = 'Disconnected - reconnecting...';
  statusText.style.color = '#e74c3c';
});

function isSameSegment(a, b) {
  if (!a || !b) return false;
  if (a.strokeId && b.strokeId && a.strokeId !== b.strokeId) return false;
  if (!a.points || !b.points) return false;

  const [aStart, aEnd] = a.points;
  const [bStart, bEnd] = b.points;

  return (
    aStart[0] === bStart[0] &&
    aStart[1] === bStart[1] &&
    aEnd[0] === bEnd[0] &&
    aEnd[1] === bEnd[1] &&
    a.color === b.color &&
    a.width === b.width &&
    a.isEraser === b.isEraser
  );
}
