// client/websocket.js

function createSocket() {
  const socket = io();

  function onInit(handler) {
    socket.on('init', handler);
  }

  function onDrawLine(handler) {
    socket.on('draw_line', handler);
  }

  function onCanvasSync(handler) {
    socket.on('canvas_sync', handler);
  }

  function onUserList(handler) {
    socket.on('user_list', handler);
  }

  function onCursorUpdate(handler) {
    socket.on('cursor_update', handler);
  }

  function onCursorLeft(handler) {
    socket.on('cursor_left', handler);
  }

  function onConnect(handler) {
    socket.on('connect', handler);
  }

  function onDisconnect(handler) {
    socket.on('disconnect', handler);
  }

  function sendDrawLine(op) {
    socket.emit('draw_line', op);
  }

  function sendUndo() {
    socket.emit('undo');
  }

  function sendRedo() {
    socket.emit('redo');
  }

  function sendCursorMove(position) {
    socket.emit('cursor_move', position);
  }

  return {
    onInit,
    onDrawLine,
    onCanvasSync,
    onUserList,
    onCursorUpdate,
    onCursorLeft,
    onConnect,
    onDisconnect,
    sendDrawLine,
    sendUndo,
    sendRedo,
    sendCursorMove,
  };
}
