const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const { v4: uuidv4 } = require('uuid');
const { GameRoom } = require('./game-room');

const app = express();
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

app.use(express.static('public'));

// Store active rooms
const rooms = new Map();
// Store client -> room mappings
const clientRoom = new Map();

wss.on('connection', (ws, req) => {
  const clientId = uuidv4().slice(0, 8);
  ws.clientId = clientId;
  console.log(`Client connected: ${clientId}`);

  ws.on('message', (data) => {
    try {
      const msg = JSON.parse(data);
      handleMessage(ws, clientId, msg);
    } catch (e) {
      console.error(`Invalid message from ${clientId}:`, e);
    }
  });

  ws.on('close', () => {
    console.log(`Client disconnected: ${clientId}`);
    const roomId = clientRoom.get(clientId);
    if (roomId && rooms.has(roomId)) {
      const room = rooms.get(roomId);
      room.handleDisconnect(clientId);
      if (room.isEmpty()) {
        rooms.delete(roomId);
      }
    }
    clientRoom.delete(clientId);
  });

  // Send welcome
  ws.send(JSON.stringify({
    type: 'welcome',
    clientId
  }));
});

function handleMessage(ws, clientId, msg) {
  switch (msg.type) {
    case 'join':
      handleJoin(ws, clientId, msg);
      break;
    case 'create_room':
      handleCreateRoom(ws, clientId, msg);
      break;
    case 'ready':
      handleReady(ws, clientId);
      break;
    case 'play_cards':
      handlePlayCards(ws, clientId, msg);
      break;
    case 'pass':
      handlePass(ws, clientId);
      break;
    case 'tribute':
      handleTribute(ws, clientId, msg);
      break;
    case 'leave_room':
      handleLeaveRoom(ws, clientId);
      break;
    case 'chat':
      handleChat(ws, clientId, msg);
      break;
    case 'surrender':
      handleSurrender(ws, clientId);
      break;
    default:
      console.log(`Unknown message type: ${msg.type}`);
  }
}

function handleCreateRoom(ws, clientId, msg) {
  if (clientRoom.has(clientId)) {
    ws.send(JSON.stringify({ type: 'error', message: '已在房间中' }));
    return;
  }

  const roomId = msg.roomId || generateRoomCode();
  if (rooms.has(roomId)) {
    ws.send(JSON.stringify({ type: 'error', message: '房间号已存在' }));
    return;
  }

  const room = new GameRoom(roomId);
  rooms.set(roomId, room);

  room.addPlayer(clientId, msg.playerName || `玩家${clientId.slice(0,4)}`, ws);
  clientRoom.set(clientId, roomId);

  room.broadcast({
    type: 'room_created',
    roomId,
    players: room.getPlayerInfo(),
    needMore: 4 - room.getPlayerCount()
  });
}

function handleJoin(ws, clientId, msg) {
  if (clientRoom.has(clientId)) {
    ws.send(JSON.stringify({ type: 'error', message: '已在房间中' }));
    return;
  }

  const roomId = msg.roomId;
  if (!rooms.has(roomId)) {
    ws.send(JSON.stringify({ type: 'error', message: '房间不存在' }));
    return;
  }

  const room = rooms.get(roomId);

  // 如果房间已满但有空闲机器人位置，用真人替换机器人
  if (room.getPlayerCount() >= 4) {
    if (room.getHumanCount() >= 4) {
      ws.send(JSON.stringify({ type: 'error', message: '房间已满' }));
      return;
    }
    // 替换机器人
    room.replaceBotWithPlayer(clientId, msg.playerName || `玩家${clientId.slice(0,4)}`, ws);
  } else {
    room.addPlayer(clientId, msg.playerName || `玩家${clientId.slice(0,4)}`, ws);
  }
  clientRoom.set(clientId, roomId);

  room.broadcast({
    type: 'player_joined',
    roomId,
    players: room.getPlayerInfo(),
    needMore: 4 - room.getHumanCount()
  });
}

function handleReady(ws, clientId) {
  const roomId = clientRoom.get(clientId);
  if (!roomId || !rooms.has(roomId)) return;

  const room = rooms.get(roomId);
  room.setReady(clientId);

  room.broadcast({
    type: 'player_ready',
    playerId: clientId,
    readyCount: room.getReadyCount(),
    players: room.getPlayerInfo()
  });

  // 只要有1个真人玩家准备就自动开始（机器人自动补位）
  if (room.getHumanCount() >= 1 && room.getReadyCount() >= room.getHumanCount()) {
    room.startGame();
  }
}

function handlePlayCards(ws, clientId, msg) {
  const roomId = clientRoom.get(clientId);
  if (!roomId || !rooms.has(roomId)) return;

  const room = rooms.get(roomId);
  const result = room.playCards(clientId, msg.cardIds);

  if (result.success) {
    room.broadcast(result.data);
  } else {
    ws.send(JSON.stringify({ type: 'error', message: result.message }));
  }
}

function handlePass(ws, clientId) {
  const roomId = clientRoom.get(clientId);
  if (!roomId || !rooms.has(roomId)) return;

  const room = rooms.get(roomId);
  const result = room.passTurn(clientId);

  if (result.success) {
    room.broadcast(result.data);
  } else {
    ws.send(JSON.stringify({ type: 'error', message: result.message }));
  }
}

function handleTribute(ws, clientId, msg) {
  const roomId = clientRoom.get(clientId);
  if (!roomId || !rooms.has(roomId)) return;

  const room = rooms.get(roomId);
  const result = room.submitTribute(clientId, msg.cardIds);

  if (result.success) {
    room.broadcast(result.data);
  } else {
    ws.send(JSON.stringify({ type: 'error', message: result.message }));
  }
}

function handleLeaveRoom(ws, clientId) {
  handleLeaveRoom(ws, clientId);
}

function handleChat(ws, clientId, msg) {
  const roomId = clientRoom.get(clientId);
  if (!roomId || !rooms.has(roomId)) return;

  const room = rooms.get(roomId);
  room.broadcast({
    type: 'chat',
    playerId: clientId,
    playerName: room.getPlayerName(clientId),
    content: msg.content,
    timestamp: Date.now()
  });
}

function handleSurrender(ws, clientId) {
  const roomId = clientRoom.get(clientId);
  if (!roomId || !rooms.has(roomId)) return;

  const room = rooms.get(roomId);
  const result = room.surrender(clientId);

  if (result.success) {
    room.broadcast(result.data);
  } else {
    ws.send(JSON.stringify({ type: 'error', message: result.message }));
  }
}

function handleLeaveRoom(ws, clientId) {
  const roomId = clientRoom.get(clientId);
  if (!roomId || !rooms.has(roomId)) return;

  const room = rooms.get(roomId);
  room.removePlayer(clientId);
  clientRoom.delete(clientId);

  room.broadcast({
    type: 'player_left',
    playerId: clientId,
    players: room.getPlayerInfo()
  });

  if (room.isEmpty()) {
    rooms.delete(roomId);
  } else if (room.gameInProgress()) {
    room.broadcast({ type: 'game_abandoned', message: '有玩家离开，游戏终止' });
    room.reset();
  }
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const PORT = process.env.PORT || 3001;
server.listen(PORT, () => {
  console.log(`掼蛋服务器运行在端口 ${PORT}`);
});
