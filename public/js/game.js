/**
 * 掼蛋前端 - 游戏客户端
 */

// ========== 状态 ==========
let ws = null;
let myClientId = null;
let myName = '';
let myTeam = -1;
let myPosition = -1;
let myHand = [];
let myHandIds = [];
let selectedCards = new Set();
let currentRoomId = null;
let currentLevel = 2;
let isFirstTurn = false;
let canPass = false;
let lastHandInfo = null;
let tributeCards = [];

// ========== WebSocket ==========
function connectWebSocket() {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = location.host || 'localhost:3000';
  ws = new WebSocket(`${protocol}//${host}/ws`);

  ws.onopen = () => {
    console.log('WebSocket connected');
  };

  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    handleMessage(msg);
  };

  ws.onclose = () => {
    console.log('WebSocket disconnected');
    showToast('连接断开，正在重连...');
    setTimeout(connectWebSocket, 2000);
  };

  ws.onerror = (err) => {
    console.error('WebSocket error:', err);
  };
}

function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function handleMessage(msg) {
  switch (msg.type) {
    case 'welcome':
      myClientId = msg.clientId;
      break;

    case 'room_created':
      currentRoomId = msg.roomId;
      showPage('lobby');
      updatePlayerList(msg.players);
      document.getElementById('displayRoomId').textContent = msg.roomId;
      break;

    case 'player_joined':
      updatePlayerList(msg.players);
      showToast(`${msg.players[msg.players.length - 1]?.name || '新玩家'} 加入了房间`);
      break;

    case 'player_ready':
      updatePlayerList(msg.players);
      break;

    case 'game_start':
      currentLevel = msg.currentLevel;
      document.getElementById('currentLevel').textContent = msg.currentLevel;
      document.getElementById('roundInfo').textContent = `第${msg.round}局`;
      showPage('game');
      break;

    case 'deal':
      myHand = msg.hand;
      myHandIds = msg.handIds;
      myTeam = msg.team;
      myPosition = msg.position;
      myName = msg.playerName;
      selectedCards.clear();
      updateMyHand();
      updateOpponents(msg);
      updateTeamBadge();
      break;

    case 'turn_start':
      document.getElementById('currentLevel').textContent = msg.currentLevel;
      updateTurnIndicator(msg.currentPlayer);
      break;

    case 'your_turn':
      canPass = msg.canPass;
      lastHandInfo = msg.lastHand;
      isFirstTurn = !msg.lastHand;
      document.getElementById('btnPass').style.display = canPass ? 'inline-block' : 'none';
      updateTurnIndicator(msg.currentPlayer);
      showToast('轮到你出牌');
      break;

    case 'play_cards':
      updatePlayedCards(msg);
      updateOpponentHandCount(msg);
      updateTurnIndicator(msg.currentPlayer);
      if (msg.playerId !== myClientId) {
        // 别人出牌，更新我的可操作状态
        canPass = true;
        isFirstTurn = false;
        document.getElementById('btnPass').style.display = 'inline-block';
      } else {
        // 自己出牌后
        selectedCards.clear();
        updateMyHand();
        canPass = false;
        document.getElementById('btnPass').style.display = 'none';
      }
      break;

    case 'player_pass':
      updatePassIndicator(msg);
      updateTurnIndicator(msg.currentPlayer);
      break;

    case 'game_end':
      showGameResult(msg);
      break;

    case 'new_round':
      currentLevel = msg.currentLevel;
      document.getElementById('currentLevel').textContent = msg.currentLevel;
      document.getElementById('roundInfo').textContent = `第${msg.round}局`;
      break;

    case 'error':
      showToast(msg.message);
      break;

    case 'chat':
      appendChatMessage(msg);
      break;

    case 'game_abandoned':
      showToast(msg.message);
      showPage('lobby');
      break;

    case 'player_left':
      updatePlayerList(msg.players);
      showToast(`${msg.playerId} 离开了房间`);
      break;

    case 'tribute':
      showTributePage(msg);
      break;

    default:
      console.log('Unknown message:', msg.type);
  }
}

// ========== 页面切换 ==========
function showPage(pageId) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  const page = document.getElementById(`page-${pageId}`);
  if (page) page.classList.add('active');
}

// ========== 创建/加入房间 ==========
function createRoom() {
  myName = document.getElementById('playerName').value.trim() || `玩家${Math.floor(Math.random() * 9999)}`;
  send({
    type: 'create_room',
    playerName: myName
  });
}

function joinRoom() {
  const roomId = document.getElementById('roomIdInput').value.trim().toUpperCase();
  if (!roomId) {
    showToast('请输入房间号');
    return;
  }
  myName = document.getElementById('playerName').value.trim() || `玩家${Math.floor(Math.random() * 9999)}`;
  send({
    type: 'join',
    roomId,
    playerName: myName
  });
}

function leaveRoom() {
  send({ type: 'leave_room' });
  currentRoomId = null;
  myHand = [];
  selectedCards.clear();
  showPage('home');
}

function toggleReady() {
  send({ type: 'ready' });
}

function shareRoom() {
  const roomId = document.getElementById('displayRoomId').textContent;
  const url = `${location.origin}${location.pathname}?room=${roomId}`;
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => {
      showToast('房间链接已复制');
    });
  } else {
    showToast(`房间号: ${roomId}`);
  }
}

// ========== 玩家列表 ==========
function updatePlayerList(players) {
  const list = document.getElementById('playerList');
  list.innerHTML = '';
  players.forEach(p => {
    const card = document.createElement('div');
    card.className = 'player-card';
    card.innerHTML = `
      <div class="avatar">${p.name.charAt(0)}</div>
      <div class="info">
        <div class="name">${p.name}</div>
        <div class="team">${p.team === 0 ? '东&西队' : '南&北队'}</div>
      </div>
      <div class="status ${p.ready ? 'ready' : 'waiting'}">${p.ready ? '已准备' : '等待中'}</div>
    `;
    list.appendChild(card);
  });
}

// ========== 手牌渲染 ==========
function updateMyHand() {
  const container = document.getElementById('handCards');
  container.innerHTML = '';

  myHand.forEach(card => {
    const el = document.createElement('div');
    const isRed = card.suit === 'heart' || card.suit === 'diamond';
    el.className = `card ${isRed ? 'red' : 'black'} ${selectedCards.has(card.id) ? 'selected' : ''}`;
    el.dataset.cardId = card.id;

    let wildBadge = '';
    if (card.isWild) {
      wildBadge = '<div class="wild-badge">配</div>';
    }

    el.innerHTML = `
      <div class="card-rank">${card.rank}</div>
      <div class="card-suit">${card.suitSymbol}</div>
      ${wildBadge}
    `;

    el.addEventListener('click', () => toggleCardSelection(card.id));
    container.appendChild(el);
  });

  document.getElementById('myName').textContent = myName;
  document.getElementById('myCount').textContent = `${myHand.length}张`;
}

function toggleCardSelection(cardId) {
  if (selectedCards.has(cardId)) {
    selectedCards.delete(cardId);
  } else {
    selectedCards.add(cardId);
  }
  updateMyHand();
}

function clearSelection() {
  selectedCards.clear();
  updateMyHand();
}

function sortHandAction() {
  myHand.sort((a, b) => {
    if (b.value !== a.value) return b.value - a.value;
    const suitOrder = { heart: 0, diamond: 1, spade: 2, club: 3, joker: 4 };
    return (suitOrder[a.suit] || 0) - (suitOrder[b.suit] || 0);
  });
  updateMyHand();
}

function selectHint() {
  // 简化提示: 选中最小的可出牌型
  showToast('提示功能开发中');
}

// ========== 出牌 ==========
function playSelected() {
  if (selectedCards.size === 0) {
    showToast('请先选择要出的牌');
    return;
  }

  const cardIds = Array.from(selectedCards);
  send({
    type: 'play_cards',
    cardIds
  });
}

function passAction() {
  send({ type: 'pass' });
}

// ========== 对手区域 ==========
function updateOpponents(msg) {
  // 简化: 根据 position 更新对手信息
  // position 0 = 自己, 1 = 左边, 2 = 对面, 3 = 右边
  const names = ['', '玩家1', '玩家2', '玩家3'];
  for (let i = 1; i <= 3; i++) {
    document.getElementById(`name${i}`).textContent = names[i] || `玩家${i}`;
    document.getElementById(`count${i}`).textContent = '27张';
    document.getElementById(`finish${i}`).textContent = '';
    const teamBadge = document.getElementById(`team${i}`);
    teamBadge.textContent = '';
    teamBadge.className = 'team-badge';
  }
}

function updateOpponentHandCount(msg) {
  const pos = msg.position;
  if (pos >= 1 && pos <= 3) {
    document.getElementById(`count${pos}`).textContent = `${msg.handCount}张`;
  }
}

function updateTurnIndicator(currentPlayer) {
  // 清除所有高亮
  document.querySelectorAll('.opponent').forEach(el => el.classList.remove('active-turn'));

  // 判断当前出牌的是谁
  if (currentPlayer === myPosition) {
    document.getElementById('turnIndicator').textContent = '🎯 轮到你出牌';
  } else {
    document.getElementById('turnIndicator').textContent = '';
    // 高亮对手
    const oppEl = document.getElementById(`opponent${currentPlayer}`);
    if (oppEl) oppEl.classList.add('active-turn');
  }
}

function updateTeamBadge() {
  const badge = document.getElementById('myTeam');
  badge.textContent = myTeam === 0 ? '东&西' : '南&北';
  badge.className = `team-badge team-${myTeam}`;
}

// ========== 出牌显示 ==========
function updatePlayedCards(msg) {
  const container = document.getElementById('playedCards');
  container.innerHTML = '';

  if (msg.cards && msg.cards.length > 0) {
    msg.cards.forEach(card => {
      const el = document.createElement('div');
      const isRed = card.suit === 'heart' || card.suit === 'diamond';
      el.className = `card ${isRed ? 'red' : 'black'}`;
      el.style.width = '40px';
      el.style.height = '58px';
      el.style.fontSize = '12px';
      el.innerHTML = `
        <div class="card-rank">${card.rank}</div>
        <div class="card-suit">${card.suitSymbol}</div>
      `;
      container.appendChild(el);
    });

    // 显示牌型信息
    if (msg.handInfo) {
      const info = document.createElement('div');
      info.style.cssText = 'width:100%;text-align:center;font-size:11px;color:rgba(255,255,255,0.5);margin-top:4px;';
      info.textContent = `${msg.playerName}: ${msg.handInfo.typeName}${msg.handInfo.isBomb ? ' 💣' : ''}`;
      container.appendChild(info);
    }
  }
}

function updatePassIndicator(msg) {
  const container = document.getElementById('playedCards');
  container.innerHTML = `<div class="empty-play">${msg.playerName} 过牌</div>`;
  document.getElementById('turnIndicator').textContent = '';
}

// ========== 游戏结果 ==========
function showGameResult(msg) {
  showPage('result');

  const title = document.getElementById('resultTitle');
  const info = document.getElementById('resultInfo');
  const order = document.getElementById('finishOrder');

  // 判断自己队伍输赢
  const myFinish = msg.finishOrder.find(f => f.team === myTeam);
  const oppFinish = msg.finishOrder.find(f => f.team !== myTeam);

  if (myFinish && (!oppFinish || myFinish.order < oppFinish.order)) {
    title.textContent = '🎉 胜利！';
    title.style.color = '#27ae60';
  } else {
    title.textContent = '😅 再接再厉';
    title.style.color = '#e74c3c';
  }

  info.innerHTML = `
    <p>当前级数: ${msg.currentLevel} → ${msg.nextLevel}</p>
    <p>${msg.isLevelA ? '恭喜打到A！' : `升级${msg.levelUp}级`}</p>
  `;

  order.innerHTML = '';
  msg.finishOrder.forEach(f => {
    const item = document.createElement('div');
    item.className = 'finish-item';
    item.innerHTML = `
      <span class="order">${f.order}</span>
      <span>${f.name}</span>
      <span style="color:rgba(255,255,255,0.4);font-size:12px">${f.team === 0 ? '东&西队' : '南&北队'}</span>
    `;
    order.appendChild(item);
  });
}

function playAgain() {
  send({ type: 'ready' });
  showPage('lobby');
}

// ========== 进贡 ==========
function showTributePage(msg) {
  showPage('tribute');
  const container = document.getElementById('tributeHand');
  container.innerHTML = '';

  myHand.forEach(card => {
    const el = document.createElement('div');
    const isRed = card.suit === 'heart' || card.suit === 'diamond';
    el.className = `card ${isRed ? 'red' : 'black'}`;
    el.dataset.cardId = card.id;

    el.innerHTML = `
      <div class="card-rank">${card.rank}</div>
      <div class="card-suit">${card.suitSymbol}</div>
    `;

    el.addEventListener('click', () => {
      if (tributeCards.includes(card.id)) {
        tributeCards = tributeCards.filter(id => id !== card.id);
        el.classList.remove('selected');
      } else {
        tributeCards.push(card.id);
        el.classList.add('selected');
      }
    });

    container.appendChild(el);
  });

  document.getElementById('tributeDesc').textContent = msg.desc || '请选出你要进贡的牌';
}

function submitTribute() {
  send({ type: 'tribute', cardIds: tributeCards });
  tributeCards = [];
}

// ========== 聊天 ==========
function showChat() {
  document.getElementById('chatPanel').classList.remove('hidden');
}
function hideChat() {
  document.getElementById('chatPanel').classList.add('hidden');
}
function showRules() {
  document.getElementById('rulesPanel').classList.remove('hidden');
}
function hideRules() {
  document.getElementById('rulesPanel').classList.add('hidden');
}

function sendChat() {
  const input = document.getElementById('chatInput');
  const content = input.value.trim();
  if (!content) return;

  send({ type: 'chat', content });
  input.value = '';
}

function appendChatMessage(msg) {
  const container = document.getElementById('chatMessages');
  const el = document.createElement('div');
  el.className = 'chat-msg';
  el.innerHTML = `
    <div class="sender">${msg.playerName}</div>
    <div class="content">${escapeHtml(msg.content)}</div>
  `;
  container.appendChild(el);
  container.scrollTop = container.scrollHeight;
}

// ========== 工具函数 ==========
function showToast(msg, duration = 2000) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(() => toast.classList.add('hidden'), duration);
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// ========== 初始化 ==========
document.addEventListener('DOMContentLoaded', () => {
  // 连接 WebSocket
  connectWebSocket();

  // 检查 URL 参数是否有房间号
  const params = new URLSearchParams(location.search);
  const room = params.get('room');
  if (room) {
    document.getElementById('roomIdInput').value = room;
  }

  // 回车键加入房间
  document.getElementById('roomIdInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') joinRoom();
  });

  // 聊天回车发送
  document.getElementById('chatInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendChat();
  });
});
