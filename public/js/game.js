/**
 * 掼蛋前端 - 游戏客户端
 */

// ========== 音效系统 ==========
const SoundFX = {
  ctx: null,

  init() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  },

  // 选牌音效 - 短促的"嗒"声
  select() {
    this.init();
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + 0.05);
    gain.gain.setValueAtTime(0.15, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.06);
  },

  // 出牌音效 - "啪"的拍桌声
  play() {
    this.init();
    const ctx = this.ctx;
    // 噪声模拟拍桌
    const bufferSize = ctx.sampleRate * 0.1;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.3, ctx.currentTime);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1;
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(ctx.currentTime);

    // 低频"咚"
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(150, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(50, ctx.currentTime + 0.15);
    oscGain.gain.setValueAtTime(0.2, ctx.currentTime);
    oscGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.15);
  },

  // 炸弹音效 - 爆炸声
  bomb() {
    this.init();
    const ctx = this.ctx;
    const t = ctx.currentTime;

    // 爆炸噪声
    const bufferSize = ctx.sampleRate * 0.3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
    noise.connect(gain);
    gain.connect(ctx.destination);
    noise.start(t);

    // 低频轰鸣
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(80, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.4);
    oscGain.gain.setValueAtTime(0.4, t);
    oscGain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.start(t);
    osc.stop(t + 0.4);
  },

  // 过牌音效 - 短促的"嗖"
  pass() {
    this.init();
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.1);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.1);
  },

  // 胜利音效
  win() {
    this.init();
    const ctx = this.ctx;
    const notes = [523, 659, 784, 1047]; // C5, E5, G5, C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.15;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.2, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  },

  // 失败音效
  lose() {
    this.init();
    const ctx = this.ctx;
    const notes = [400, 350, 300, 250];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.2;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(0.15, t + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  },

  // 提示音效
  notify() {
    this.init();
    const ctx = this.ctx;
    [880, 1100].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = freq;
      const t = ctx.currentTime + i * 0.12;
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }
};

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
      if (msg.needMore > 0) {
        showToast(`还差 ${msg.needMore} 人开始，或点击准备自动补机器人`);
      }
      break;

    case 'player_joined':
      updatePlayerList(msg.players);
      const newPlayer = msg.players[msg.players.length - 1];
      showToast(`${newPlayer?.name || '新玩家'} 加入了房间`);
      if (msg.needMore > 0) {
        showToast(`还差 ${msg.needMore} 人开始，或点击准备自动补机器人`);
      }
      break;

    case 'player_ready':
      updatePlayerList(msg.players);
      const humanReady = msg.players.filter(p => !p.isBot && p.ready).length;
      const humanTotal = msg.players.filter(p => !p.isBot).length;
      if (humanReady >= humanTotal && humanTotal > 0) {
        showToast('全部准备，游戏开始！');
      }
      break;

    case 'game_start':
      currentLevel = msg.currentLevel;
      document.getElementById('currentLevel').textContent = msg.currentLevel;
      document.getElementById('roundInfo').textContent = `第${msg.round}局`;
      showPage('game');
      if (msg.players) updateOpponentNames(msg.players);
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
      SoundFX.notify();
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
      SoundFX.notify();
      showToast('轮到你出牌');
      break;

    case 'play_cards':
      updatePlayedCards(msg);
      updateOpponentHandCount(msg);
      updateTurnIndicator(msg.currentPlayer);
      if (msg.playerId !== myClientId) {
        canPass = true;
        isFirstTurn = false;
        document.getElementById('btnPass').style.display = 'inline-block';
        // 别人出牌音效
        if (msg.handInfo && msg.handInfo.isBomb) {
          SoundFX.bomb();
        } else {
          SoundFX.play();
        }
      } else {
        // 自己出牌
        selectedCards.clear();
        updateMyHand();
        canPass = false;
        document.getElementById('btnPass').style.display = 'none';
        // 出牌音效已在 playSelected 中触发
      }
      break;

    case 'player_pass':
      updatePassIndicator(msg);
      updateTurnIndicator(msg.currentPlayer);
      SoundFX.pass();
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
  SoundFX.init(); // 首次交互时初始化音频
  myName = document.getElementById('playerName').value.trim() || `玩家${Math.floor(Math.random() * 9999)}`;
  send({
    type: 'create_room',
    playerName: myName
  });
}

function joinRoom() {
  SoundFX.init();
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
  SoundFX.init();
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
    const botTag = p.isBot ? ' <span style="color:#888;font-size:11px">🤖</span>' : '';
    card.innerHTML = `
      <div class="avatar">${p.name.charAt(0)}</div>
      <div class="info">
        <div class="name">${p.name}${botTag}</div>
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
  SoundFX.select();
  updateMyHand();
}

function clearSelection() {
  selectedCards.clear();
  SoundFX.select();
  updateMyHand();
}

function sortHandAction() {
  SoundFX.select();
  myHand.sort((a, b) => {
    if (b.value !== a.value) return b.value - a.value;
    const suitOrder = { heart: 0, diamond: 1, spade: 2, club: 3, joker: 4 };
    return (suitOrder[a.suit] || 0) - (suitOrder[b.suit] || 0);
  });
  updateMyHand();
}

function selectHint() {
  SoundFX.select();
  showToast('提示功能开发中');
}

// ========== 出牌 ==========
function playSelected() {
  if (selectedCards.size === 0) {
    showToast('请先选择要出的牌');
    return;
  }

  const cardIds = Array.from(selectedCards);

  // 出牌音效
  const isBomb = cardIds.length >= 4;
  if (isBomb) {
    SoundFX.bomb();
  } else {
    SoundFX.play();
  }

  send({
    type: 'play_cards',
    cardIds
  });
}

function passAction() {
  SoundFX.pass();
  send({ type: 'pass' });
}

// ========== 对手区域 ==========
function updateOpponents(msg) {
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
  document.querySelectorAll('.opponent').forEach(el => el.classList.remove('active-turn'));

  if (currentPlayer === myPosition) {
    document.getElementById('turnIndicator').textContent = '🎯 轮到你出牌';
  } else {
    document.getElementById('turnIndicator').textContent = '';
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
      el.style.width = '36px';
      el.style.height = '52px';
      el.innerHTML = `
        <div class="card-rank">${card.rank}</div>
        <div class="card-suit">${card.suitSymbol}</div>
      `;
      container.appendChild(el);
    });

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

  const myFinish = msg.finishOrder.find(f => f.team === myTeam);
  const oppFinish = msg.finishOrder.find(f => f.team !== myTeam);

  if (myFinish && (!oppFinish || myFinish.order < oppFinish.order)) {
    title.textContent = '🎉 胜利！';
    title.style.color = '#27ae60';
    SoundFX.win();
  } else {
    title.textContent = '😅 再接再厉';
    title.style.color = '#e74c3c';
    SoundFX.lose();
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
  SoundFX.init();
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
      SoundFX.select();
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
  SoundFX.play();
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

function updateOpponentNames(players) {
  const sorted = players.filter(p => p.position !== myPosition).sort((a, b) => a.position - b.position);
  for (let i = 1; i <= 3; i++) {
    const p = sorted.find(s => s.position === i);
    if (p) {
      document.getElementById(`name${i}`).textContent = p.name + (p.isBot ? ' 🤖' : '');
    }
  }
}

// ========== 初始化 ==========
document.addEventListener('DOMContentLoaded', () => {
  connectWebSocket();

  const params = new URLSearchParams(location.search);
  const room = params.get('room');
  if (room) {
    document.getElementById('roomIdInput').value = room;
  }

  document.getElementById('roomIdInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') joinRoom();
  });

  document.getElementById('chatInput').addEventListener('keypress', (e) => {
    if (e.key === 'Enter') sendChat();
  });

  // 首次触摸时初始化音频上下文
  document.addEventListener('touchstart', () => SoundFX.init(), { once: true });
  document.addEventListener('click', () => SoundFX.init(), { once: true });
});
