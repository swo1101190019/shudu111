# shudu.js 数独解题程序解读

> 玩微信小游戏里的数独游戏卡关了，我就上网查查看有没有啥数独解题的程序，网上的数独解题程序都不太符合我要求，因为他们的解题思路和所用方法和人工实际使用的差的远，唰的一下答案就出来了，玩游戏可以有轮椅，但是不能全自动吧，我还是需要过程和思路所用方法的，就自己写了这个js。


`shudu.js` 是一个完整的 **9×9 数独解题程序**，采用面向对象与 ES6 语法，支持 81 位输入、多种解题技巧（含基础与进阶）、基础推理与进阶推理循环、试错回溯以及解题日志与步骤可视化。

---

## 主入口与使用

### 主入口方法

```javascript
solveSudokuFun2(flat81, options)
```

| 变量/参数 | 类型 | 说明 |
|-----------|------|------|
| **flat81** | `number[]` 或 `string` | 81 个数字（0 表示空格）。数组长度为 81，或字符串中提取 81 位数字。 |
| **options** | `object` 可选 | `{ onStep?: (boardGrid, logEntry, durationMs) => void }`。传入 `onStep` 时，每步执行后会回调，用于收集步骤做可视化。 |

### 返回值

| 属性 | 类型 | 说明 |
|------|------|------|
| **solved** | `boolean` | 是否得到完整解。 |
| **finalBoard** | `number[][]` 或 `null` | 解出的 9×9 二维数组；无解时为 `null`。 |
| **log** | `object[]` | 解题日志数组，每项含步骤、方法、单元格、宫、候选变化、验证结果等。 |
| **steps** | `object[]` | 仅当传入 `onStep` 时存在。每项为 `{ board, logEntry, durationMs }`，用于按步播放。 |

### 使用说明

- **仅求解**：`const res = solveSudokuFun2([0,2,0,...]);` 传入 81 个数字数组（或 81 位数字字符串），用 `res.solved`、`res.finalBoard`、`res.log` 即可。
- **带步骤可视化**：传入 `options.onStep`，在回调里把 `boardGrid`、`logEntry`、`durationMs` 存入数组，解题结束后按步渲染棋盘并显示日志与耗时。

### HTML 极简可视化示例

以下为在浏览器中引入 `shudu.js`、输入 81 位数字、点击按钮后显示解与日志的极简示例（将 `shudu.js` 放在同目录）：

```html
<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <title>数独 shudu 极简示例</title>
  <style>
    table { border-collapse: collapse; }
    td { border: 1px solid #333; width: 28px; height: 28px; text-align: center; font-family: monospace; }
    td:nth-child(3n) { border-right-width: 2px; }
    tr:nth-child(3n) td { border-bottom-width: 2px; }
    #log { max-height: 200px; overflow: auto; font-size: 12px; white-space: pre-wrap; }
  </style>
</head>
<body>
  <textarea id="input" rows="10" cols="12" placeholder="81 个数字，0 为空">020000860000100070006038010000060324200901000000320098370500940860400531005613700</textarea>
  <button id="btn">解题</button>
  <table id="grid"></table>
  <pre id="log"></pre>

  <script src="shudu.js"></script>
  <script>
    (function () {
      var gridEl = document.getElementById('grid');
      var logEl = document.getElementById('log');
      var inputEl = document.getElementById('input');

      function renderBoard(board) {
        if (!board) return;
        var html = '';
        for (var r = 0; r < 9; r++) {
          html += '<tr>';
          for (var c = 0; c < 9; c++) {
            html += '<td>' + (board[r][c] || '') + '</td>';
          }
          html += '</tr>';
        }
        gridEl.innerHTML = html;
      }

      document.getElementById('btn').onclick = function () {
        var raw = inputEl.value.replace(/[^0-9]/g, '');
        if (raw.length !== 81) {
          logEl.textContent = '需要 81 个数字，当前 ' + raw.length + ' 个';
          return;
        }
        var flat81 = raw.split('').map(Number);
        var solution = solveSudokuFun2(flat81);
        if (solution.solved && solution.finalBoard) {
          renderBoard(solution.finalBoard);
          logEl.textContent = '解出。共 ' + (solution.log && solution.log.length) + ' 条日志。\n\n' +
            (solution.log || []).map(function (e) {
              return '步骤' + e.步骤 + ' ' + (e.方法 || '') + ' ' + (e.单元格 || '') + ' ' + (e.详情 || '');
            }).join('\n');
        } else {
          renderBoard(null);
          logEl.textContent = '无解或输入错误。\n' + (solution.log || []).map(function (e) { return e.详情 || ''; }).join('\n');
        }
      };
    })();
  </script>
</body>
</html>
```

将上述 HTML 保存为 `demo.html`，与 `shudu.js` 放在同一目录，用浏览器打开后输入 81 个数字（或使用默认示例），点击「解题」即可在表格中看到 9×9 解，在下方看到解题日志。

---

## 一、程序概览

| 项目 | 说明 |
|------|------|
| 输入 | 81 个数字的一维数组或 81 位数字字符串（`0` 表示空格） |
| 内部表示 | 9×9 二维棋盘，每格为带「行/列/宫/候选数」的单元格对象 |
| 输出 | 是否可解、最终 9×9 答案、解题日志、以及可选的每步棋盘与耗时（用于可视化） |

---

## 二、数据结构与约定

### 2.1 常量

- **`ROW_LETTERS`**：`'abcdefghi'`，行用字母 a～i 表示，对应数组行索引 0～8。
- **`BOX_NAMES`**：`['宫一', …, '宫九']`，九个 3×3 宫从左到右、从上到下依次编号。
- **`DIGITS`**：`[1, 2, …, 9]`，数独中出现的数字集合。

### 2.2 宫的划分

- **宫索引**：`getBoxIndex(rowIndex, colIndex)` = `floor(row/3)*3 + floor(col/3)`，取值 0～8。
- **宫名称**：`getBoxName(rowIndex, colIndex)` 返回「宫一」～「宫九」。
- 对应关系示例：第 a～c 行、第 1～3 列为宫一，第 4～6 列为宫二，第 7～9 列为宫三；d～f 行为宫四/五/六；g～i 行为宫七/八/九。

### 2.3 单元格类 `Cell`

每个格子是一个对象，包含：

| 属性 | 含义 |
|------|------|
| `answer` | 当前填写的数字，0 表示未填 |
| `row` | 行标签，字母 `'a'`～`'i'` |
| `col` | 列标签，数字 1～9 |
| `box` | 所属宫名称，「宫一」～「宫九」 |
| `candidates` | 候选数列表（1～9 的子集），已填格为空数组 |

内部还保存 `_ri`、`_ci`（行/列索引）便于遍历。提供 `isFilled`、`clone()` 用于判断是否已填和试错时的深拷贝。

### 2.4 棋盘类 `SudokuBoard`

- **构造**：`new SudokuBoard(flat81)` 将 81 一维数组转为 9×9 的 `Cell` 二维数组，并调用 `updateAllCandidates()` 初始化候选数。
- **主要方法**：
  - `getBoxCells(boxIndex)`：返回某一宫内的所有格子。
  - `updateAllCandidates()`：根据当前已填数字，重算所有空格的候选数。
  - `snapshot()`：复制当前棋盘（含候选数），用于试错回退。
  - `toGrid()` / `toFlat81()`：导出为 9×9 或 81 一维数字数组。
  - `isComplete()` / `hasConflict()`：是否已填满、是否存在「无候选且未填」的矛盾格。

---

## 三、工具函数（独立封装）

### 3.1 验证数字位置 `validatePosition(board, rowLabel, colLabel, num)`

- **作用**：判断在指定「行 + 列」填入 `num` 是否合法（同行、同列、同宫无重复）。
- **参数**：`rowLabel` 为 `'a'`～`'i'`，`colLabel` 为 1～9，`num` 为 1～9。
- **返回**：`true` 表示可填，`false` 表示冲突。

### 3.2 按宫已填数排序 `sortBoxesByFilledCount(board)`

- **作用**：返回宫索引数组 `[0..8]`，按该宫内**已填数字个数从多到少**排序。
- **用途**：宫排除时优先处理「已确定答案更多」的宫，提高排除效率。

---

## 四、解题技巧（独立函数）

程序将解题技巧分为**基础技巧**与**进阶技巧**，分别封装为函数；基础技巧返回 `{ applied, conflict? }`，进阶技巧返回 `{ applied }`。

### 4.1 基础技巧（五类）

#### 4.1.1 唯一候选 `applyUniqueCandidate(board, logStep)`

- **含义**：若某格候选数只剩 1 个，则验证后直接填入该数。
- **流程**：遍历所有空格，找到 `candidates.length === 1` 的格，调用 `validatePosition`，通过则写入 `answer` 并清空候选，再 `updateAllCandidates()`，并可选记录日志。

#### 4.1.2 唯余 `applyWeiyu(board, logStep)`

- **含义**：在**行 / 列 / 宫**中，若某个数字 1～9 只能出现在**一个**空格的候选里，则在该格填入该数。
- **实现**：对每一行、每一列、每一个宫，对每个数字检查「含该候选的空格数量」；若为 1，则在该格填数并更新候选与日志。

#### 4.1.3 宫排除 `applyBoxElimination(board, logStep)`

- **含义**：在某宫内，若某数字只可能出现在**同一行**或**同一列**，则从该行/该列**在其他宫**的格子中排除该候选（区块/线排除）。
- **实现**：按 `sortBoxesByFilledCount` 顺序遍历宫；对宫中每个数字，若含该候选的格都在同一行（或同一列），则在该行（或该列）属于其他宫的格中删除该候选；若有删除则记录日志并返回 `applied: true`。

#### 4.1.4 隐性唯一 `applyHiddenSingle(board, logStep)`

- **含义**：与唯余类似，在行/列/宫中，某数字只在一个空位出现则填入。程序中与唯余逻辑一致，单独命名以对应需求中的「隐性唯一」。

#### 4.1.5 多数对（裸对）`applyNakedPair(board, logStep)`

- **含义**：若同一行/列/宫中有**两格**候选数**完全相同**且**只有 2 个**数字，则这两格必填这两个数之一，可从该行/列/宫**其余格**的候选里删掉这两个数。
- **实现**：在每行、每列、每宫中寻找「候选数为 2 个且完全相同的」格子对，找到则在同单元其他格中移除这两个数字，并记录日志。

### 4.2 进阶技巧（六类）

#### 4.2.1 裸三元组 `applyNakedTriple(board, logStep)`

- **含义**：同一行/列/宫中，**三格**的候选数**并集**恰好为 **3 个**数字时，从该单元**其余格**的候选中排除这 3 个数。
- **实现**：在每行、每列、每宫中枚举三格，求候选并集，若大小为 3 则在同单元其他格中删除这 3 个候选。

#### 4.2.2 裸四元组 `applyNakedQuad(board, logStep)`

- **含义**：同上，**四格**的候选并集恰好 **4 个**数字，从该单元其余格排除这 4 个数。

#### 4.2.3 隐性数对 `applyHiddenPair(board, logStep)`

- **含义**：同一单元内，某**两个数字**都**只出现在相同的两格**，则这两格只保留这两个候选。
- **实现**：对每行/列/宫枚举两个数字，若它们出现的格子集合相同且大小为 2，则将这两格的候选限制为该两数。

#### 4.2.4 隐性三元组 `applyHiddenTriple(board, logStep)`

- **含义**：同一单元内，某**三个数字**只出现在**相同的三格**，则这三格只保留这三个候选。

#### 4.2.5 X-Wing `applyXWing(board, logStep)`

- **含义**：某数字在**两行**中只出现在**相同两列**（或两列中只出现在相同两行），则从该两列（或两行）的**其余格**排除该数字。
- **实现**：按行或按列收集该数字的候选分布，找到「两行仅占两列」或「两列仅占两行」的模式后，在对应列/行的其他格中删除该候选。

#### 4.2.6 Swordfish `applySwordfish(board, logStep)`

- **含义**：某数字在**三行**中只出现在**同一组三列**（或三列中只出现在同一组三行），则从该三列（或三行）的其余格排除该数字。X-Wing 在三行/三列上的推广。
- **实现**：枚举三行（或三列），检查该数字的候选是否只分布在这三行对应的同一组三列上，满足则从该三列其他行（或三行其他列）删除该候选。

---

## 五、基础推理与进阶推理

### 5.1 基础推理一轮 `runBasicStep(board, stepIndex, logList)`

- **顺序**：严格按「**唯一候选 → 唯余 → 宫排除 → 隐性唯一 → 多数对**」依次尝试。
- **返回值**：
  - `{ done: true }`：本步成功应用了某一技巧，填数或删候选；
  - `{ conflict: true }`：发现矛盾（如验证不通过或无解状态）；
  - `{ done: false, conflict: false }`：五种技巧都无法再应用，本轮结束。
- **日志**：通过内部 `logStep` 将步骤号、方法名、单元格、宫、候选变化、验证结果等写入 `logList`。

### 5.2 进阶推理一轮 `runAdvancedStep(board, stepIndex, logList)`

- **顺序**：按「**裸三元组 → 裸四元组 → 隐性数对 → 隐性三元组 → X-Wing → Swordfish**」依次尝试。
- **返回值**：`{ done: true }` 表示本步应用了某一进阶技巧；`{ done: false }` 表示六种进阶技巧均未应用。进阶技巧只做候选删除，不填数，故不产生矛盾返回值。
- **日志**：通过 `logStep` 写入步骤号、方法名、单元格/行列描述、候选变化等，并标记「触发循环」。

---

## 六、解题主流程 `solveSudokuFun2(flat81, options)`

### 6.1 输入与预处理

- **`flat81`**：可为长度 81 的数字数组，或 81 位数字字符串（非数字字符会被去掉）。
- **`normalizeInput`**：统一为 81 个数字的数组；非法输入时写一条错误日志并返回 `solved: false`。

### 6.2 基础推理循环

1. 用 81 个数构建 `SudokuBoard`，写「初始化」日志。
2. **循环**：反复调用 `runBasicStep`：
   - 若返回 `conflict`：写「矛盾」日志，返回无解。
   - 若返回 `done`：本步有进展，**立即从头再跑一轮**（从唯一候选开始），直到某次返回「未应用且无矛盾」才退出循环。
3. 若此时 `board.isComplete()`，写「完成」日志，返回有解及最终棋盘。

### 6.3 进阶推理与基础推理交替循环

当基础推理无法继续且未填满时，进入**进阶推理与基础推理的交替**：

1. **进阶推理循环**：反复调用 `runAdvancedStep`，直到返回 `done: false`。若有步骤则记录日志与 `onStep`。
2. 若已填满则写「完成」并返回。
3. **若本轮有过进阶进展**：再跑一轮**基础推理**（可能因候选减少出现新的唯一候选等）；若基础有进展则继续，否则回到步骤 1 再跑进阶。如此交替，直到**某一轮进阶没有任何进展**时退出。
4. 若在交替过程中填满或发现矛盾，则相应返回解或无解。

### 6.4 试错阶段（回溯）

当基础与进阶推理都无法继续且未填满时：

1. **记录快照**：`board.snapshot()` 保存当前棋盘与候选数。
2. **选格**：`pickCellWithFewestCandidates(board)` 选**候选数最少**的一格（若多个则任选其一）。
3. **试填**：对该格候选数依次尝试（二分试填思路）：
   - 在快照上试填一个候选 `num`，更新候选；
   - 写「试错」日志；
   - 对当前盘面先跑**基础推理循环**，再跑**进阶推理循环**；
   - 若出现矛盾：写「试错回退」日志，放弃该候选，试下一个；
   - 若仍未填满且无矛盾：对当前盘面递归调用试错；
   - 若递归无解：写「试错回退」日志，试下一个候选。
4. 若所有候选都试完仍无解，则回溯到上一级或最终判定无解。

### 6.5 返回值

- `solved`：是否得到完整解。
- `finalBoard`：解出的 9×9 数字二维数组（无解时为 `null`）。
- `log`：解题日志数组，每项包含步骤号、方法、单元格、宫、候选变化、验证结果、是否触发循环等。
- `steps`（仅在传入 `onStep` 时填充）：每步的 `{ board, logEntry, durationMs }`，供页面做「逐步播放」和显示每步实际耗时。

### 6.6 可选回调 `options.onStep`

- **签名**：`onStep(boardGrid, logEntry, durationMs)`。
- **调用时机**：每次产生一条解题日志并更新棋盘后（初始化、每次基础/进阶推理步、试错/回退、完成/矛盾等）。
- **用途**：页面可在此收集「每步棋盘 + 日志 + 该步计算耗时」，实现步骤可视化和「每步间隔 1000ms、显示实际用时」的演示。

---

## 七、试错辅助 `pickCellWithFewestCandidates(board)`

- **作用**：在未填格中选出**候选数个数最少**的一格（及行列索引）。
- **用途**：试错时优先在「可能性最少」的格上分支，减少无效尝试。

---

## 八、测试与使用

### 8.1 测试用例

文件末尾定义了 `testInputFun2`：一个 81 个数字的数组（0 表示空），可在控制台或页面中作为输入验证程序。

### 8.2 在页面中的使用

- 在 `index.html` 中通过「shudu 解题」按钮调用 `solveFun2()`。
- `solveFun2()` 从粘贴区读取 81 位数字，调用 `solveSudokuFun2(flat81, { onStep: ... })` 收集每步数据，再按步播放：每步更新棋盘、显示该步日志与**该步骤实际所用时间**，步骤之间停顿 1000 毫秒。

### 8.3 仅逻辑调用（无 UI）

```javascript
const solution = solveSudokuFun2([0,2,0,...]);  // 81 个数字
if (solution.solved) {
  console.log(solution.finalBoard);  // 9×9 答案
}
console.log(solution.log);  // 完整解题日志
```

---

## 九、程序结构小结

```
shudu.js
├── 常量与宫索引/宫名
├── Cell 类（答案、行、列、宫、候选数）
├── SudokuBoard 类（构建、候选更新、快照、导出、完成/矛盾判断）
├── validatePosition、sortBoxesByFilledCount
├── 基础技巧：唯一候选、唯余、宫排除、隐性唯一、多数对
├── 进阶技巧：裸三元组、裸四元组、隐性数对、隐性三元组、X-Wing、Swordfish
├── runBasicStep（基础推理一轮）
├── runAdvancedStep（进阶推理一轮）
├── pickCellWithFewestCandidates
├── solveSudokuFun2（主入口：基础推理 → 进阶与基础交替 → 试错 + 日志与 onStep）
└── testInputFun2（测试用 81 数组）
```

整体上，程序先用**基础技巧**推进，再用**进阶技巧**与基础交替直到双方都无进展，仍未解时在候选最少的格上试填并递归试错；试错分支内也会先基础再进阶。每步均可记录棋盘与耗时，便于理解与可视化。
