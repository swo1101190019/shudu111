/**
 * fun2.js - 9×9 数独解题程序（面向对象 + ES6）
 * 满足：81 一维数组输入、单元格对象（答案/行/列/宫/候选数）、唯余/唯一候选/宫排除/隐性唯一/多数对、
 *       排序已确定答案数量、验证方法、基础推理循环、试错回溯、解题日志
 */

// ==================== 常量 ====================
const ROW_LETTERS = 'abcdefghi';  // 行：a~i 对应索引 0~8
const BOX_NAMES = ['宫一', '宫二', '宫三', '宫四', '宫五', '宫六', '宫七', '宫八', '宫九'];
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/**
 * 获取宫索引 (0~8)，从左到右、从上到下
 * 第 a~c 行 1-3 列为宫一，4-6 列为宫二，7-9 列为宫三；d~f 行为宫四/五/六；g~i 行为宫七/八/九
 */
function getBoxIndex(rowIndex, colIndex) {
  return Math.floor(rowIndex / 3) * 3 + Math.floor(colIndex / 3);
}

/**
 * 根据行、列索引得到宫名称
 */
function getBoxName(rowIndex, colIndex) {
  return BOX_NAMES[getBoxIndex(rowIndex, colIndex)];
}

/**
 * 单元格类：答案、行、列、宫、候选数
 */
class Cell {
  constructor(rowIndex, colIndex, answer = 0) {
    this.answer = answer;  // 0 表示空
    this.row = ROW_LETTERS[rowIndex];  // 字母 a~i
    this.col = colIndex + 1;            // 数字 1~9
    this.box = getBoxName(rowIndex, colIndex);
    this.candidates = answer ? [] : [...DIGITS];
    this._ri = rowIndex;
    this._ci = colIndex;
  }

  get isFilled() {
    return this.answer !== 0;
  }

  /** 深拷贝（含候选数），用于试错快照 */
  clone() {
    const c = new Cell(this._ri, this._ci, this.answer);
    c.candidates = [...this.candidates];
    return c;
  }
}

/**
 * 数独棋盘类：9×9 二维数组，每个元素为 Cell
 */
class SudokuBoard {
  constructor(flat81) {
    if (flat81.length !== 81) throw new Error('输入必须为 81 个数字');
    this.cells = [];
    for (let i = 0; i < 9; i++) {
      this.cells[i] = [];
      for (let j = 0; j < 9; j++) {
        const v = flat81[i * 9 + j];
        this.cells[i][j] = new Cell(i, j, typeof v === 'number' && v >= 1 && v <= 9 ? v : 0);
      }
    }
    this.updateAllCandidates();
  }

  /** 获取某宫的所有格（宫索引 0~8） */
  getBoxCells(boxIndex) {
    const sr = Math.floor(boxIndex / 3) * 3, sc = (boxIndex % 3) * 3;
    const list = [];
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 3; c++)
        list.push(this.cells[sr + r][sc + c]);
    return list;
  }

  /** 更新所有空格的候选数（根据当前已填数字） */
  updateAllCandidates() {
    for (let i = 0; i < 9; i++) {
      for (let j = 0; j < 9; j++) {
        const cell = this.cells[i][j];
        if (cell.isFilled) {
          cell.candidates = [];
          continue;
        }
        const used = new Set();
        for (let k = 0; k < 9; k++) {
          if (this.cells[i][k].answer) used.add(this.cells[i][k].answer);
          if (this.cells[k][j].answer) used.add(this.cells[k][j].answer);
        }
        const bi = getBoxIndex(i, j);
        this.getBoxCells(bi).forEach(c => { if (c.answer) used.add(c.answer); });
        cell.candidates = DIGITS.filter(n => !used.has(n));
      }
    }

    
  }

  /** 快照当前棋盘（含候选数），用于试错回退 */
  snapshot() {
    const board = new SudokuBoard(this.toFlat81());
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 9; j++)
        board.cells[i][j].candidates = [...this.cells[i][j].candidates];
    return board;
  }

  /** 转为 81 一维数组（答案） */
  toFlat81() {
    const out = [];
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 9; j++)
        out.push(this.cells[i][j].answer);
    return out;
  }

  /** 转为 9×9 二维数组（仅答案） */
  toGrid() {
    return this.cells.map(row => row.map(c => c.answer));
  }

  /** 是否已全部填满 */
  isComplete() {
    return this.cells.every(row => row.every(c => c.isFilled));
  }

  /** 是否有矛盾（某格无候选且未填） */
  hasConflict() {
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 9; j++) {
        const c = this.cells[i][j];
        if (!c.isFilled && c.candidates.length === 0) return true;
      }
    return false;
  }
}

// ==================== 验证数字位置正确性（独立封装） ====================
/**
 * 验证在指定位置填入数字是否符合数独规则（同行/同列/同宫无重复）
 * @param {SudokuBoard} board - 当前棋盘
 * @param {string} rowLabel - 行字母 'a'~'i'
 * @param {number} colLabel - 列数字 1~9
 * @param {number} num - 要填入的数字 1~9
 * @returns {boolean}
 */
function validatePosition(board, rowLabel, colLabel, num) {
  const ri = ROW_LETTERS.indexOf(rowLabel);
  const ci = colLabel - 1;
  if (ri < 0 || ci < 0 || ci > 8) return false;
  for (let k = 0; k < 9; k++) {
    if (board.cells[ri][k].answer === num && k !== ci) return false;
    if (board.cells[k][ci].answer === num && k !== ri) return false;
  }
  const bi = getBoxIndex(ri, ci);
  const boxCells = board.getBoxCells(bi);
  for (const c of boxCells) {
    if (c.answer === num && (c._ri !== ri || c._ci !== ci)) return false;
  }
  return true;
}

// ==================== 排序已确定答案的数量（按宫，从多到少） ====================
/**
 * 返回宫索引数组 0~8，按该宫内已填数字数量从多到少排序
 */
function sortBoxesByFilledCount(board) {
  const counts = Array.from({ length: 9 }, (_, bi) => ({
    index: bi,
    count: board.getBoxCells(bi).filter(c => c.isFilled).length
  }));
  counts.sort((a, b) => b.count - a.count);
  return counts.map(x => x.index);
}

// ==================== 解题方法（独立函数） ====================

/**
 * 唯一候选：某格候选数仅 1 个时，验证后填入
 * @returns {{ applied: boolean, cell?: Cell, num?: number, log?: object }}
 */
function applyUniqueCandidate(board, logStep) {
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      const cell = board.cells[i][j];
      if (cell.isFilled || cell.candidates.length !== 1) continue;
      const num = cell.candidates[0];
      const ok = validatePosition(board, cell.row, cell.col, num);
      if (!ok) return { applied: false, conflict: true };
      cell.answer = num;
      cell.candidates = [];
      board.updateAllCandidates();
      const msg = `唯一候选：单元格(${cell.row}${cell.col}，${cell.box})候选数仅剩 [${num}]，验证通过后填入 ${num}`;
      if (logStep) logStep('唯一候选', `${cell.row}${cell.col}`, cell.box, `填入 ${num}`, msg, true);
      return { applied: true, cell, num };
    }
  }
  return { applied: false };
}

/**
 * 唯余：在行/列/宫中，某数字只能出现在一个空位，则在该格填入
 * 这里对行、列、宫分别检查：对数字 1~9，若该单元内只有一格含该候选，则填入
 */
function applyWeiyu(board, logStep) {
  const tryUnit = (cells, unitName) => {
    for (const num of DIGITS) {
      const poss = cells.filter(c => !c.isFilled && c.candidates.includes(num));
      if (poss.length !== 1) continue;
      const cell = poss[0];
      if (!validatePosition(board, cell.row, cell.col, num)) return { applied: false, conflict: true };
      cell.answer = num;
      cell.candidates = [];
      board.updateAllCandidates();
      const msg = `唯余：在${unitName}中数字 ${num} 只能出现在 (${cell.row}${cell.col})，填入 ${num}`;
      if (logStep) logStep('唯余', `${cell.row}${cell.col}`, cell.box, `填入 ${num}`, msg, true);
      return { applied: true, cell, num };
    }
    return { applied: false };
  };
  for (let i = 0; i < 9; i++) {
    const rowCells = board.cells[i].slice();
    const res = tryUnit(rowCells, `第${board.cells[i][0].row}行`);
    if (res.applied) return res;
    if (res.conflict) return res;
  }
  for (let j = 0; j < 9; j++) {
    const colCells = Array.from({ length: 9 }, (_, i) => board.cells[i][j]);
    const res = tryUnit(colCells, `第${j + 1}列`);
    if (res.applied) return res;
    if (res.conflict) return res;
  }
  for (let bi = 0; bi < 9; bi++) {
    const res = tryUnit(board.getBoxCells(bi), board.cells[Math.floor(bi/3)*3][(bi%3)*3].box);
    if (res.applied) return res;
    if (res.conflict) return res;
  }
  return { applied: false };
}

/**
 * 宫排除（区块排除）：按「已确定答案数量」从多到少的宫顺序，检查某宫内某数字是否只在一行/一列，
 * 则从该行/该列在其他宫中的格排除该候选
 */
function applyBoxElimination(board, logStep) {
  const boxOrder = sortBoxesByFilledCount(board);
  for (const bi of boxOrder) {
    const boxCells = board.getBoxCells(bi);
    for (const num of DIGITS) {
      const emptyWithNum = boxCells.filter(c => !c.isFilled && c.candidates.includes(num));
      if (emptyWithNum.length <= 1) continue;
      const rows = new Set(emptyWithNum.map(c => c._ri));
      const cols = new Set(emptyWithNum.map(c => c._ci));
      const boxName = boxCells[0].box;
      if (rows.size === 1) {
        const r = [...rows][0];
        let changed = false;
        for (let j = 0; j < 9; j++) {
          if (getBoxIndex(r, j) === bi) continue;
          const cell = board.cells[r][j];
          if (!cell.isFilled && cell.candidates.includes(num)) {
            cell.candidates = cell.candidates.filter(x => x !== num);
            changed = true;
          }
        }
        if (changed && logStep) {
          logStep('宫排除', `行${ROW_LETTERS[r]}`, boxName, `数字${num}仅在本宫该行，从该行他宫排除`, `宫排除：${boxName}中数字${num}只在第${ROW_LETTERS[r]}行，从该行其他宫排除${num}`, false);
          return { applied: true };
        }
      }
      if (cols.size === 1) {
        const c = [...cols][0];
        let changed = false;
        for (let i = 0; i < 9; i++) {
          if (getBoxIndex(i, c) === bi) continue;
          const cell = board.cells[i][c];
          if (!cell.isFilled && cell.candidates.includes(num)) {
            cell.candidates = cell.candidates.filter(x => x !== num);
            changed = true;
          }
        }
        if (changed && logStep) {
          logStep('宫排除', `列${c + 1}`, boxName, `数字${num}仅在本宫该列，从该列他宫排除`, `宫排除：${boxName}中数字${num}只在第${c+1}列，从该列其他宫排除${num}`, false);
          return { applied: true };
        }
      }
    }
  }
  return { applied: false };
}

/**
 * 隐性唯一：某行/列/宫中某数字只在一个空位的候选数中出现，则在该格填入
 * （与唯余类似，这里按「只在一格出现」统一处理，避免重复可合并；为与需求对应保留独立命名）
 */
function applyHiddenSingle(board, logStep) {
  const tryUnit = (cells, unitName) => {
    for (const num of DIGITS) {
      const poss = cells.filter(c => !c.isFilled && c.candidates.includes(num));
      if (poss.length !== 1) continue;
      const cell = poss[0];
      if (!validatePosition(board, cell.row, cell.col, num)) return { applied: false, conflict: true };
      cell.answer = num;
      cell.candidates = [];
      board.updateAllCandidates();
      const msg = `隐性唯一：在${unitName}中数字 ${num} 只能在 (${cell.row}${cell.col})，填入 ${num}`;
      if (logStep) logStep('隐性唯一', `${cell.row}${cell.col}`, cell.box, `填入 ${num}`, msg, true);
      return { applied: true, cell, num };
    }
    return { applied: false };
  };
  for (let i = 0; i < 9; i++) {
    const res = tryUnit(board.cells[i].slice(), `第${board.cells[i][0].row}行`);
    if (res.applied) return res;
    if (res.conflict) return res;
  }
  for (let j = 0; j < 9; j++) {
    const colCells = Array.from({ length: 9 }, (_, i) => board.cells[i][j]);
    const res = tryUnit(colCells, `第${j + 1}列`);
    if (res.applied) return res;
    if (res.conflict) return res;
  }
  for (let bi = 0; bi < 9; bi++) {
    const res = tryUnit(board.getBoxCells(bi), BOX_NAMES[bi]);
    if (res.applied) return res;
    if (res.conflict) return res;
  }
  return { applied: false };
}

/**
 * 多数对（裸对）：两格候选数完全相同且只有 2 个，则从同行/列/宫其他格排除这两个数
 */
function applyNakedPair(board, logStep) {
  const removeFromUnit = (cells, pairCells, pairNums, unitName) => {
    const toRemove = cells.filter(c => !c.isFilled && !pairCells.includes(c) && (c.candidates.includes(pairNums[0]) || c.candidates.includes(pairNums[1])));
    if (toRemove.length === 0) return false;
    for (const c of toRemove) {
      if (c.candidates.includes(pairNums[0])) c.candidates = c.candidates.filter(x => x !== pairNums[0]);
      if (c.candidates.includes(pairNums[1])) c.candidates = c.candidates.filter(x => x !== pairNums[1]);
    }
    if (logStep) logStep('多数对', pairCells.map(c => `${c.row}${c.col}`).join(','), pairCells[0].box, `从${unitName}其他格排除 ${pairNums.join(',')}`, `多数对：${unitName}中 ${pairCells.map(c => `(${c.row}${c.col})`).join('、')} 仅候选 ${pairNums.join(',')}，从同单元其他格排除`, false);
    return true;
  };
  const findPairIn = (cells, unitName) => {
    const empty = cells.filter(c => !c.isFilled && c.candidates.length === 2);
    for (let a = 0; a < empty.length; a++) {
      for (let b = a + 1; b < empty.length; b++) {
        const ca = empty[a], cb = empty[b];
        const sa = [...ca.candidates].sort((x, y) => x - y).join(',');
        const sb = [...cb.candidates].sort((x, y) => x - y).join(',');
        if (sa !== sb) continue;
        const pairNums = [...ca.candidates];
        if (removeFromUnit(cells, [ca, cb], pairNums, unitName)) return true;
      }
    }
    return false;
  };
  for (let i = 0; i < 9; i++) {
    if (findPairIn(board.cells[i].slice(), `第${ROW_LETTERS[i]}行`)) return { applied: true };
  }
  for (let j = 0; j < 9; j++) {
    const colCells = Array.from({ length: 9 }, (_, i) => board.cells[i][j]);
    if (findPairIn(colCells, `第${j+1}列`)) return { applied: true };
  }
  for (let bi = 0; bi < 9; bi++) {
    if (findPairIn(board.getBoxCells(bi), BOX_NAMES[bi])) return { applied: true };
  }
  return { applied: false };
}

// ==================== 进阶解题方法：裸三元/四元、隐性数对/三元、X-Wing、Swordfish ====================

/**
 * 裸三元组：同一单元内 3 格合起来只含 3 种候选，则从该单元其余格排除这 3 个数
 */
function applyNakedTriple(board, logStep) {
  const tryUnit = (cells, unitName) => {
    const empty = cells.filter(c => !c.isFilled);
    if (empty.length < 3) return false;
    for (let a = 0; a < empty.length; a++) {
      for (let b = a + 1; b < empty.length; b++) {
        for (let c = b + 1; c < empty.length; c++) {
          const ca = empty[a], cb = empty[b], cc = empty[c];
          const union = new Set([...ca.candidates, ...cb.candidates, ...cc.candidates]);
          if (union.size !== 3) continue;
          const nums = [...union];
          const toRemove = cells.filter(cell => !cell.isFilled && cell !== ca && cell !== cb && cell !== cc &&
            (cell.candidates.some(n => nums.includes(n))));
          if (toRemove.length === 0) continue;
          let changed = false;
          for (const cell of toRemove) {
            const before = cell.candidates.length;
            cell.candidates = cell.candidates.filter(n => !nums.includes(n));
            if (cell.candidates.length < before) changed = true;
          }
          if (changed && logStep) {
            logStep('裸三元组', [ca, cb, cc].map(x => `${x.row}${x.col}`).join(','), ca.box,
              `从${unitName}其他格排除 ${nums.join(',')}`, `裸三元组：${unitName}中三格仅候选 ${nums.join(',')}，从同单元其他格排除`, false);
            return true;
          }
        }
      }
    }
    return false;
  };
  for (let i = 0; i < 9; i++) {
    if (tryUnit(board.cells[i].slice(), `第${ROW_LETTERS[i]}行`)) return { applied: true };
  }
  for (let j = 0; j < 9; j++) {
    const colCells = Array.from({ length: 9 }, (_, i) => board.cells[i][j]);
    if (tryUnit(colCells, `第${j + 1}列`)) return { applied: true };
  }
  for (let bi = 0; bi < 9; bi++) {
    if (tryUnit(board.getBoxCells(bi), BOX_NAMES[bi])) return { applied: true };
  }
  return { applied: false };
}

/**
 * 裸四元组：同一单元内 4 格合起来只含 4 种候选，则从该单元其余格排除这 4 个数
 */
function applyNakedQuad(board, logStep) {
  const tryUnit = (cells, unitName) => {
    const empty = cells.filter(c => !c.isFilled);
    if (empty.length < 4) return false;
    for (let a = 0; a < empty.length; a++) {
      for (let b = a + 1; b < empty.length; b++) {
        for (let c = b + 1; c < empty.length; c++) {
          for (let d = c + 1; d < empty.length; d++) {
            const cels = [empty[a], empty[b], empty[c], empty[d]];
            const union = new Set(cels.flatMap(cell => cell.candidates));
            if (union.size !== 4) continue;
            const nums = [...union];
            const toRemove = cells.filter(cell => !cell.isFilled && !cels.includes(cell) &&
              cell.candidates.some(n => nums.includes(n)));
            if (toRemove.length === 0) continue;
            let changed = false;
            for (const cell of toRemove) {
              const before = cell.candidates.length;
              cell.candidates = cell.candidates.filter(n => !nums.includes(n));
              if (cell.candidates.length < before) changed = true;
            }
            if (changed && logStep) {
              logStep('裸四元组', cels.map(x => `${x.row}${x.col}`).join(','), cels[0].box,
                `从${unitName}其他格排除 ${nums.join(',')}`, `裸四元组：${unitName}中四格仅候选 ${nums.join(',')}，从同单元其他格排除`, false);
              return true;
            }
          }
        }
      }
    }
    return false;
  };
  for (let i = 0; i < 9; i++) {
    if (tryUnit(board.cells[i].slice(), `第${ROW_LETTERS[i]}行`)) return { applied: true };
  }
  for (let j = 0; j < 9; j++) {
    const colCells = Array.from({ length: 9 }, (_, i) => board.cells[i][j]);
    if (tryUnit(colCells, `第${j + 1}列`)) return { applied: true };
  }
  for (let bi = 0; bi < 9; bi++) {
    if (tryUnit(board.getBoxCells(bi), BOX_NAMES[bi])) return { applied: true };
  }
  return { applied: false };
}

/**
 * 隐性数对：同一单元内某两个数字只出现在相同的两格，则这两格只保留这两个候选
 */
function applyHiddenPair(board, logStep) {
  const tryUnit = (cells, unitName) => {
    const empty = cells.filter(c => !c.isFilled);
    if (empty.length < 2) return false;
    for (const d1 of DIGITS) {
      const pos1 = empty.filter(c => c.candidates.includes(d1));
      if (pos1.length !== 2) continue;
      for (const d2 of DIGITS) {
        if (d2 <= d1) continue;
        const pos2 = empty.filter(c => c.candidates.includes(d2));
        if (pos2.length !== 2) continue;
        const id = (c) => c._ri * 9 + c._ci;
        const set1 = new Set(pos1.map(id)), set2 = new Set(pos2.map(id));
        if (set1.size !== 2 || set2.size !== 2 || [...set1].some(x => !set2.has(x))) continue;
        const [ca, cb] = pos1;
        const only = new Set([d1, d2]);
        const need = [...ca.candidates, ...cb.candidates].some(n => !only.has(n));
        if (!need) continue;
        const beforeA = ca.candidates.length, beforeB = cb.candidates.length;
        ca.candidates = ca.candidates.filter(n => only.has(n));
        cb.candidates = cb.candidates.filter(n => only.has(n));
        if (ca.candidates.length < beforeA || cb.candidates.length < beforeB) {
          if (logStep) logStep('隐性数对', `${ca.row}${ca.col},${cb.row}${cb.col}`, ca.box,
            `仅保留候选 ${d1},${d2}`, `隐性数对：${unitName}中数字 ${d1},${d2} 只在这两格，两格仅保留 ${d1},${d2}`, false);
          return true;
        }
      }
    }
    return false;
  };
  for (let i = 0; i < 9; i++) {
    if (tryUnit(board.cells[i].slice(), `第${ROW_LETTERS[i]}行`)) return { applied: true };
  }
  for (let j = 0; j < 9; j++) {
    const colCells = Array.from({ length: 9 }, (_, i) => board.cells[i][j]);
    if (tryUnit(colCells, `第${j + 1}列`)) return { applied: true };
  }
  for (let bi = 0; bi < 9; bi++) {
    if (tryUnit(board.getBoxCells(bi), BOX_NAMES[bi])) return { applied: true };
  }
  return { applied: false };
}

/**
 * 隐性三元组：同一单元内某三个数字只出现在相同的三格，则这三格只保留这三个候选
 */
function applyHiddenTriple(board, logStep) {
  const tryUnit = (cells, unitName) => {
    const empty = cells.filter(c => !c.isFilled);
    if (empty.length < 3) return false;
    for (const d1 of DIGITS) {
      const pos1 = empty.filter(c => c.candidates.includes(d1));
      if (pos1.length < 2 || pos1.length > 3) continue;
      for (const d2 of DIGITS) {
        if (d2 <= d1) continue;
        const pos2 = empty.filter(c => c.candidates.includes(d2));
        if (pos2.length < 2 || pos2.length > 3) continue;
        for (const d3 of DIGITS) {
          if (d3 <= d2) continue;
          const pos3 = empty.filter(c => c.candidates.includes(d3));
          if (pos3.length < 2 || pos3.length > 3) continue;
          const union = new Set([...pos1, ...pos2, ...pos3]);
          if (union.size !== 3) continue;
          const tri = [...union];
          const only = new Set([d1, d2, d3]);
          let changed = false;
          for (const cell of tri) {
            const before = cell.candidates.length;
            cell.candidates = cell.candidates.filter(n => only.has(n));
            if (cell.candidates.length < before) changed = true;
          }
          if (changed && logStep) {
            logStep('隐性三元组', tri.map(x => `${x.row}${x.col}`).join(','), tri[0].box,
              `三格仅保留候选 ${d1},${d2},${d3}`, `隐性三元组：${unitName}中数字 ${d1},${d2},${d3} 只在这三格，三格仅保留`, false);
            return true;
          }
        }
      }
    }
    return false;
  };
  for (let i = 0; i < 9; i++) {
    if (tryUnit(board.cells[i].slice(), `第${ROW_LETTERS[i]}行`)) return { applied: true };
  }
  for (let j = 0; j < 9; j++) {
    const colCells = Array.from({ length: 9 }, (_, i) => board.cells[i][j]);
    if (tryUnit(colCells, `第${j + 1}列`)) return { applied: true };
  }
  for (let bi = 0; bi < 9; bi++) {
    if (tryUnit(board.getBoxCells(bi), BOX_NAMES[bi])) return { applied: true };
  }
  return { applied: false };
}

/**
 * X-Wing：某数字在两行中只出现在相同两列（或两列中只出现在相同两行），则从该两列（或两行）其余格排除该数字
 */
function applyXWing(board, logStep) {
  for (const num of DIGITS) {
    const rowCols = []; // rowCols[i] = 第 i 行中数字 num 的候选列索引集合
    for (let i = 0; i < 9; i++) {
      const cols = [];
      for (let j = 0; j < 9; j++) {
        const c = board.cells[i][j];
        if (!c.isFilled && c.candidates.includes(num)) cols.push(j);
      }
      if (cols.length === 2) rowCols.push({ row: i, cols: cols.sort((a, b) => a - b) });
    }
    for (let a = 0; a < rowCols.length; a++) {
      for (let b = a + 1; b < rowCols.length; b++) {
        const ra = rowCols[a], rb = rowCols[b];
        if (ra.cols[0] !== rb.cols[0] || ra.cols[1] !== rb.cols[1]) continue;
        const [c1, c2] = ra.cols;
        let changed = false;
        for (let i = 0; i < 9; i++) {
          if (i === ra.row || i === rb.row) continue;
          for (const j of [c1, c2]) {
            const cell = board.cells[i][j];
            if (!cell.isFilled && cell.candidates.includes(num)) {
              cell.candidates = cell.candidates.filter(x => x !== num);
              changed = true;
            }
          }
        }
        if (changed && logStep) {
          logStep('X-Wing', `行${ROW_LETTERS[ra.row]},${ROW_LETTERS[rb.row]}列${c1+1},${c2+1}`, '-',
            `数字${num}从第${c1+1},${c2+1}列其他格排除`, `X-Wing：数字${num}在第${ROW_LETTERS[ra.row]},${ROW_LETTERS[rb.row]}行仅在第${c1+1},${c2+1}列，从该两列其他行排除`, false);
          return { applied: true };
        }
      }
    }
    const colRows = [];
    for (let j = 0; j < 9; j++) {
      const rows = [];
      for (let i = 0; i < 9; i++) {
        const c = board.cells[i][j];
        if (!c.isFilled && c.candidates.includes(num)) rows.push(i);
      }
      if (rows.length === 2) colRows.push({ col: j, rows: rows.sort((a, b) => a - b) });
    }
    for (let a = 0; a < colRows.length; a++) {
      for (let b = a + 1; b < colRows.length; b++) {
        const ca = colRows[a], cb = colRows[b];
        if (ca.rows[0] !== cb.rows[0] || ca.rows[1] !== cb.rows[1]) continue;
        const [r1, r2] = ca.rows;
        let changed = false;
        for (let j = 0; j < 9; j++) {
          if (j === ca.col || j === cb.col) continue;
          for (const i of [r1, r2]) {
            const cell = board.cells[i][j];
            if (!cell.isFilled && cell.candidates.includes(num)) {
              cell.candidates = cell.candidates.filter(x => x !== num);
              changed = true;
            }
          }
        }
        if (changed && logStep) {
          logStep('X-Wing', `列${ca.col+1},${cb.col+1}行${ROW_LETTERS[r1]},${ROW_LETTERS[r2]}`, '-',
            `数字${num}从第${ROW_LETTERS[r1]},${ROW_LETTERS[r2]}行其他格排除`, `X-Wing：数字${num}在第${ca.col+1},${cb.col+1}列仅在第${ROW_LETTERS[r1]},${ROW_LETTERS[r2]}行，从该两行其他列排除`, false);
          return { applied: true };
        }
      }
    }
  }
  return { applied: false };
}

/**
 * Swordfish：某数字在三行中只出现在同一组三列（或三列中只出现在同一组三行），则从该三列（或三行）其余格排除该数字
 */
function applySwordfish(board, logStep) {
  for (const num of DIGITS) {
    const rowCols = [];
    for (let i = 0; i < 9; i++) {
      const cols = [];
      for (let j = 0; j < 9; j++) {
        const c = board.cells[i][j];
        if (!c.isFilled && c.candidates.includes(num)) cols.push(j);
      }
      if (cols.length >= 2 && cols.length <= 3) rowCols.push({ row: i, cols: [...new Set(cols)].sort((a, b) => a - b) });
    }
    if (rowCols.length < 3) continue;
    for (let a = 0; a < rowCols.length; a++) {
      for (let b = a + 1; b < rowCols.length; b++) {
        for (let c = b + 1; c < rowCols.length; c++) {
          const allCols = new Set([...rowCols[a].cols, ...rowCols[b].cols, ...rowCols[c].cols]);
          if (allCols.size !== 3) continue;
          const colList = [...allCols];
          let changed = false;
          for (let i = 0; i < 9; i++) {
            if (i === rowCols[a].row || i === rowCols[b].row || i === rowCols[c].row) continue;
            for (const j of colList) {
              const cell = board.cells[i][j];
              if (!cell.isFilled && cell.candidates.includes(num)) {
                cell.candidates = cell.candidates.filter(x => x !== num);
                changed = true;
              }
            }
          }
          if (changed && logStep) {
            logStep('Swordfish', `行${ROW_LETTERS[rowCols[a].row]},${ROW_LETTERS[rowCols[b].row]},${ROW_LETTERS[rowCols[c].row]}列${colList.map(x=>x+1).join(',')}`, '-',
              `数字${num}从该三列其他行排除`, `Swordfish：数字${num}在三行中仅分布于三列，从该三列其他行排除`, false);
            return { applied: true };
          }
        }
      }
    }
    const colRows = [];
    for (let j = 0; j < 9; j++) {
      const rows = [];
      for (let i = 0; i < 9; i++) {
        const c = board.cells[i][j];
        if (!c.isFilled && c.candidates.includes(num)) rows.push(i);
      }
      if (rows.length >= 2 && rows.length <= 3) colRows.push({ col: j, rows: [...new Set(rows)].sort((a, b) => a - b) });
    }
    if (colRows.length < 3) continue;
    for (let a = 0; a < colRows.length; a++) {
      for (let b = a + 1; b < colRows.length; b++) {
        for (let c = b + 1; c < colRows.length; c++) {
          const allRows = new Set([...colRows[a].rows, ...colRows[b].rows, ...colRows[c].rows]);
          if (allRows.size !== 3) continue;
          const rowList = [...allRows];
          let changed = false;
          for (let j = 0; j < 9; j++) {
            if (j === colRows[a].col || j === colRows[b].col || j === colRows[c].col) continue;
            for (const i of rowList) {
              const cell = board.cells[i][j];
              if (!cell.isFilled && cell.candidates.includes(num)) {
                cell.candidates = cell.candidates.filter(x => x !== num);
                changed = true;
              }
            }
          }
          if (changed && logStep) {
            logStep('Swordfish', `列${colRows[a].col+1},${colRows[b].col+1},${colRows[c].col+1}行${rowList.map(r=>ROW_LETTERS[r]).join(',')}`, '-',
              `数字${num}从该三行其他列排除`, `Swordfish：数字${num}在三列中仅分布于三行，从该三行其他列排除`, false);
            return { applied: true };
          }
        }
      }
    }
  }
  return { applied: false };
}

// ==================== 基础推理一轮（唯一 → 排除 → 多数对） ====================
function runBasicStep(board, stepIndex, logList) {
  const logStep = (method, cellDesc, box, fillDesc, detail, triggerLoop) => {
    logList.push({
      步骤: stepIndex,
      方法: method,
      单元格: cellDesc,
      宫: box,
      候选数变化或填入: fillDesc,
      详情: detail,
      验证结果: '通过',
      触发循环: !!triggerLoop
    });
  };

  let r = applyUniqueCandidate(board, logStep);
  if (r.applied) return { done: true, conflict: false };
  if (r.conflict) return { done: false, conflict: true };

  r = applyWeiyu(board, logStep);
  if (r.applied) return { done: true, conflict: false };
  if (r.conflict) return { done: false, conflict: true };

  r = applyBoxElimination(board, logStep);
  if (r.applied) return { done: true, conflict: false };

  r = applyHiddenSingle(board, logStep);
  if (r.applied) return { done: true, conflict: false };
  if (r.conflict) return { done: false, conflict: true };

  r = applyNakedPair(board, logStep);
  if (r.applied) return { done: true, conflict: false };

  return { done: false, conflict: false };
}

// ==================== 进阶推理一轮（裸三元/四元、隐性数对/三元、X-Wing、Swordfish） ====================
function runAdvancedStep(board, stepIndex, logList) {
  const logStep = (method, cellDesc, box, fillDesc, detail) => {
    logList.push({
      步骤: stepIndex,
      方法: method,
      单元格: cellDesc,
      宫: box,
      候选数变化或填入: fillDesc,
      详情: detail,
      验证结果: '通过',
      触发循环: true
    });
  };

  let r = applyNakedTriple(board, logStep);
  if (r.applied) return { done: true };
  r = applyNakedQuad(board, logStep);
  if (r.applied) return { done: true };
  r = applyHiddenPair(board, logStep);
  if (r.applied) return { done: true };
  r = applyHiddenTriple(board, logStep);
  if (r.applied) return { done: true };
  r = applyXWing(board, logStep);
  if (r.applied) return { done: true };
  r = applySwordfish(board, logStep);
  if (r.applied) return { done: true };
  return { done: false };
}

// ==================== 试错：选候选数最少的空格，试填一个候选 ====================
function pickCellWithFewestCandidates(board) {
  let best = null;
  let minLen = 10;
  for (let i = 0; i < 9; i++) {
    for (let j = 0; j < 9; j++) {
      const c = board.cells[i][j];
      if (c.isFilled) continue;
      if (c.candidates.length < minLen) {
        minLen = c.candidates.length;
        best = { cell: c, i, j };
      }
    }
  }
  return best;
}

/**
 * 主解题入口：基础推理循环 + 卡住时试错
 * @param {number[]|string} flat81 - 81 个数字，0 为空；或 81 位数字字符串
 * @param {{ onStep?: (boardGrid: number[][], logEntry: object, durationMs: number) => void }} options - 可选，onStep 会在每一步执行后被调用，用于可视化
 * @returns {{ solved: boolean, finalBoard: number[][]|null, log: object[], steps?: { board: number[][], logEntry: object, durationMs: number }[] }}
 */
function solveSudokuFun2(flat81, options) {
  const onStep = options && options.onStep;
  const logList = [];
  const stepRecords = [];  // 用于可视化：每步的棋盘、日志、耗时
  let stepIndex = 0;

  const normalizeInput = (arr) => {
    if (Array.isArray(arr) && arr.length === 81) return arr;
    if (typeof arr === 'string') {
      const digits = arr.replace(/[^0-9]/g, '');
      if (digits.length !== 81) return null;
      return digits.split('').map(Number);
    }
    return null;
  };

  const raw = normalizeInput(flat81);
  if (!raw) {
    logList.push({ 步骤: 0, 方法: '错误', 单元格: '-', 宫: '-', 详情: '输入必须为 81 个数字（0 表示空）', 验证结果: '失败' });
    return { solved: false, finalBoard: null, log: logList, steps: stepRecords };
  }

  let t0 = Date.now();
  let board = new SudokuBoard(raw);
  logList.push({
    步骤: stepIndex++,
    方法: '初始化',
    单元格: '全部',
    宫: '-',
    候选数变化或填入: '81 个数转为 9×9 棋盘，初始化候选数',
    详情: '输入已转化为 9×9 二维数组，每个单元格包含：答案、行(a~i)、列(1~9)、宫(宫一~宫九)、候选数',
    验证结果: '完成',
    触发循环: false
  });
  const initDuration = Date.now() - t0;
  if (onStep) {
    const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: initDuration };
    stepRecords.push(rec);
    onStep(rec.board, rec.logEntry, rec.durationMs);
  }

  // 基础推理循环
  for (;;) {
    t0 = Date.now();
    const result = runBasicStep(board, stepIndex, logList);
    const duration = Date.now() - t0;
    stepIndex++;
    if (result.conflict) {
      logList.push({ 步骤: stepIndex, 方法: '矛盾', 单元格: '-', 宫: '-', 详情: '基础推理发现矛盾', 验证结果: '失败' });
      if (onStep) {
        const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: duration };
        stepRecords.push(rec);
        onStep(rec.board, rec.logEntry, rec.durationMs);
      }
      return { solved: false, finalBoard: null, log: logList, steps: stepRecords };
    }
    if (result.done) {
      if (onStep) {
        const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: duration };
        stepRecords.push(rec);
        onStep(rec.board, rec.logEntry, rec.durationMs);
      }
      continue;
    }
    break;
  }

  if (board.isComplete()) {
    logList.push({ 步骤: stepIndex, 方法: '完成', 单元格: '-', 宫: '-', 详情: '基础推理已填满全部格子', 验证结果: '通过', 触发循环: false });
    if (onStep) {
      const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: 0 };
      stepRecords.push(rec);
      onStep(rec.board, rec.logEntry, rec.durationMs);
    }
    return { solved: true, finalBoard: board.toGrid(), log: logList, steps: stepRecords };
  }

  // 进阶推理与基础推理交替，直到两者都无法再推进
  for (;;) {
    let advancedDone = false;
    for (;;) {
      t0 = Date.now();
      const advResult = runAdvancedStep(board, stepIndex, logList);
      const advDuration = Date.now() - t0;
      stepIndex++;
      if (advResult.done) {
        advancedDone = true;
        if (onStep) {
          const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: advDuration };
          stepRecords.push(rec);
          onStep(rec.board, rec.logEntry, rec.durationMs);
        }
        continue;
      }
      break;
    }
    if (board.isComplete()) {
      logList.push({ 步骤: stepIndex, 方法: '完成', 单元格: '-', 宫: '-', 详情: '进阶推理后已填满全部格子', 验证结果: '通过', 触发循环: false });
      if (onStep) {
        const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: 0 };
        stepRecords.push(rec);
        onStep(rec.board, rec.logEntry, rec.durationMs);
      }
      return { solved: true, finalBoard: board.toGrid(), log: logList, steps: stepRecords };
    }
    if (!advancedDone) break;
    for (;;) {
      t0 = Date.now();
      const result = runBasicStep(board, stepIndex, logList);
      const duration = Date.now() - t0;
      stepIndex++;
      if (result.conflict) {
        logList.push({ 步骤: stepIndex, 方法: '矛盾', 单元格: '-', 宫: '-', 详情: '进阶后基础推理发现矛盾', 验证结果: '失败' });
        if (onStep) {
          const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: duration };
          stepRecords.push(rec);
          onStep(rec.board, rec.logEntry, rec.durationMs);
        }
        return { solved: false, finalBoard: null, log: logList, steps: stepRecords };
      }
      if (result.done) {
        if (onStep) {
          const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: duration };
          stepRecords.push(rec);
          onStep(rec.board, rec.logEntry, rec.durationMs);
        }
        continue;
      }
      break;
    }
    if (board.isComplete()) {
      logList.push({ 步骤: stepIndex, 方法: '完成', 单元格: '-', 宫: '-', 详情: '进阶推理后已填满全部格子', 验证结果: '通过', 触发循环: false });
      if (onStep) {
        const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: 0 };
        stepRecords.push(rec);
        onStep(rec.board, rec.logEntry, rec.durationMs);
      }
      return { solved: true, finalBoard: board.toGrid(), log: logList, steps: stepRecords };
    }
  }

  // 试错阶段
  function tryGuess(snap, depth, tryLog) {
    if (snap.isComplete()) return snap;
    if (snap.hasConflict()) return null;
    const pick = pickCellWithFewestCandidates(snap);
    if (!pick || pick.cell.candidates.length === 0) return null;
    const { cell, i, j } = pick;
    const cands = [...cell.candidates];
    for (const num of cands) {
      t0 = Date.now();
      const board2 = snap.snapshot();
      const c2 = board2.cells[i][j];
      c2.answer = num;
      c2.candidates = [];
      board2.updateAllCandidates();
      tryLog.push({ 步骤: stepIndex++, 方法: '试错', 单元格: `${cell.row}${cell.col}`, 宫: cell.box, 候选数变化或填入: `试填 ${num}`, 详情: `候选数最少格(${cell.row}${cell.col})，候选[${cands.join(',')}]，试填 ${num}`, 验证结果: '通过', 触发循环: true });
      const guessDuration = Date.now() - t0;
      if (onStep) {
        const rec = { board: board2.toGrid(), logEntry: tryLog[tryLog.length - 1], durationMs: guessDuration };
        stepRecords.push(rec);
        onStep(rec.board, rec.logEntry, rec.durationMs);
      }
      let current = board2;
      for (;;) {
        t0 = Date.now();
        const res = runBasicStep(current, stepIndex, tryLog);
        const stepDuration = Date.now() - t0;
        stepIndex++;
        if (res.conflict) {
          tryLog.push({ 步骤: stepIndex, 方法: '试错回退', 单元格: `${cell.row}${cell.col}`, 宫: cell.box, 候选数变化或填入: `试填 ${num} 导致矛盾，回退`, 详情: '该分支矛盾，尝试下一候选', 验证结果: '失败', 触发循环: true });
          if (onStep) {
            const rec = { board: current.toGrid(), logEntry: tryLog[tryLog.length - 1], durationMs: stepDuration };
            stepRecords.push(rec);
            onStep(rec.board, rec.logEntry, rec.durationMs);
          }
          break;
        }
        if (res.done) {
          if (onStep) {
            const rec = { board: current.toGrid(), logEntry: tryLog[tryLog.length - 1], durationMs: stepDuration };
            stepRecords.push(rec);
            onStep(rec.board, rec.logEntry, rec.durationMs);
          }
          continue;
        }
        break;
      }
      if (current.isComplete()) return current;
      if (current.hasConflict()) continue;
      for (;;) {
        t0 = Date.now();
        const advRes = runAdvancedStep(current, stepIndex, tryLog);
        const advDuration = Date.now() - t0;
        stepIndex++;
        if (advRes.done) {
          if (onStep) {
            const rec = { board: current.toGrid(), logEntry: tryLog[tryLog.length - 1], durationMs: advDuration };
            stepRecords.push(rec);
            onStep(rec.board, rec.logEntry, rec.durationMs);
          }
          continue;
        }
        break;
      }
      if (current.isComplete()) return current;
      if (current.hasConflict()) continue;
      const sub = tryGuess(current.snapshot(), depth + 1, tryLog);
      if (sub) return sub;
      tryLog.push({ 步骤: stepIndex++, 方法: '试错回退', 单元格: `${cell.row}${cell.col}`, 宫: cell.box, 候选数变化或填入: `试填 ${num} 分支无解，回退`, 详情: '该候选分支无解，尝试下一候选', 验证结果: '失败', 触发循环: true });
      if (onStep) {
        const rec = { board: current.toGrid(), logEntry: tryLog[tryLog.length - 1], durationMs: 0 };
        stepRecords.push(rec);
        onStep(rec.board, rec.logEntry, rec.durationMs);
      }
    }
    return null;
  }

  logList.push({ 步骤: stepIndex++, 方法: '试错阶段', 单元格: '-', 宫: '-', 候选数变化或填入: '基础推理无法继续，记录棋盘快照，进入试错', 详情: '选择候选数最少的空格，二分试填', 验证结果: '通过', 触发循环: true });
  if (onStep) {
    const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: 0 };
    stepRecords.push(rec);
    onStep(rec.board, rec.logEntry, rec.durationMs);
  }
  const resBoard = tryGuess(board.snapshot(), 0, logList);

  if (resBoard && resBoard.isComplete()) {
    logList.push({ 步骤: stepIndex, 方法: '完成', 单元格: '-', 宫: '-', 详情: '试错后得到完整解', 验证结果: '通过', 触发循环: false });
    if (onStep) {
      const rec = { board: resBoard.toGrid(), logEntry: logList[logList.length - 1], durationMs: 0 };
      stepRecords.push(rec);
      onStep(rec.board, rec.logEntry, rec.durationMs);
    }
    return { solved: true, finalBoard: resBoard.toGrid(), log: logList, steps: stepRecords };
  }
  logList.push({ 步骤: stepIndex, 方法: '无解', 单元格: '-', 宫: '-', 详情: '试错所有分支后仍无解', 验证结果: '失败' });
  if (onStep) {
    const rec = { board: board.toGrid(), logEntry: logList[logList.length - 1], durationMs: 0 };
    stepRecords.push(rec);
    onStep(rec.board, rec.logEntry, rec.durationMs);
  }
  return { solved: false, finalBoard: null, log: logList, steps: stepRecords };
}

// ==================== 测试用例 ====================
// 页面通过 solveFun2() 调用；控制台可直接运行下方测试
const testInputFun2 = [
  0, 2, 0, 0, 0, 0, 8, 6, 0,
  0, 0, 0, 1, 0, 0, 0, 7, 0,
  0, 0, 6, 0, 3, 8, 0, 1, 0,
  0, 0, 0, 0, 6, 0, 3, 2, 4,
  2, 0, 0, 9, 0, 1, 0, 0, 0,
  0, 0, 0, 3, 2, 0, 0, 9, 8,
  3, 7, 0, 5, 0, 0, 9, 4, 0,
  8, 6, 0, 4, 0, 0, 5, 3, 1,
  0, 0, 5, 6, 1, 3, 7, 0, 0
];
