const { identifyHand, compareHands, HAND_TYPES, HAND_TYPE_NAMES, isBombType } = require('./cards');

/**
 * AI 机器人 - 掼蛋策略
 */
class BotPlayer {
  constructor(name, position) {
    this.name = name;
    this.position = position;
    this.hand = [];
    this.cardMap = new Map();
    this.currentLevel = 2;
  }

  /**
   * 决定出什么牌
   * @param {Array} hand - 手牌数组
   * @param {Object} lastHand - 上家出的牌型 {type, mainValue, count, isBomb}
   * @param {number} currentLevel - 当前级数
   * @param {Map} cardMap - 完整牌映射
   * @param {boolean} isFirstTurn - 是否首出
   * @returns {{cardIds: Array, isPass: boolean}}
   */
  decide(hand, lastHand, currentLevel, cardMap, isFirstTurn) {
    this.hand = hand;
    this.cardMap = cardMap;
    this.currentLevel = currentLevel;

    // 首出：出最小的牌
    if (isFirstTurn || !lastHand) {
      return this.playSmallest();
    }

    // 跟牌：尝试压过上家
    const beatCards = this.findBeatCards(lastHand);
    if (beatCards) {
      return { cardIds: beatCards, isPass: false };
    }

    // 压不了就过
    return { cardIds: [], isPass: true };
  }

  /**
   * 首出策略：出最小的单张或对子
   */
  playSmallest() {
    // 按值排序
    const sorted = [...this.hand].sort((a, b) => a.value - b.value);

    // 优先出单张
    const singles = sorted.filter(c => !c.isWild);
    if (singles.length > 0) {
      return { cardIds: [singles[0].id], isPass: false };
    }

    // 出对子
    const counts = {};
    for (const card of sorted) {
      if (!card.isWild) {
        counts[card.value] = (counts[card.value] || 0) + 1;
      }
    }
    for (const [v, count] of Object.entries(counts)) {
      if (count >= 2) {
        const cards = sorted.filter(c => c.value === Number(v) && !c.isWild).slice(0, 2);
        return { cardIds: cards.map(c => c.id), isPass: false };
      }
    }

    // 实在没有就出最小的单张（含百搭）
    if (sorted.length > 0) {
      return { cardIds: [sorted[0].id], isPass: false };
    }

    return { cardIds: [], isPass: true };
  }

  /**
   * 找能压过上家的牌
   */
  findBeatCards(lastHand) {
    const { type, mainValue, count, isBomb } = lastHand;

    // 策略1: 如果上家是炸弹，我们有更大的炸弹才出
    if (isBomb && type !== HAND_TYPES.ROCKET) {
      const biggerBomb = this.findBomb(mainValue, count, type);
      if (biggerBomb) return biggerBomb;
      // 没有更大炸弹就过
      return null;
    }

    // 策略2: 上家是非炸弹，我们有炸弹就炸（除非手牌很少）
    if (!isBomb && this.hand.length > 5) {
      const bomb = this.findAnyBomb();
      if (bomb && this.hand.length <= 10) {
        return bomb; // 手牌不多时果断炸
      }
    }

    // 策略3: 同类型同数量比较
    const sameType = this.findSameTypeBeat(type, mainValue, count);
    if (sameType) return sameType;

    // 策略4: 上家单张，出稍大的单张
    if (type === HAND_TYPES.SINGLE) {
      return this.findBiggerSingle(mainValue);
    }

    // 策略5: 上家对子，出稍大的对子
    if (type === HAND_TYPES.PAIR) {
      return this.findBiggerPair(mainValue);
    }

    return null;
  }

  /**
   * 找更大的炸弹
   */
  findBeatCards(lastHand) {
    const { type, mainValue, count, isBomb } = lastHand;

    if (isBomb) {
      // 找更大的炸弹
      const bigger = this.findBomb(mainValue, count, type);
      if (bigger) return bigger;
      // 火箭最大
      const rocket = this.findRocket();
      if (rocket) return rocket;
      return null;
    }

    // 非炸弹: 找炸弹炸
    if (this.hand.length <= 8) {
      const bomb = this.findAnyBomb();
      if (bomb) return bomb;
    }

    // 同类型比较
    return this.findSameTypeBeat(type, mainValue, count);
  }

  findBomb(minValue, minCount, minType) {
    const counts = this.getValueCounts();
    const sortedVals = Object.keys(counts).map(Number).sort((a, b) => a - b);

    // 找同类型更大的炸弹
    for (const v of sortedVals) {
      const c = counts[v].length;
      if (c >= 4 && c >= minCount && v > minValue) {
        return counts[v].slice(0, c).map(card => card.id);
      }
    }
    return null;
  }

  findAnyBomb() {
    const counts = this.getValueCounts();
    const sortedVals = Object.keys(counts).map(Number).sort((a, b) => a - b);

    for (const v of sortedVals) {
      const c = counts[v].length;
      if (c >= 4) {
        return counts[v].slice(0, c).map(card => card.id);
      }
    }
    return null;
  }

  findRocket() {
    const jokers = this.hand.filter(c => c.suit === 'joker');
    if (jokers.length >= 4) {
      return jokers.map(c => c.id);
    }
    if (jokers.length >= 2) {
      return jokers.map(c => c.id);
    }
    return null;
  }

  findSameTypeBeat(type, mainValue, count) {
    const counts = this.getValueCounts();
    const sortedVals = Object.keys(counts).map(Number).sort((a, b) => a - b);

    if (type === HAND_TYPES.SINGLE) {
      return this.findBiggerSingle(mainValue);
    }

    if (type === HAND_TYPES.PAIR) {
      return this.findBiggerPair(mainValue);
    }

    if (type === HAND_TYPES.TRIPLE) {
      for (const v of sortedVals) {
        if (counts[v].length >= 3 && v > mainValue) {
          return counts[v].slice(0, 3).map(card => card.id);
        }
      }
    }

    if (type === HAND_TYPES.TRIPLE_ONE) {
      // 找三带二
      let tripleVal = null;
      for (const v of sortedVals) {
        if (counts[v].length >= 3 && v > mainValue) {
          tripleVal = v;
          break;
        }
      }
      if (tripleVal !== null) {
        const cards = counts[tripleVal].slice(0, 3);
        // 找一对
        for (const v2 of sortedVals) {
          if (v2 !== tripleVal && counts[v2].length >= 2) {
            cards.push(...counts[v2].slice(0, 2));
            return cards.map(c => c.id);
          }
        }
      }
    }

    if (type === HAND_TYPES.STRAIGHT) {
      return this.findBiggerStraight(mainValue);
    }

    return null;
  }

  findBiggerSingle(minValue) {
    const sorted = [...this.hand].sort((a, b) => a.value - b.value);
    for (const card of sorted) {
      if (card.value > minValue && !card.isWild) {
        return [card.id];
      }
    }
    return null;
  }

  findBiggerPair(minValue) {
    const counts = this.getValueCounts();
    const sortedVals = Object.keys(counts).map(Number).sort((a, b) => a - b);
    for (const v of sortedVals) {
      if (v > minValue && counts[v].length >= 2) {
        return counts[v].slice(0, 2).map(c => c.id);
      }
    }
    return null;
  }

  findBiggerStraight(minValue) {
    const counts = this.getValueCounts();
    const vals = Object.keys(counts).map(Number).sort((a, b) => a - b);

    // 找5张连续的值
    for (let i = 0; i <= vals.length - 5; i++) {
      const window = vals.slice(i, i + 5);
      if (this.isConsecutive(window) && window[4] > minValue && window[0] >= 3 && window[4] <= 14) {
        const cards = [];
        for (const v of window) {
          cards.push(counts[v][0]);
        }
        return cards.map(c => c.id);
      }
    }
    return null;
  }

  getValueCounts() {
    const counts = {};
    for (const card of this.hand) {
      if (!card.isWild) {
        counts[card.value] = counts[card.value] || [];
        counts[card.value].push(card);
      }
    }
    return counts;
  }

  isConsecutive(sortedVals) {
    for (let i = 1; i < sortedVals.length; i++) {
      if (sortedVals[i] - sortedVals[i - 1] !== 1) return false;
    }
    return true;
  }
}

module.exports = { BotPlayer };
