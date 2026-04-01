const canvas = document.getElementById('tetris-canvas');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');

const scoreElement = document.getElementById('score');
const linesElement = document.getElementById('lines');
const levelElement = document.getElementById('level');
const finalScoreElement = document.getElementById('final-score');

const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');

// Game Constants
const ROWS = 20;
const COLS = 10;
const BLOCK_SIZE = 30; // 300 / 10
const NEXT_BLOCK_SIZE = 24;

// Scaled for canvas drawing
ctx.scale(BLOCK_SIZE, BLOCK_SIZE);
nextCtx.scale(NEXT_BLOCK_SIZE, NEXT_BLOCK_SIZE);

// Tetromino Colors (Neon)
const COLORS = [
  null,
  '#0ff', // I - Cyan
  '#00f', // J - Blue
  '#f90', // L - Orange
  '#ff0', // O - Yellow
  '#0f0', // S - Green
  '#90f', // T - Purple
  '#f00'  // Z - Red
];

// Tetromino Matrices
const TETROMINOS = [
  [], // 0
  [ // I (1)
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0]
  ],
  [ // J (2)
    [2, 0, 0],
    [2, 2, 2],
    [0, 0, 0]
  ],
  [ // L (3)
    [0, 0, 3],
    [3, 3, 3],
    [0, 0, 0]
  ],
  [ // O (4)
    [4, 4],
    [4, 4]
  ],
  [ // S (5)
    [0, 5, 5],
    [5, 5, 0],
    [0, 0, 0]
  ],
  [ // T (6)
    [0, 6, 0],
    [6, 6, 6],
    [0, 0, 0]
  ],
  [ // Z (7)
    [7, 7, 0],
    [0, 7, 7],
    [0, 0, 0]
  ]
];

// Game State
let board = [];
let piece = null;
let nextPiece = null;
let dropCounter = 0;
let dropInterval = 1000;
let lastTime = 0;
let score = 0;
let lines = 0;
let level = 1;
let isGameOver = false;
let isPaused = false;
let animationId = null;

// Initialize Board
function createMatrix(w, h) {
  const matrix = [];
  while (h--) {
    matrix.push(new Array(w).fill(0));
  }
  return matrix;
}

function resetGame() {
  board = createMatrix(COLS, ROWS);
  score = 0;
  lines = 0;
  level = 1;
  dropInterval = 1000;
  isGameOver = false;
  updateScore();
  piece = createPiece();
  nextPiece = createPiece();
  drawNext();
  
  startScreen.style.display = 'none';
  gameOverScreen.style.display = 'none';
  
  lastTime = 0;
  // Use performance.now for smooth start
  requestAnimationFrame((time) => {
    lastTime = time;
    if (animationId) cancelAnimationFrame(animationId);
    update(time);
  });
}

function createPiece() {
  const typeId = Math.floor(Math.random() * 7) + 1;
  const matrix = TETROMINOS[typeId].map(row => [...row]);
  return {
    matrix: matrix,
    pos: { x: Math.floor(COLS / 2) - Math.floor(matrix[0].length / 2), y: 0 },
    typeId: typeId
  };
}

// Drawing Logic
function drawMatrix(matrix, offset, context) {
  matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        context.fillStyle = COLORS[value];
        // Glow effect
        context.shadowBlur = 15;
        context.shadowColor = COLORS[value];
        
        context.fillRect(x + offset.x, y + offset.y, 1, 1);
        
        // Inner shadow/border for 3D glass effect
        context.shadowBlur = 0;
        context.fillStyle = 'rgba(255, 255, 255, 0.3)';
        context.fillRect(x + offset.x, y + offset.y, 1, 0.1); // top highlight
        context.fillRect(x + offset.x, y + offset.y, 0.1, 1); // left highlight
        
        context.fillStyle = 'rgba(0, 0, 0, 0.3)';
        context.fillRect(x + offset.x, y + offset.y + 0.9, 1, 0.1); // bottom shade
        context.fillRect(x + offset.x + 0.9, y + offset.y, 0.1, 1); // right shade
      }
    });
  });
}

function draw() {
  // Clear canvas
  ctx.fillStyle = '#0a0a0f'; // Darker background
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  
  // Draw Grid lines (optional for aesthetics)
  ctx.lineWidth = 0.05;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  for (let i = 0; i <= COLS; i++) {
    ctx.beginPath();
    ctx.moveTo(i, 0); ctx.lineTo(i, ROWS); ctx.stroke();
  }
  for (let i = 0; i <= ROWS; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i); ctx.lineTo(COLS, i); ctx.stroke();
  }

  drawMatrix(board, { x: 0, y: 0 }, ctx);
  
  // Draw Ghost piece
  if (piece && !isGameOver) {
    let ghostY = piece.pos.y;
    while (!collide({ ...piece, pos: { x: piece.pos.x, y: ghostY + 1 } })) {
      ghostY++;
    }
    ctx.globalAlpha = 0.2;
    drawMatrix(piece.matrix, { x: piece.pos.x, y: ghostY }, ctx);
    ctx.globalAlpha = 1.0;
    
    // Draw Actual piece
    drawMatrix(piece.matrix, piece.pos, ctx);
  }
}

function drawNext() {
  nextCtx.fillStyle = 'rgba(0,0,0,0)';
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  
  if (nextPiece) {
    const offsetX = (5 - nextPiece.matrix[0].length) / 2;
    const offsetY = (5 - nextPiece.matrix.length) / 2;
    drawMatrix(nextPiece.matrix, { x: offsetX, y: offsetY }, nextCtx);
  }
}

// Game Mechanics
function collide(p) {
  const m = p.matrix;
  const o = p.pos;
  for (let y = 0; y < m.length; ++y) {
    for (let x = 0; x < m[y].length; ++x) {
      if (m[y][x] !== 0 &&
         (board[y + o.y] && board[y + o.y][x + o.x]) !== 0) {
        return true;
      }
    }
  }
  return false;
}

function merge(p) {
  p.matrix.forEach((row, y) => {
    row.forEach((value, x) => {
      if (value !== 0) {
        board[y + p.pos.y][x + p.pos.x] = value;
      }
    });
  });
}

function playerDrop() {
  piece.pos.y++;
  if (collide(piece)) {
    piece.pos.y--;
    merge(piece);
    playerReset();
    arenaSweep();
  }
  dropCounter = 0;
}

function playerHardDrop() {
  while (!collide(piece)) {
    piece.pos.y++;
    score += 2; // Hard drop bonus
  }
  piece.pos.y--;
  merge(piece);
  playerReset();
  arenaSweep();
  dropCounter = 0;
  updateScore();
}

function playerMove(dir) {
  piece.pos.x += dir;
  if (collide(piece)) {
    piece.pos.x -= dir;
  }
}

function playerRotate() {
  const pos = piece.pos.x;
  let offset = 1;
  rotate(piece.matrix);
  while (collide(piece)) {
    piece.pos.x += offset;
    offset = -(offset + (offset > 0 ? 1 : -1));
    if (offset > piece.matrix[0].length) {
      rotate(piece.matrix, -1); // Reverse rotate
      piece.pos.x = pos;
      return;
    }
  }
}

function rotate(matrix, dir = 1) {
  for (let y = 0; y < matrix.length; ++y) {
    for (let x = 0; x < y; ++x) {
      [matrix[x][y], matrix[y][x]] = [matrix[y][x], matrix[x][y]];
    }
  }
  if (dir > 0) {
    matrix.forEach(row => row.reverse());
  } else {
    matrix.reverse();
  }
}

function playerReset() {
  piece = nextPiece;
  nextPiece = createPiece();
  drawNext();
  
  if (collide(piece)) {
    isGameOver = true;
    finalScoreElement.innerText = score;
    gameOverScreen.style.display = 'flex';
  }
}

function arenaSweep() {
  let rowCount = 0;
  outer: for (let y = board.length - 1; y >= 0; --y) {
    for (let x = 0; x < board[y].length; ++x) {
      if (board[y][x] === 0) {
        continue outer;
      }
    }
    const row = board.splice(y, 1)[0].fill(0);
    board.unshift(row);
    ++y;
    rowCount++;
  }

  if (rowCount > 0) {
    lines += rowCount;
    // Tetris scoring system
    let lineScore = [0, 100, 300, 500, 800];
    score += lineScore[rowCount] * level;
    
    // Level up every 10 lines
    level = Math.floor(lines / 10) + 1;
    // Speed up
    dropInterval = Math.max(100, 1000 - (level - 1) * 100);
    
    updateScore();
  }
}

function updateScore() {
  scoreElement.innerText = score;
  linesElement.innerText = lines;
  levelElement.innerText = level;
}

function update(time = 0) {
  if (isGameOver) return;
  
  const deltaTime = time - lastTime;
  lastTime = time;

  dropCounter += deltaTime;
  if (dropCounter > dropInterval) {
    playerDrop();
  }

  draw();
  animationId = requestAnimationFrame(update);
}

// Input Handling
document.addEventListener('keydown', event => {
  if (isGameOver || isPaused) return;
  
  switch (event.keyCode) {
    case 37: // Left
      playerMove(-1); break;
    case 39: // Right
      playerMove(1); break;
    case 40: // Down (Soft Drop)
      playerDrop(); 
      score += 1; // Soft drop bonus
      updateScore();
      break;
    case 38: // Up
    case 88: // X
      playerRotate(); break;
    case 32: // Space
      playerHardDrop(); break;
  }
});

// UI Buttons
startBtn.addEventListener('click', resetGame);
restartBtn.addEventListener('click', resetGame);

// Mobile Controls handling with smooth active state
function addTouch(id, action) {
  const btn = document.getElementById(id);
  
  const trigger = (e) => {
    if(e) e.preventDefault(); // Prevent double firing & scrolling
    if (isGameOver || isPaused) return;
    btn.classList.add('active');
    action();
    draw(); // Force draw immediately for better responsiveness
  };
  
  const release = (e) => {
    if(e) e.preventDefault();
    btn.classList.remove('active');
  };

  btn.addEventListener('touchstart', trigger, {passive: false});
  btn.addEventListener('touchend', release, {passive: false});
  btn.addEventListener('mousedown', trigger);
  btn.addEventListener('mouseup', release);
  btn.addEventListener('mouseleave', release);
}

addTouch('btn-left', () => playerMove(-1));
addTouch('btn-right', () => playerMove(1));
addTouch('btn-rot', () => playerRotate());
addTouch('btn-down', () => playerDrop());
addTouch('btn-drop', () => playerHardDrop());

// Initial Draw
updateScore();
draw();
