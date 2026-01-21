const path = require('path');
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const createDrawingState = require('./drawing-state');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const drawingState = createDrawingState();

const userColors = [
    '#FF6B6B',//some of my favorite colors
    '#4ECDC4',
    '#45B7D1',
    '#FFA07A',
    '#98D8C8',
    '#F7DC6F',
    '#BB8FCE',
    '#85C1E2',
];
const connectedUsers = {};
let colorIndex = 0;

app.use(express.static(path.join(__dirname, '..', 'client')));

function getUserInfo(socketId) {
    if (!connectedUsers[socketId]) {
        connectedUsers[socketId] = {
            id: socketId,
            color: userColors[colorIndex % userColors.length],
        };
        colorIndex++;
    }
    return connectedUsers[socketId];
}

function broadcastUserList() {
    const users = Object.values(connectedUsers).map(user => ({
        id: user.id,
        color: user.color,
    }));
    io.emit('user_list', { users });
}

io.on('connection', (socket) => {
    console.log('user connected:', socket.id);

    const user = getUserInfo(socket.id);
    socket.emit('init', {
        operations: drawingState.getOperations(),
        userId: socket.id,
        userColor: user.color,
    });

    broadcastUserList();

    socket.on('draw_line', (operation) => {
        if (!operation || !operation.points || operation.points.length !== 2) {
            return;
        }
        const savedOperation = drawingState.addOperation({
            type: 'draw',
            userId: socket.id,
            color: operation.color || 'black',
            width: operation.width || 2,
            points: operation.points,
            isEraser: operation.isEraser || false,
            strokeId: operation.strokeId || null,
        });
        io.emit('draw_line', savedOperation);
    });

    socket.on('cursor_move', (position) => {
        const userInfo = connectedUsers[socket.id];
        if (!userInfo || !position || position.length !== 2) {
            return;
        }
        socket.broadcast.emit('cursor_update', {
            userId: socket.id,
            position,
            color: userInfo.color,
        });
    });

    socket.on('undo', () => {
        drawingState.undo();
        const operations = drawingState.getOperations();
        io.emit('canvas_sync', { operations });
    });

    socket.on('redo', () => {
        drawingState.redo();
        const operations = drawingState.getOperations();
        io.emit('canvas_sync', { operations });
    });

    socket.on('disconnect', () => {
        console.log('user disconnected:', socket.id);
        delete connectedUsers[socket.id];
        broadcastUserList();
        io.emit('cursor_left', { userId: socket.id });
    });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

