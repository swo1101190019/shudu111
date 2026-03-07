/**
 * 数独解题程序 - 9×9数独完整解决方案
 * 核心特性：基础推理（唯一/排除/多数对）+ 试错回溯（二分法思路）+ 完整解题日志
 */

// ====================== 基础工具函数 ======================
/**
 * 将81位一维数组转换为数独棋盘对象（9×9二维对象数组）
 * @param {number[]} inputArr - 81个数字组成的一维数组（0代表空）
 * @returns {object[][]} 9×9的单元格对象数组
 */
function convertToSudokuBoard(inputArr) {
    if (inputArr.length !== 81) {
        throw new Error("输入数组必须包含81个数字！");
    }

    const board = [];
    const rows = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i']; // 行：a-i
    const cols = [1, 2, 3, 4, 5, 6, 7, 8, 9]; // 列：1-9
    const palaceNames = ['宫一', '宫二', '宫三', '宫四', '宫五', '宫六', '宫七', '宫八', '宫九'];

    for (let rowIdx = 0; rowIdx < 9; rowIdx++) {
        const currentRow = [];
        for (let colIdx = 0; colIdx < 9; colIdx++) {
            // 计算所属宫：3×3划分，行/列各分3组（0-2,3-5,6-8）
            const palaceRowGroup = Math.floor(rowIdx / 3); // 行分组：0/1/2
            const palaceColGroup = Math.floor(colIdx / 3); // 列分组：0/1/2
            const palaceIdx = palaceRowGroup * 3 + palaceColGroup; // 宫索引：0-8

            // 单元格对象：答案（0为空）、行、列、宫、候选数
            const cell = {
                answer: inputArr[rowIdx * 9 + colIdx],
                row: rows[rowIdx],
                col: cols[colIdx],
                palace: palaceNames[palaceIdx],
                candidates: []
            };

            // 初始化候选数：非空单元格候选数为空，空单元格初始为1-9
            if (cell.answer === 0) {
                cell.candidates = [1, 2, 3, 4, 5, 6, 7, 8, 9];
            }
            currentRow.push(cell);
        }
        board.push(currentRow);
    }
    return board;
}

/**
 * 验证数字在指定位置是否合法（同行/同列/同宫无重复）
 * @param {object[][]} board - 数独棋盘
 * @param {string} row - 行（a-i）
 * @param {number} col - 列（1-9）
 * @param {number} num - 待验证数字
 * @returns {boolean} 合法返回true，否则false
 */
function isNumberValid(board, row, col, num) {
    const rowIdx = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].indexOf(row);
    const colIdx = col - 1; // 列1-9转索引0-8

    // 1. 检查同行是否有重复
    for (let c = 0; c < 9; c++) {
        if (board[rowIdx][c].answer === num) return false;
    }

    // 2. 检查同列是否有重复
    for (let r = 0; r < 9; r++) {
        if (board[r][colIdx].answer === num) return false;
    }

    // 3. 检查同宫是否有重复
    const palaceRowGroup = Math.floor(rowIdx / 3) * 3; // 宫起始行索引
    const palaceColGroup = Math.floor(colIdx / 3) * 3; // 宫起始列索引
    for (let r = palaceRowGroup; r < palaceRowGroup + 3; r++) {
        for (let c = palaceColGroup; c < palaceColGroup + 3; c++) {
            if (board[r][c].answer === num) return false;
        }
    }

    return true;
}

/**
 * 更新单元格候选数（移除不合法的候选数）
 * @param {object[][]} board - 数独棋盘
 * @returns {void}
 */
function updateCandidates(board) {
    for (let rowIdx = 0; rowIdx < 9; rowIdx++) {
        for (let colIdx = 0; colIdx < 9; colIdx++) {
            const cell = board[rowIdx][colIdx];
            if (cell.answer !== 0) continue; // 非空单元格无需更新候选数

            // 过滤候选数：仅保留合法的数字
            cell.candidates = cell.candidates.filter(num => 
                isNumberValid(board, cell.row, cell.col, num)
            );

            // 候选数仅1个时，验证并填入
            if (cell.candidates.length === 1) {
                const num = cell.candidates[0];
                if (isNumberValid(board, cell.row, cell.col, num)) {
                    cell.answer = num;
                    cell.candidates = []; // 清空候选数
                   解题日志.push({
                        步骤: 解题日志.length + 1,
                        方法: "唯一候选数",
                        单元格: `${cell.row}${cell.col}(${cell.palace})`,
                        候选数变化: `[${num}] → 清空`,
                        填入数字: num,
                        验证结果: "合法",
                        触发循环: true
                    });
                }
            }
        }
    }
}

// ====================== 核心解题方法 ======================
/**
 * 方法1：唯余法（某单元格只有一个数字可填）
 * @param {object[][]} board - 数独棋盘
 * @returns {boolean} 是否找到可填数字（找到返回true）
 */
function soleCandidateMethod(board) {
    let found = false;
    for (let rowIdx = 0; rowIdx < 9; rowIdx++) {
        for (let colIdx = 0; colIdx < 9; colIdx++) {
            const cell = board[rowIdx][colIdx];
            if (cell.answer !== 0) continue;

            // 唯余法核心：统计该位置可填的数字（排除同行/列/宫已填数字）
            const usedNums = new Set();
            // 收集同行已填数字
            board[rowIdx].forEach(c => c.answer !== 0 && usedNums.add(c.answer));
            // 收集同列已填数字
            for (let r = 0; r < 9; r++) {
                board[r][colIdx].answer !== 0 && usedNums.add(board[r][colIdx].answer);
            }
            // 收集同宫已填数字
            const palaceRowGroup = Math.floor(rowIdx / 3) * 3;
            const palaceColGroup = Math.floor(colIdx / 3) * 3;
            for (let r = palaceRowGroup; r < palaceRowGroup + 3; r++) {
                for (let c = palaceColGroup; c < palaceColGroup + 3; c++) {
                    board[r][c].answer !== 0 && usedNums.add(board[r][c].answer);
                }
            }

            // 可填数字 = 1-9 减去已用数字
            const possibleNums = [1,2,3,4,5,6,7,8,9].filter(n => !usedNums.has(n));
            if (possibleNums.length === 1) {
                const num = possibleNums[0];
                if (isNumberValid(board, cell.row, cell.col, num)) {
                    cell.answer = num;
                    cell.candidates = [];
                    found = true;
                    解题日志.push({
                        步骤: 解题日志.length + 1,
                        方法: "唯余法",
                        单元格: `${cell.row}${cell.col}(${cell.palace})`,
                        候选数变化: `唯余 → [${num}]`,
                        填入数字: num,
                        验证结果: "合法",
                        触发循环: true
                    });
                }
            }
        }
    }
    return found;
}

/**
 * 方法2：唯一候选数法（某数字在某行/列/宫仅一个位置可填）
 * @param {object[][]} board - 数独棋盘
 * @returns {boolean} 是否找到可填数字（找到返回true）
 */
function uniqueCandidateMethod(board) {
    let found = false;
    // 遍历1-9每个数字
    for (let num = 1; num <= 9; num++) {
        // 检查每一行
        for (let rowIdx = 0; rowIdx < 9; rowIdx++) {
            const possibleCells = [];
            // 统计该行中可填该数字的空单元格
            for (let colIdx = 0; colIdx < 9; colIdx++) {
                const cell = board[rowIdx][colIdx];
                if (cell.answer === 0 && isNumberValid(board, cell.row, cell.col, num)) {
                    possibleCells.push(cell);
                }
            }
            // 仅一个位置可填
            if (possibleCells.length === 1) {
                const cell = possibleCells[0];
                cell.answer = num;
                cell.candidates = [];
                found = true;
                解题日志.push({
                    步骤: 解题日志.length + 1,
                    方法: "唯一候选数法（行）",
                    单元格: `${cell.row}${cell.col}(${cell.palace})`,
                    候选数变化: `唯一候选 → [${num}]`,
                    填入数字: num,
                    验证结果: "合法",
                    触发循环: true
                });
            }
        }

        // 检查每一列
        for (let colIdx = 0; colIdx < 9; colIdx++) {
            const possibleCells = [];
            for (let rowIdx = 0; rowIdx < 9; rowIdx++) {
                const cell = board[rowIdx][colIdx];
                if (cell.answer === 0 && isNumberValid(board, cell.row, cell.col, num)) {
                    possibleCells.push(cell);
                }
            }
            if (possibleCells.length === 1) {
                const cell = possibleCells[0];
                cell.answer = num;
                cell.candidates = [];
                found = true;
                解题日志.push({
                    步骤: 解题日志.length + 1,
                    方法: "唯一候选数法（列）",
                    单元格: `${cell.row}${cell.col}(${cell.palace})`,
                    候选数变化: `唯一候选 → [${num}]`,
                    填入数字: num,
                    验证结果: "合法",
                    触发循环: true
                });
            }
        }

        // 检查每个宫
        for (let palaceIdx = 0; palaceIdx < 9; palaceIdx++) {
            const palaceRowGroup = Math.floor(palaceIdx / 3) * 3;
            const palaceColGroup = (palaceIdx % 3) * 3;
            const possibleCells = [];
            for (let r = palaceRowGroup; r < palaceRowGroup + 3; r++) {
                for (let c = palaceColGroup; c < palaceColGroup + 3; c++) {
                    const cell = board[r][c];
                    if (cell.answer === 0 && isNumberValid(board, cell.row, cell.col, num)) {
                        possibleCells.push(cell);
                    }
                }
            }
            if (possibleCells.length === 1) {
                const cell = possibleCells[0];
                cell.answer = num;
                cell.candidates = [];
                found = true;
                解题日志.push({
                    步骤: 解题日志.length + 1,
                    方法: "唯一候选数法（宫）",
                    单元格: `${cell.row}${cell.col}(${cell.palace})`,
                    候选数变化: `唯一候选 → [${num}]`,
                    填入数字: num,
                    验证结果: "合法",
                    触发循环: true
                });
            }
        }
    }
    return found;
}

/**
 * 方法3：宫排除法（排除某宫的某些位置，缩小候选数范围）
 * @param {object[][]} board - 数独棋盘
 * @returns {boolean} 是否找到可填数字（找到返回true）
 */
function palaceEliminationMethod(board) {
    let found = false;
    // 遍历每个宫
    for (let palaceIdx = 0; palaceIdx < 9; palaceIdx++) {
        const palaceRowGroup = Math.floor(palaceIdx / 3) * 3;
        const palaceColGroup = (palaceIdx % 3) * 3;
        // 遍历1-9每个数字
        for (let num = 1; num <= 9; num++) {
            const possibleCells = [];
            // 统计该宫中可填该数字的空单元格
            for (let r = palaceRowGroup; r < palaceRowGroup + 3; r++) {
                for (let c = palaceColGroup; c < palaceColGroup + 3; c++) {
                    const cell = board[r][c];
                    if (cell.answer === 0 && isNumberValid(board, cell.row, cell.col, num)) {
                        possibleCells.push(cell);
                    }
                }
            }
            // 仅一个位置可填（隐性唯一）
            if (possibleCells.length === 1) {
                const cell = possibleCells[0];
                cell.answer = num;
                cell.candidates = [];
                found = true;
                解题日志.push({
                    步骤: 解题日志.length + 1,
                    方法: "宫排除法",
                    单元格: `${cell.row}${cell.col}(${cell.palace})`,
                    候选数变化: `宫排除 → [${num}]`,
                    填入数字: num,
                    验证结果: "合法",
                    触发循环: true
                });
            }
        }
    }
    return found;
}

/**
 * 方法4：隐性唯一法（某数字在某行/列仅一个位置可填，通过排除实现）
 * @param {object[][]} board - 数独棋盘
 * @returns {boolean} 是否找到可填数字（找到返回true）
 */
function hiddenSingleMethod(board) {
    let found = false;
    // 逻辑与唯一候选数法类似，侧重“排除后隐性唯一”
    for (let num = 1; num <= 9; num++) {
        // 检查行
        for (let rowIdx = 0; rowIdx < 9; rowIdx++) {
            let count = 0;
            let targetCell = null;
            for (let colIdx = 0; colIdx < 9; colIdx++) {
                const cell = board[rowIdx][colIdx];
                if (cell.answer === 0 && isNumberValid(board, cell.row, cell.col, num)) {
                    count++;
                    targetCell = cell;
                }
            }
            if (count === 1 && targetCell) {
                targetCell.answer = num;
                targetCell.candidates = [];
                found = true;
                解题日志.push({
                    步骤: 解题日志.length + 1,
                    方法: "隐性唯一法（行）",
                    单元格: `${targetCell.row}${targetCell.col}(${targetCell.palace})`,
                    候选数变化: `隐性唯一 → [${num}]`,
                    填入数字: num,
                    验证结果: "合法",
                    触发循环: true
                });
            }
        }
        // 检查列
        for (let colIdx = 0; colIdx < 9; colIdx++) {
            let count = 0;
            let targetCell = null;
            for (let rowIdx = 0; rowIdx < 9; rowIdx++) {
                const cell = board[rowIdx][colIdx];
                if (cell.answer === 0 && isNumberValid(board, cell.row, cell.col, num)) {
                    count++;
                    targetCell = cell;
                }
            }
            if (count === 1 && targetCell) {
                targetCell.answer = num;
                targetCell.candidates = [];
                found = true;
                解题日志.push({
                    步骤: 解题日志.length + 1,
                    方法: "隐性唯一法（列）",
                    单元格: `${targetCell.row}${targetCell.col}(${targetCell.palace})`,
                    候选数变化: `隐性唯一 → [${num}]`,
                    填入数字: num,
                    验证结果: "合法",
                    触发循环: true
                });
            }
        }
    }
    return found;
}

/**
 * 方法5：多数对法（数对排除，缩小候选数范围）
 * @param {object[][]} board - 数独棋盘
 * @returns {boolean} 是否缩小了候选数范围（找到返回true）
 */
function pairEliminationMethod(board) {
    let found = false;
    // 简化版数对法：同行/列/宫存在两个单元格仅含相同两个候选数，则排除该行/列/宫其他单元格的这两个候选数
    for (let rowIdx = 0; rowIdx < 9; rowIdx++) {
        const rowCells = board[rowIdx];
        // 收集行内空单元格（候选数长度为2）
        const pairCells = rowCells.filter(cell => cell.answer === 0 && cell.candidates.length === 2);
        // 查找数对
        for (let i = 0; i < pairCells.length; i++) {
            for (let j = i + 1; j < pairCells.length; j++) {
                const cellA = pairCells[i];
                const cellB = pairCells[j];
                // 两个单元格候选数完全相同（数对）
                if (JSON.stringify(cellA.candidates) === JSON.stringify(cellB.candidates)) {
                    const pairNums = cellA.candidates;
                    // 排除该行其他单元格的这两个候选数
                    rowCells.forEach(cell => {
                        if (cell !== cellA && cell !== cellB && cell.answer === 0) {
                            const oldCandidates = [...cell.candidates];
                            cell.candidates = cell.candidates.filter(n => !pairNums.includes(n));
                            if (cell.candidates.length !== oldCandidates.length) {
                                found = true;
                                解题日志.push({
                                    步骤: 解题日志.length + 1,
                                    方法: "多数对法（行）",
                                    单元格: `${cell.row}${cell.col}(${cell.palace})`,
                                    候选数变化: `${oldCandidates} → ${cell.candidates}`,
                                    填入数字: null,
                                    验证结果: "数对排除",
                                    触发循环: true
                                });
                                // 排除后候选数仅1个则填入
                                if (cell.candidates.length === 1) {
                                    const num = cell.candidates[0];
                                    if (isNumberValid(board, cell.row, cell.col, num)) {
                                        cell.answer = num;
                                        cell.candidates = [];
                                        解题日志.push({
                                            步骤: 解题日志.length + 1,
                                            方法: "多数对法（自动填入）",
                                            单元格: `${cell.row}${cell.col}(${cell.palace})`,
                                            候选数变化: `[${num}] → 清空`,
                                            填入数字: num,
                                            验证结果: "合法",
                                            触发循环: true
                                        });
                                    }
                                }
                            }
                        }
                    });
                }
            }
        }
    }
    return found;
}

/**
 * 复制数独棋盘（深拷贝，用于快照和回溯）
 * @param {object[][]} board - 原棋盘
 * @returns {object[][]} 新棋盘
 */
function cloneBoard(board) {
    return JSON.parse(JSON.stringify(board));
}

/**
 * 检查数独是否已解完
 * @param {object[][]} board - 数独棋盘
 * @returns {boolean} 解完返回true，否则false
 */
function isSolved(board) {
    for (let row of board) {
        for (let cell of row) {
            if (cell.answer === 0) return false;
        }
    }
    return true;
}

/**
 * 找到候选数最少的空单元格（试错阶段用）
 * @param {object[][]} board - 数独棋盘
 * @returns {object|null} 单元格对象（无空单元格返回null）
 */
function findCellWithMinCandidates(board) {
    let minCell = null;
    let minCount = 10; // 初始值大于最大候选数9
    for (let row of board) {
        for (let cell of row) {
            if (cell.answer === 0 && cell.candidates.length < minCount) {
                minCount = cell.candidates.length;
                minCell = cell;
            }
        }
    }
    return minCell;
}

/**
 * 试错回溯法（二分法思路）
 * @param {object[][]} board - 数独棋盘
 * @returns {object[][]} 解出的棋盘（无解返回null）
 */
function backtrackSolve(board) {
    // 基础推理：先执行一轮完整的基础方法
    let progress = true;
    while (progress) {
        updateCandidates(board);
        const step1 = soleCandidateMethod(board);
        const step2 = uniqueCandidateMethod(board);
        const step3 = palaceEliminationMethod(board);
        const step4 = hiddenSingleMethod(board);
        const step5 = pairEliminationMethod(board);
        progress = step1 || step2 || step3 || step4 || step5;
    }

    // 检查是否已解完
    if (isSolved(board)) return board;

    // 找到候选数最少的空单元格
    const targetCell = findCellWithMinCandidates(board);
    if (!targetCell) return null; // 无解

    // 二分法思路试错：遍历候选数，递归验证
    const { row, col, candidates } = targetCell;
    const rowIdx = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'].indexOf(row);
    const colIdx = col - 1;

    解题日志.push({
        步骤: 解题日志.length + 1,
        方法: "试错阶段（二分法）",
        单元格: `${row}${col}(${targetCell.palace})`,
        候选数变化: `候选数：${candidates.join(',')} → 开始试错`,
        填入数字: null,
        验证结果: "触发试错",
        触发循环: false
    });

    for (let num of candidates) {
        if (isNumberValid(board, row, col, num)) {
            // 复制棋盘快照，试填数字
            const newBoard = cloneBoard(board);
            newBoard[rowIdx][colIdx].answer = num;
            newBoard[rowIdx][colIdx].candidates = [];

            解题日志.push({
                步骤: 解题日志.length + 1,
                方法: "试错阶段（试填）",
                单元格: `${row}${col}(${targetCell.palace})`,
                候选数变化: `试填 ${num}`,
                填入数字: num,
                验证结果: "暂合法",
                触发循环: false
            });

            // 递归解题
            const result = backtrackSolve(newBoard);
            if (result) return result;

            // 试填失败，回退
            解题日志.push({
                步骤: 解题日志.length + 1,
                方法: "试错阶段（回退）",
                单元格: `${row}${col}(${targetCell.palace})`,
                候选数变化: `试填 ${num} 失败，回退`,
                填入数字: null,
                验证结果: "矛盾",
                触发循环: false
            });
        }
    }

    return null; // 所有候选数都试错失败，无解
}

/**
 * 数独解题主函数
 * @param {number[]} inputArr - 81位输入数组
 * @returns {object} 解题结果（棋盘+日志）
 */
function solveSudoku(inputArr) {
    // 初始化解题日志
    解题日志 = [];
    // 转换为棋盘对象
    let board = convertToSudokuBoard(inputArr);
    解题日志.push({
        步骤: 0,
        方法: "初始化",
        单元格: "全部",
        候选数变化: "输入数组转换为9×9棋盘，初始化候选数",
        填入数字: null,
        验证结果: "完成",
        触发循环: false
    });

    // 执行解题（基础推理+试错回溯）
    const solvedBoard = backtrackSolve(board);

    // 格式化结果
    const result = {
        solved: !!solvedBoard,
        finalBoard: solvedBoard ? solvedBoard.map(row => row.map(cell => cell.answer)) : null,
        log: 解题日志
    };

    return result;
}




// // 执行解题
// const solution = solveSudoku(testInput);

// // 输出结果
// console.log("===== 数独解题结果 =====");
// if (solution.solved) {
//     console.log("最终数独答案（9×9）：");
//     solution.finalBoard.forEach((row, idx) => {
//         console.log(`行${['a','b','c','d','e','f','g','h','i'][idx]}: ${row.join(' ')}`);
//     });
// } else {
//     console.log("该数独无解！");
// }

// console.log("\n===== 解题思路日志 =====");
// solution.log.forEach(log => {
//     console.log(`步骤${log.步骤} | 方法：${log.方法} | 单元格：${log.单元格} | 填入：${log.填入数字 || '-'} | 验证：${log.验证结果}`);
//     if (log.候选数变化) console.log(`      候选数变化：${log.候选数变化}`);
//     console.log("------------------------");
// });