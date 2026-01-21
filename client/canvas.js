// client/canvas.js

function createCanvas() {
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  let onResizeCallback = null;

  function resize() {
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;

    // notify that canvas was resized and needs redraw
    if (onResizeCallback) {
      onResizeCallback();
    }
  }

  // make canvas fill the window under toolbar
  function initSize() {
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    resize();
    window.addEventListener('resize', resize);
  }

  function clear() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  function drawLine(op) {
    const [start, end] = op.points;

    if (op.isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = op.color;
    }

    ctx.lineWidth = op.width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(start[0], start[1]);
    ctx.lineTo(end[0], end[1]);
    ctx.stroke();

    ctx.globalCompositeOperation = 'source-over';
  }

  function setOnResizeCallback(callback) {
    onResizeCallback = callback;
  }

  return {
    initSize,
    clear,
    drawLine,
    canvas,
    setOnResizeCallback,
  };
}
