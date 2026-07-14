/**
 * 掼蛋牌型识别与比较
 * 两副牌共108张，级牌(红桃逢人配)
 */

// 花色
const SUITS = ['spade', 'heart', 'club', 'diamond'];
const SUIT_NAMES = { spade: '♠', heart: '♥', club: '♣', diamond: '♦' };
const SUIT_COLORS = { spade: 'black', heart: 'red', club: 'black', diamond: 'red' };

// 牌面大小 (3最小, 2次小, A最大, 小王, 大王)
const RANK_VALUES = {
  '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
  'J': 11, 'Q': 12, 'K': 13, 'A': 14, '2': 15
};

// 牌型
const HAND_TYPES = {
  INVALID: 0,
  SINGLE: 1,        // 单张
  PAIR: 2,          // 对子
  TRIPLE: 3,        // 三张
  TRIPLE_ONE: 4,    // 三带二(三张+一对)
  STRAIGHT: 5,      // 顺子(5张连续)
  CONSECUTIVE_PAIRS: 6, // 连对(3对连续)
  STEEL_PLATE: 7,   // 钢板(2组连续三张)
  BOMB_4: 8,        // 4张炸弹
  BOMB_5: 9,        // 5张炸弹
  BOMB_6: 10,       // 6张炸弹
  BOMB_7: 11,       // 7张炸弹
  BOMB_8: 12,       // 8张炸弹
  STRAIGHT_FLUSH: 13, // 同花顺
  ROCKET: 14        // 火箭(4王)
};

const HAND_TYPE_NAMES = {
  [HAND_TYPES.INVALID]: '无效牌型',
  [HAND_TYPES.SINGLE]: '单张',
  [HAND_TYPES.PAIR]: '对子',
  [HAND_TYPES.TRIPLE]: '三张',
  [HAND_TYPES.TRIPLE_ONE]: '三带二',
  [HAND_TYPES.STRAIGHT]: '顺子',
  [HAND_TYPES.CONSECUTIVE_PAIRS]: '连对',
  [HAND_TYPES.STEEL_PLATE]: '钢板',
  [HAND_TYPES.BOMB_4]: '4张炸弹',
  [HAND_TYPES.BOMB_5]: '5张炸弹',
  [HAND_TYPES.BOMB_6]: '6张炸弹',
  [HAND_TYPES.BOMB_7]: '7张炸弹',
  [HAND_TYPES.BOMB_8]: '8张炸弹',
  [HAND_TYPES.STRAIGHT_FLUSH]: '同花顺',
  [HAND_TYPES.ROCKET]: '火箭'
};

/**
 * 创建两副牌 (108张)
 * @param {number} currentLevel - 当前级数 (2-14, 14=A)
 * @returns {Array} 牌数组
 */
function createDeck(currentLevel = 2) {
  const deck = [];
  let id = 0;

  // 两副普通牌
  for (let d = 0; d < 2; d++) {
    for (const suit of SUITS) {
      for (const [rank, value] of Object.entries(RANK_VALUES)) {
        // 跳过2如果当前级数是2 (掼蛋规则: 打2时2不算级牌)
        // 实际上掼蛋打2时，2仍然是普通牌，只是级牌是2
        // 两副牌中每个花色各一张，共54张*2=108张
        const isLevelCard = (value === currentLevel);
        const isWild = isLevelCard && suit === 'heart'; // 红桃级牌=逢人配

        deck.push({
          id: id++,
          suit,
          rank,
          value,
          isLevelCard,
          isWild, // 红桃级牌，百搭
          deckIndex: d
        });
      }
    }
  }

  // 两副小王和大王
  for (let d = 0; d < 2; d++) {
    deck.push({ id: id++, suit: 'joker', rank: 'SJ', value: 16, isLevelCard: false, isWild: false, deckIndex: d });
    deck.push({ id: id++, suit: 'joker', rank: 'BJ', value: 17, isLevelCard: false, isWild: false, deckIndex: d });
  }

  return deck;
}

/**
 * 洗牌 (Fisher-Yates)
 */
function shuffle(deck) {
  const arr = [...deck];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * 发牌: 4家各27张，留8张底牌
 */
function dealCards(deck) {
  const shuffled = shuffle(deck);
  const hands = [
    shuffled.slice(0, 27),
    shuffled.slice(27, 54),
    shuffled.slice(54, 81),
    shuffled.slice(81, 108)
  ];
  const bottomCards = shuffled.slice(108); // 应该为空，108张正好分完
  // 掼蛋是108张牌，4人各27张，无底牌
  // 修正: 掼蛋没有底牌
  return { hands, bottomCards: [] };
}

/**
 * 排序手牌 (按牌值降序)
 */
function sortHand(hand) {
  return [...hand].sort((a, b) => {
    if (b.value !== a.value) return b.value - a.value;
    // 同值按花色排: ♠♥♣♦
    const suitOrder = { heart: 0, diamond: 1, spade: 2, club: 3, joker: 4 };
    return (suitOrder[a.suit] || 0) - (suitOrder[b.suit] || 0);
  });
}

/**
 * 统计牌值分布
 */
function getValueCounts(cards) {
  const counts = {};
  for (const card of cards) {
    const v = card.value;
    if (!counts[v]) counts[v] = [];
    counts[v].push(card);
  }
  return counts;
}

/**
 * 识别牌型
 * @param {Array} cardIds - 牌ID数组
 * @param {Map} cardMap - 完整牌映射
 * @param {number} currentLevel - 当前级数
 * @returns {{type: number, mainValue: number, count: number, isBomb: boolean}}
 */
function identifyHand(cardIds, cardMap, currentLevel) {
  if (!cardIds || cardIds.length === 0) {
    return { type: HAND_TYPES.INVALID, mainValue: 0, count: 0, isBomb: false };
  }

  const cards = cardIds.map(id => cardMap.get(id)).filter(Boolean);
  if (cards.length !== cardIds.length) {
    return { type: HAND_TYPES.INVALID, mainValue: 0, count: 0, isBomb: false };
  }

  const len = cards.length;

  // 火箭: 4王
  if (len === 4 && cards.every(c => c.suit === 'joker')) {
    return { type: HAND_TYPES.ROCKET, mainValue: 999, count: 4, isBomb: true };
  }

  // 按值分组 (不含百搭)
  const normalCards = cards.filter(c => !c.isWild);
  const wildCards = cards.filter(c => c.isWild);

  // 炸弹判断 (不含百搭时)
  if (wildCards.length === 0) {
    // 同花顺
    if (len >= 5 && isStraight(normalCards) && isSameSuit(normalCards)) {
      return { type: HAND_TYPES.STRAIGHT_FLUSH, mainValue: getStraightHigh(normalCards), count: len, isBomb: true };
    }

    // 8张炸弹
    if (len === 8) {
      const counts = getValueCounts(normalCards);
      const vals = Object.keys(counts).map(Number);
      if (vals.length === 1) {
        return { type: HAND_TYPES.BOMB_8, mainValue: vals[0], count: 8, isBomb: true };
      }
    }

    // 7张炸弹
    if (len === 7) {
      const counts = getValueCounts(normalCards);
      const vals = Object.keys(counts).map(Number);
      if (vals.length === 1) {
        return { type: HAND_TYPES.BOMB_7, mainValue: vals[0], count: 7, isBomb: true };
      }
    }

    // 6张炸弹
    if (len === 6) {
      const counts = getValueCounts(normalCards);
      const vals = Object.keys(counts).map(Number);
      if (vals.length === 1) {
        return { type: HAND_TYPES.BOMB_6, mainValue: vals[0], count: 6, isBomb: true };
      }
      // 钢板: 2组连续三张
      if (vals.length === 2 && vals.every(v => counts[v].length === 3)) {
        const sorted = vals.sort((a, b) => a - b);
        if (sorted[1] - sorted[0] === 1) {
          return { type: HAND_TYPES.STEEL_PLATE, mainValue: sorted[1], count: 6, isBomb: false };
        }
      }
    }

    // 5张炸弹
    if (len === 5) {
      const counts = getValueCounts(normalCards);
      const vals = Object.keys(counts).map(Number);
      if (vals.length === 1) {
        return { type: HAND_TYPES.BOMB_5, mainValue: vals[0], count: 5, isBomb: true };
      }
      // 三带二
      if (vals.length === 2) {
        const lengths = vals.map(v => counts[v].length).sort((a, b) => b - a);
        if (lengths[0] === 3 && lengths[1] === 2) {
          const tripleVal = vals.find(v => counts[v].length === 3);
          return { type: HAND_TYPES.TRIPLE_ONE, mainValue: tripleVal, count: 5, isBomb: false };
        }
      }
    }

    // 4张炸弹
    if (len === 4) {
      const counts = getValueCounts(normalCards);
      const vals = Object.keys(counts).map(Number);
      if (vals.length === 1) {
        return { type: HAND_TYPES.BOMB_4, mainValue: vals[0], count: 4, isBomb: true };
      }
    }

    // 连对 (3对连续)
    if (len >= 6 && len % 2 === 0) {
      const counts = getValueCounts(normalCards);
      const vals = Object.keys(counts).map(Number);
      if (vals.length === len / 2 && vals.every(v => counts[v].length === 2)) {
        const sorted = vals.sort((a, b) => a - b);
        if (isConsecutive(sorted)) {
          return { type: HAND_TYPES.CONSECUTIVE_PAIRS, mainValue: sorted[sorted.length - 1], count: len, isBomb: false };
        }
      }
    }

    // 顺子 (5张连续, 不能过A)
    if (len === 5) {
      const counts = getValueCounts(normalCards);
      const vals = Object.keys(counts).map(Number);
      if (vals.length === 5 && vals.every(v => counts[v].length === 1)) {
        const sorted = vals.sort((a, b) => a - b);
        // 顺子不能包含级牌(2)和大王小王
        if (isConsecutive(sorted) && sorted[0] >= 3 && sorted[4] <= 14) {
          return { type: HAND_TYPES.STRAIGHT, mainValue: sorted[4], count: 5, isBomb: false };
        }
      }
    }
  }

  // 含百搭的牌型识别 (逢人配)
  if (wildCards.length > 0) {
    return identifyHandWithWild(cards, wildCards, normalCards, currentLevel);
  }

  // 简单牌型
  if (len === 1) {
    return { type: HAND_TYPES.SINGLE, mainValue: cards[0].value, count: 1, isBomb: false };
  }
  if (len === 2) {
    if (cards[0].value === cards[1].value) {
      return { type: HAND_TYPES.PAIR, mainValue: cards[0].value, count: 2, isBomb: false };
    }
    // 两张王也算火箭
    if (cards.every(c => c.suit === 'joker')) {
      return { type: HAND_TYPES.ROCKET, mainValue: 999, count: 2, isBomb: true };
    }
  }
  if (len === 3) {
    if (cards[0].value === cards[1].value && cards[1].value === cards[2].value) {
      return { type: HAND_TYPES.TRIPLE, mainValue: cards[0].value, count: 3, isBomb: false };
    }
  }

  return { type: HAND_TYPES.INVALID, mainValue: 0, count: len, isBomb: false };
}

/**
 * 含百搭的牌型识别
 */
function identifyHandWithWild(cards, wildCards, normalCards, currentLevel) {
  const wildCount = wildCards.length;
  const wildValues = getValueCounts(normalCards);
  const vals = Object.keys(wildValues).map(Number).sort((a, b) => a - b);
  const lengths = vals.map(v => wildValues[v].length);

  // 尝试匹配各种牌型
  const totalLen = cards.length;

  // 炸弹
  if (totalLen >= 4 && totalLen <= 8) {
    // 找是否有某个值加上百搭后能达到 totalLen 张
    for (const v of vals) {
      if (wildValues[v].length + wildCount >= totalLen && wildValues[v].length >= 1) {
        // 需要其他牌也是同值或百搭
        const otherCards = normalCards.filter(c => c.value !== v);
        if (otherCards.length === 0 || (otherCards.length === 1 && wildCount >= 1)) {
          // 简化: 只要能凑成炸弹就认
          if (wildValues[v].length + wildCount >= 4) {
            return { type: HAND_TYPES.BOMB_4 + (totalLen - 4), mainValue: v, count: totalLen, isBomb: true };
          }
        }
      }
    }
  }

  // 三带二: 3张同值 + 2张同值 (含百搭)
  if (totalLen === 5) {
    // 找3张
    const tripleVals = vals.filter(v => wildValues[v].length >= 2); // 至少2张正常+1百搭=3
    if (tripleVals.length > 0) {
      const remaining = normalCards.filter(c => c.value !== tripleVals[0]);
      const remValues = getValueCounts(remaining);
      const remVals = Object.keys(remValues).map(Number);
      if (remVals.length === 1 || (remVals.length === 2 && wildCount >= 1)) {
        return { type: HAND_TYPES.TRIPLE_ONE, mainValue: tripleVals[0], count: 5, isBomb: false };
      }
    }
  }

  // 顺子 (5张)
  if (totalLen === 5) {
    const uniqueVals = vals.filter(v => wildValues[v].length >= 1);
    if (uniqueVals.length + wildCount >= 5) {
      const sorted = [...uniqueVals].sort((a, b) => a - b);
      // 检查能否组成连续
      if (sorted.length >= 2) {
        const gap = sorted[sorted.length - 1] - sorted[0] + 1 - sorted.length;
        if (gap <= wildCount && sorted[0] >= 3 && sorted[sorted.length - 1] <= 14) {
          return { type: HAND_TYPES.STRAIGHT, mainValue: sorted[sorted.length - 1] + wildCount, count: 5, isBomb: false };
        }
      }
      if (uniqueVals.length === 1 && wildCount >= 4) {
        return { type: HAND_TYPES.STRAIGHT, mainValue: sorted[0] + 4, count: 5, isBomb: false };
      }
    }
  }

  // 对子
  if (totalLen === 2) {
    if (vals.length === 1) {
      return { type: HAND_TYPES.PAIR, mainValue: vals[0], count: 2, isBomb: false };
    }
    if (vals.length === 0 && wildCount === 2) {
      return { type: HAND_TYPES.PAIR, mainValue: currentLevel, count: 2, isBomb: false };
    }
  }

  // 三张
  if (totalLen === 3) {
    if (vals.length === 1 && wildValues[vals[0]].length >= 2) {
      return { type: HAND_TYPES.TRIPLE, mainValue: vals[0], count: 3, isBomb: false };
    }
    if (vals.length === 0 && wildCount === 3) {
      return { type: HAND_TYPES.TRIPLE, mainValue: currentLevel, count: 3, isBomb: false };
    }
  }

  // 单张
  if (totalLen === 1) {
    return { type: HAND_TYPES.SINGLE, mainValue: cards[0].value, count: 1, isBomb: false };
  }

  return { type: HAND_TYPES.INVALID, mainValue: 0, count: totalLen, isBomb: false };
}

/**
 * 判断是否连续
 */
function isConsecutive(sortedVals) {
  for (let i = 1; i < sortedVals.length; i++) {
    if (sortedVals[i] - sortedVals[i - 1] !== 1) return false;
  }
  return true;
}

/**
 * 判断是否同花色
 */
function isSameSuit(cards) {
  if (cards.length === 0) return false;
  const suit = cards[0].suit;
  return cards.every(c => c.suit === suit);
}

/**
 * 判断是否顺子
 */
function isStraight(cards) {
  const vals = cards.map(c => c.value).sort((a, b) => a - b);
  return isConsecutive(vals);
}

/**
 * 获取顺子最大牌值
 */
function getStraightHigh(cards) {
  return Math.max(...cards.map(c => c.value));
}

/**
 * 比较两手牌
 * @returns {number} >0 表示 first 大, <0 表示 second 大, 0 相等
 */
function compareHands(first, second) {
  // 火箭最大
  if (first.type === HAND_TYPES.ROCKET && second.type !== HAND_TYPES.ROCKET) return 1;
  if (second.type === HAND_TYPES.ROCKET && first.type !== HAND_TYPES.ROCKET) return -1;
  if (first.type === HAND_TYPES.ROCKET && second.type === HAND_TYPES.ROCKET) return 0;

  // 同花顺大于普通炸弹
  if (first.type === HAND_TYPES.STRAIGHT_FLUSH && second.type !== HAND_TYPES.STRAIGHT_FLUSH) {
    if (isBombType(second.type)) return 1;
  }
  if (second.type === HAND_TYPES.STRAIGHT_FLUSH && first.type !== HAND_TYPES.STRAIGHT_FLUSH) {
    if (isBombType(first.type)) return -1;
  }

  // 炸弹之间比较
  if (isBombType(first.type) && isBombType(second.type)) {
    if (first.type !== second.type) {
      // 张数多的炸弹大 (同花顺特殊处理)
      if (first.type === HAND_TYPES.STRAIGHT_FLUSH) return 1;
      if (second.type === HAND_TYPES.STRAIGHT_FLUSH) return -1;
      return first.count - second.count;
    }
    return first.mainValue - second.mainValue;
  }

  // 非炸弹只能同型同数比较
  if (first.type !== second.type) return -1;
  if (first.count !== second.count) return -1;
  return first.mainValue - second.mainValue;
}

function isBombType(type) {
  return type >= HAND_TYPES.BOMB_4 && type <= HAND_TYPES.ROCKET;
}

/**
 * 获取手牌的出牌提示 (可选功能)
 */
function getHandHints(hand, currentLevel) {
  const hints = [];
  // 简化版: 只找炸弹和火箭
  const counts = getValueCounts(hand);
  for (const [v, cards] of Object.entries(counts)) {
    if (cards.length >= 4) {
      hints.push({
        type: 'bomb',
        cardIds: cards.map(c => c.id),
        label: `${cards.length}张炸弹`
      });
    }
  }
  return hints;
}

module.exports = {
  SUITS, SUIT_NAMES, SUIT_COLORS, RANK_VALUES,
  HAND_TYPES, HAND_TYPE_NAMES,
  createDeck, shuffle, dealCards, sortHand, getValueCounts,
  identifyHand, identifyHandWithWild, compareHands,
  isBombType, getHandHints
};
