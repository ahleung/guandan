const { createDeck, dealCards, sortHand, identifyHand, compareHands, HAND_TYPES, HAND_TYPE_NAMES, SUIT_NAMES } = require('./cards');

/**
 * 掼蛋游戏房间
 * 4人2对2, 完整掼蛋规则
 */
class GameRoom {
  constructor(roomId) {
    this.roomId = roomId;
    this.players = new Map();     // clientId -> { id, name, ws, ready, hand, team, position }
    this.gameState = 'waiting';   // waiting | dealing | playing | tribute | levelUp | finished
    this.currentLevel = 2;        // 当前级数 (2-14, 14=A)
    this.currentTurn = 0;         // 当前出牌玩家索引 (0-3)
    this.firstPlayer = 0;         // 首出牌玩家
    this.lastPlayer = -1;         // 上一手出牌玩家 (-1表示无人出过)
    this.lastHand = null;         // 上一手牌型信息
    this.passCount = 0;           // 连续过牌数
    this.round = 1;               // 当前回合数
    this.finishOrder = [];        // 出完牌顺序
    this.bottomCards = [];        // 底牌 (掼蛋无底牌，但保留字段)
    this.tributePending = [];     // 待进贡玩家
    this.tributeSubmitted = new Map();
    this.history = [];            // 出牌历史
    this.chatHistory = [];        // 聊天历史
    this.surrenderVotes = new Map();
    this.gameStartTime = null;
  }

  // ========== 玩家管理 ==========

  addPlayer(clientId, name, ws) {
    const pos = this.players.size;
    const team = pos < 2 ? 0 : 1; // 0和1一队, 2和3一队
    this.players.set(clientId, {
      id: clientId,
      name,
      ws,
      ready: false,
      hand: [],
      team,
      position: pos,
      isBanker: false,    // 是否庄家
      level: this.currentLevel,
      finishPosition: -1  // 出完牌位置 (1-4, -1表示未出完)
    });
  }

  removePlayer(clientId) {
    this.players.delete(clientId);
  }

  handleDisconnect(clientId) {
    // 玩家断线处理
    if (this.gameState === 'playing') {
      // 标记为断线，30秒后自动判负
      setTimeout(() => {
        if (!this.players.has(clientId)) return;
        this.players.delete(clientId);
        // 检查是否游戏无法继续
        if (this.players.size < 4) {
          this.broadcast({ type: 'game_abandoned', message: '有玩家断线，游戏终止' });
          this.reset();
        }
      }, 30000);
    }
  }

  setReady(clientId) {
    const player = this.players.get(clientId);
    if (player) player.ready = true;
  }

  getPlayerCount() {
    return this.players.size;
  }

  getReadyCount() {
    let count = 0;
    for (const [, p] of this.players) {
      if (p.ready) count++;
    }
    return count;
  }

  getPlayerInfo() {
    const info = [];
    for (const [id, p] of this.players) {
      info.push({
        id,
        name: p.name,
        team: p.team,
        position: p.position,
        ready: p.ready,
        handCount: p.hand.length,
        isBanker: p.isBanker,
        finishPosition: p.finishPosition
      });
    }
    return info;
  }

  getPlayerName(clientId) {
    const p = this.players.get(clientId);
    return p ? p.name : '未知';
  }

  isEmpty() {
    return this.players.size === 0;
  }

  gameInProgress() {
    return this.gameState === 'playing';
  }

  // ========== 游戏流程 ==========

  startGame() {
    this.gameState = 'dealing';
    this.gameStartTime = Date.now();
    this.round = 1;
    this.finishOrder = [];

    // 确定庄家 (第一局随机, 之后赢家当庄)
    if (!this.getBanker()) {
      const pos = Math.floor(Math.random() * 4);
      for (const [, p] of this.players) {
        p.isBanker = (p.position === pos);
        if (p.isBanker) this.firstPlayer = pos;
      }
    } else {
      this.firstPlayer = this.getBanker().position;
    }

    this.currentTurn = this.firstPlayer;
    this.lastPlayer = -1;
    this.lastHand = null;
    this.passCount = 0;

    // 发牌
    this.dealCards();

    // 通知所有玩家
    this.broadcast({
      type: 'game_start',
      gameState: this.gameState,
      currentLevel: this.currentLevel,
      firstPlayer: this.firstPlayer,
      banker: this.getBanker()?.name,
      players: this.getPlayerInfo(),
      round: this.round
    });

    // 给每个玩家发送各自的手牌
    for (const [id, player] of this.players) {
      this.sendTo(id, {
        type: 'deal',
        hand: this.getCardDisplay(player.hand),
        handIds: player.hand.map(c => c.id),
        currentLevel: this.currentLevel,
        levelCard: this.getLevelCardName(),
        firstPlayer: this.firstPlayer,
        playerName: player.name,
        team: player.team,
        position: player.position
      });
    }

    // 3秒后开始出牌
    setTimeout(() => {
      this.gameState = 'playing';
      this.broadcast({
        type: 'turn_start',
        currentPlayer: this.currentTurn,
        currentLevel: this.currentLevel
      });
      this.notifyCurrentPlayer();
    }, 3000);
  }

  dealCards() {
    const deck = createDeck(this.currentLevel);
    const { hands } = dealCards(deck);

    // 构建牌映射
    this.cardMap = new Map();
    for (const card of deck) {
      this.cardMap.set(card.id, card);
    }

    for (const [id, player] of this.players) {
      player.hand = sortHand(hands[player.position]);
      player.finishPosition = -1;
    }
  }

  getCardDisplay(cards) {
    return cards.map(c => ({
      id: c.id,
      suit: c.suit,
      suitSymbol: SUIT_NAMES[c.suit] || '',
      rank: c.rank,
      value: c.value,
      isLevelCard: c.isLevelCard,
      isWild: c.isWild,
      isJoker: c.suit === 'joker'
    }));
  }

  getLevelCardName() {
    const rankNames = { 2: '2', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
    return rankNames[this.currentLevel] || '2';
  }

  getBanker() {
    for (const [, p] of this.players) {
      if (p.isBanker) return p;
    }
    return null;
  }

  // ========== 出牌逻辑 ==========

  playCards(clientId, cardIds) {
    if (this.gameState !== 'playing') {
      return { success: false, message: '游戏未开始' };
    }

    const player = this.players.get(clientId);
    if (!player) {
      return { success: false, message: '玩家不存在' };
    }

    // 检查是否轮到此人出牌
    if (player.position !== this.currentTurn) {
      return { success: false, message: '还没轮到你出牌' };
    }

    // 检查手牌
    const handIds = player.hand.map(c => c.id);
    for (const id of cardIds) {
      if (!handIds.includes(id)) {
        return { success: false, message: '你没有这张牌' };
      }
    }

    // 识别牌型
    const handInfo = identifyHand(cardIds, this.cardMap, this.currentLevel);
    if (handInfo.type === HAND_TYPES.INVALID) {
      return { success: false, message: '无效牌型' };
    }

    // 如果是首出 (lastPlayer === -1 或 所有人都过牌了)
    if (this.lastPlayer === -1 || this.passCount >= this.getAliveCount() - 1) {
      // 首出任意合法牌型
      this.executePlay(player, cardIds, handInfo);
      return { success: true, data: this.buildPlayEvent(player, cardIds, handInfo, false) };
    }

    // 跟牌: 必须能压过上家
    if (!this.canBeat(handInfo, this.lastHand)) {
      return { success: false, message: '牌型不够大，压不了上家' };
    }

    this.executePlay(player, cardIds, handInfo);
    return { success: true, data: this.buildPlayEvent(player, cardIds, handInfo, false) };
  }

  executePlay(player, cardIds, handInfo) {
    // 从手牌移除
    player.hand = player.hand.filter(c => !cardIds.includes(c.id));

    this.lastPlayer = player.position;
    this.lastHand = handInfo;
    this.passCount = 0;

    // 记录历史
    this.history.push({
      position: player.position,
      playerName: player.name,
      cardIds,
      handInfo,
      timestamp: Date.now()
    });

    // 检查是否出完
    if (player.hand.length === 0) {
      this.handlePlayerFinished(player);
    } else {
      // 下家出牌
      this.nextTurn();
    }
  }

  passTurn(clientId) {
    if (this.gameState !== 'playing') {
      return { success: false, message: '游戏未开始' };
    }

    const player = this.players.get(clientId);
    if (!player) {
      return { success: false, message: '玩家不存在' };
    }

    if (player.position !== this.currentTurn) {
      return { success: false, message: '还没轮到你' };
    }

    // 首出不能过
    if (this.lastPlayer === -1 || this.passCount >= this.getAliveCount() - 1) {
      return { success: false, message: '你是首出，必须出牌' };
    }

    this.passCount++;

    // 如果所有人都过牌了，最后出牌的人继续出
    if (this.passCount >= this.getAliveCount() - 1) {
      this.lastPlayer = -1;
      this.lastHand = null;
      this.currentTurn = this.lastPlayer === -1 ? this.firstPlayer : this.lastPlayer;
      // 实际上是最后出牌的人继续
      this.currentTurn = this.findLastOutPlayer();
    } else {
      this.nextTurn();
    }

    return {
      success: true,
      data: {
        type: 'player_pass',
        playerId: clientId,
        playerName: player.name,
        currentPlayer: this.currentTurn,
        passCount: this.passCount
      }
    };
  }

  findLastOutPlayer() {
    // 找到最后出牌且还没出完的人
    if (this.lastPlayer === -1) return this.firstPlayer;
    const player = Array.from(this.players.values()).find(p => p.position === this.lastPlayer && p.hand.length > 0);
    if (player) return player.position;
    // 如果最后出牌的人已经出完了，找上一个出牌的
    for (let i = this.history.length - 1; i >= 0; i--) {
      const h = this.history[i];
      const p = Array.from(this.players.values()).find(p => p.position === h.position && p.hand.length > 0);
      if (p) return h.position;
    }
    return this.firstPlayer;
  }

  canBeat(newHand, lastHand) {
    if (!lastHand) return true;

    // 炸弹可以打非炸弹
    if (newHand.isBomb && !lastHand.isBomb) return true;

    // 同类型比较
    if (newHand.type === lastHand.type && newHand.count === lastHand.count) {
      return newHand.mainValue > lastHand.mainValue;
    }

    // 火箭最大
    if (newHand.type === HAND_TYPES.ROCKET) return true;
    if (lastHand.type === HAND_TYPES.ROCKET) return false;

    // 炸弹之间比较
    if (newHand.isBomb && lastHand.isBomb) {
      return compareHands(newHand, lastHand) > 0;
    }

    return false;
  }

  nextTurn() {
    this.currentTurn = (this.currentTurn + 1) % 4;
    // 跳过已出完的玩家
    const player = Array.from(this.players.values()).find(p => p.position === this.currentTurn);
    if (player && player.hand.length === 0) {
      this.nextTurn();
    }
  }

  getAliveCount() {
    let count = 0;
    for (const [, p] of this.players) {
      if (p.hand.length > 0) count++;
    }
    return count;
  }

  handlePlayerFinished(player) {
    this.finishOrder.push({
      position: player.position,
      name: player.name,
      team: player.team,
      order: this.finishOrder.length + 1
    });
    player.finishPosition = this.finishOrder.length;

    // 检查是否只剩一人
    if (this.getAliveCount() <= 1) {
      this.handleGameEnd();
      return;
    }

    // 继续下一人
    this.nextTurn();
  }

  handleGameEnd() {
    this.gameState = 'finished';

    // 确定胜负
    // 庄家队的对手: 如果庄家在第0位, 对手是第2位
    const banker = this.getBanker();
    const bankerTeam = banker ? banker.team : 0;
    const opponentTeam = 1 - bankerTeam;

    // 检查对手队是否有两人先出完
    const opponentFinished = this.finishOrder.filter(f => f.team === opponentTeam);
    const bankerFinished = this.finishOrder.filter(f => f.team === bankerTeam);

    let result, levelUp;

    if (opponentFinished.length >= 2) {
      // 对手双上: 对手升级, 庄家方降级
      result = 'opponent_win';
      levelUp = opponentFinished.length === 2 ? 2 : 1;
    } else if (bankerFinished.length >= 2) {
      // 庄家方双上: 连升2级
      result = 'banker_win';
      levelUp = 2;
    } else {
      // 各上一人: 上1级
      result = 'draw';
      levelUp = 1;
    }

    // 确定进贡
    const tributeInfo = this.calculateTribute();

    const eventData = {
      type: 'game_end',
      result,
      finishOrder: this.finishOrder,
      levelUp,
      currentLevel: this.currentLevel,
      nextLevel: Math.min(this.currentLevel + levelUp, 14),
      isLevelA: this.currentLevel + levelUp >= 14,
      tribute: tributeInfo,
      power: this.calculatePower(),
      timestamp: Date.now()
    };

    this.broadcast(eventData);
  }

  calculateTribute() {
    // 进贡规则: 最后一名的玩家向第一名进贡 (最大牌)
    // 双下: 两人都进贡
    // 抗贡: 拿到级牌(红桃)可以抗贡

    if (this.finishOrder.length < 4) return null;

    const first = this.finishOrder[0];  // 第一名
    const last = this.finishOrder[this.finishOrder.length - 1]; // 最后一名
    const secondLast = this.finishOrder[this.finishOrder.length - 2];

    // 同队不进贡
    if (first.team === last.team) return null;

    const tribute = {
      from: [],
      to: first.name,
      toPosition: first.position
    };

    // 双下
    if (last.team === secondLast.team && last.team !== first.team) {
      tribute.from.push({ position: last.position, name: last.name });
      tribute.from.push({ position: secondLast.position, name: secondLast.name });
      tribute.isDouble = true;
    } else {
      tribute.from.push({ position: last.position, name: last.name });
      tribute.isDouble = false;
    }

    // 检查抗贡
    for (const t of tribute.from) {
      const player = Array.from(this.players.values()).find(p => p.position === t.position);
      if (player) {
        // 检查是否有两张级牌(不含红桃级牌)
        const hasLevelCards = player.hand.some(c => c.isLevelCard && !c.isWild);
        t.canResist = hasLevelCards;
      }
    }

    return tribute;
  }

  submitTribute(clientId, tributeCardIds) {
    if (this.gameState !== 'tribute') {
      return { success: false, message: '当前不是进贡阶段' };
    }

    const player = this.players.get(clientId);
    if (!player) {
      return { success: false, message: '玩家不存在' };
    }

    // 验证进贡牌
    for (const id of tributeCardIds) {
      if (!player.hand.find(c => c.id === id)) {
        return { success: false, message: '你没有这张牌' };
      }
    }

    this.tributeSubmitted.set(clientId, tributeCardIds);

    // 所有进贡者都提交了
    if (this.tributeSubmitted.size >= this.tributePending.length) {
      this.executeTribute();
    }

    return { success: true, data: { type: 'tribute_submitted', playerId: clientId } };
  }

  executeTribute() {
    // 简化版进贡: 直接交换牌
    this.tributeSubmitted.forEach((cardIds, clientId) => {
      const player = this.players.get(clientId);
      // 进贡牌移出
      player.hand = player.hand.filter(c => !cardIds.includes(c.id));
    });

    // 还贡: 赢家随机还一张牌
    // 简化处理: 进贡后直接重新发牌

    // 开始新一局
    this.startNewRound();
  }

  startNewRound() {
    this.gameState = 'dealing';
    this.round++;
    this.finishOrder = [];
    this.tributePending = [];
    this.tributeSubmitted = new Map();
    this.lastPlayer = -1;
    this.lastHand = null;
    this.passCount = 0;

    // 升级
    // 简化: 赢家升级
    this.dealCards();

    this.broadcast({
      type: 'new_round',
      round: this.round,
      currentLevel: this.currentLevel,
      players: this.getPlayerInfo()
    });

    // 发送手牌
    for (const [id, player] of this.players) {
      this.sendTo(id, {
        type: 'deal',
        hand: this.getCardDisplay(player.hand),
        handIds: player.hand.map(c => c.id),
        currentLevel: this.currentLevel,
        levelCard: this.getLevelCardName(),
        firstPlayer: this.firstPlayer,
        playerName: player.name,
        team: player.team,
        position: player.position
      });
    }

    setTimeout(() => {
      this.gameState = 'playing';
      this.currentTurn = this.firstPlayer;
      this.broadcast({
        type: 'turn_start',
        currentPlayer: this.currentTurn,
        currentLevel: this.currentLevel
      });
      this.notifyCurrentPlayer();
    }, 3000);
  }

  calculatePower() {
    // 火力值计算
    const power = {};
    for (const [id, player] of this.players) {
      let p = 0;
      const counts = {};
      for (const card of player.hand) {
        counts[card.value] = (counts[card.value] || 0) + 1;
      }
      for (const [v, count] of Object.entries(counts)) {
        if (count >= 4) p += 10;
        else if (count >= 3) p += 5;
      }
      power[id] = p;
    }
    return power;
  }

  surrender(clientId) {
    if (this.gameState !== 'playing') {
      return { success: false, message: '游戏未开始' };
    }

    const player = this.players.get(clientId);
    if (!player) {
      return { success: false, message: '玩家不存在' };
    }

    // 记录投降投票
    if (!this.surrenderVotes.has(player.team)) {
      this.surrenderVotes.set(player.team, []);
    }
    const votes = this.surrenderVotes.get(player.team);
    if (!votes.includes(clientId)) {
      votes.push(clientId);
    }

    // 队友都同意则投降
    const teamMembers = Array.from(this.players.values()).filter(p => p.team === player.team);
    if (votes.length >= teamMembers.length) {
      this.broadcast({
        type: 'surrender',
        team: player.team,
        message: `${player.team === 0 ? '东&西' : '南&北'}队投降`
      });
      this.surrenderVotes.clear();
      return { success: true, data: { type: 'surrender', team: player.team } };
    }

    this.broadcast({
      type: 'surrender_vote',
      playerId: clientId,
      playerName: player.name,
      team: player.team,
      voteCount: votes.length,
      needCount: teamMembers.length
    });

    return { success: true, data: { type: 'surrender_vote', voteCount: votes.length } };
  }

  reset() {
    this.gameState = 'waiting';
    this.currentLevel = 2;
    this.currentTurn = 0;
    this.firstPlayer = 0;
    this.lastPlayer = -1;
    this.lastHand = null;
    this.passCount = 0;
    this.round = 1;
    this.finishOrder = [];
    this.history = [];
    this.tributePending = [];
    this.tributeSubmitted = new Map();
    this.surrenderVotes = new Map();

    for (const [, player] of this.players) {
      player.hand = [];
      player.ready = false;
      player.finishPosition = -1;
      player.isBanker = false;
    }
  }

  // ========== 消息发送 ==========

  buildPlayEvent(player, cardIds, handInfo, isPass) {
    return {
      type: 'play_cards',
      playerId: player.id,
      playerName: player.name,
      position: player.position,
      team: player.team,
      cardIds,
      cards: this.getCardDisplay(cardIds.map(id => this.cardMap.get(id)).filter(Boolean)),
      handInfo: {
        type: handInfo.type,
        typeName: HAND_TYPE_NAMES[handInfo.type],
        mainValue: handInfo.mainValue,
        count: handInfo.count,
        isBomb: handInfo.isBomb
      },
      currentPlayer: this.currentTurn,
      handCount: player.hand.length,
      timestamp: Date.now()
    };
  }

  notifyCurrentPlayer() {
    const player = Array.from(this.players.values()).find(p => p.position === this.currentTurn);
    if (player) {
      this.sendTo(player.id, {
        type: 'your_turn',
        currentPlayer: this.currentTurn,
        lastHand: this.lastHand ? {
          type: this.lastHand.type,
          typeName: HAND_TYPE_NAMES[this.lastHand.type],
          mainValue: this.lastHand.mainValue,
          count: this.lastHand.count,
          isBomb: this.lastHand.isBomb
        } : null,
        canPass: this.lastPlayer !== -1 && this.passCount < this.getAliveCount() - 1
      });
    }
  }

  broadcast(msg) {
    const data = JSON.stringify(msg);
    for (const [, player] of this.players) {
      if (player.ws && player.ws.readyState === 1) {
        player.ws.send(data);
      }
    }
  }

  sendTo(clientId, msg) {
    const player = this.players.get(clientId);
    if (player && player.ws && player.ws.readyState === 1) {
      player.ws.send(JSON.stringify(msg));
    }
  }
}

module.exports = { GameRoom };
