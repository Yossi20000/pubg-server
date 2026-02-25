const express = require('express');
const { WebSocketServer } = require('ws');
const http = require('http');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

app.use(express.static('public'));
app.use(express.json());

let gameState = null;
let timerState = { totalSeconds: 600, remaining: 600, running: false };
let timerInterval = null;

function broadcast(data) {
  const msg = JSON.stringify(data);
  wss.clients.forEach(client => {
    if (client.readyState === 1) client.send(msg);
  });
}

function timerTick() {
  if (!timerState.running) return;
  timerState.remaining--;
  if (timerState.remaining <= 0) {
    timerState.remaining = 0;
    timerState.running = false;
    clearInterval(timerInterval);
    timerInterval = null;
  }
  broadcast({ type: 'timer', timer: timerState });
}

app.get('/api/state', (req, res) => {
  res.json({ state: gameState, timer: timerState });
});

app.post('/api/state', (req, res) => {
  gameState = req.body.state;
  broadcast({ type: 'state', state: gameState });
  res.json({ ok: true });
});

app.post('/api/timer', (req, res) => {
  const { action, minutes, seconds } = req.body;
  if (action === 'set') {
    timerState.totalSeconds = (minutes||0)*60 + (seconds||0);
    timerState.remaining = timerState.totalSeconds;
    timerState.running = false;
    clearInterval(timerInterval); timerInterval = null;
  } else if (action === 'start') {
    if (!timerState.running && timerState.remaining > 0) {
      timerState.running = true;
      timerInterval = setInterval(timerTick, 1000);
    }
  } else if (action === 'pause') {
    timerState.running = false;
    clearInterval(timerInterval); timerInterval = null;
  } else if (action === 'reset') {
    timerState.running = false;
    clearInterval(timerInterval); timerInterval = null;
    timerState.remaining = timerState.totalSeconds;
  }
  broadcast({ type: 'timer', timer: timerState });
  res.json({ ok: true });
});

wss.on('connection', ws => {
  ws.send(JSON.stringify({ type: 'init', state: gameState, timer: timerState }));
  ws.on('error', () => {});
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Server running on port ${PORT}`));
