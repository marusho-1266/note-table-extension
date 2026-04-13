// ===== 状態 =====
let cols = 3;
let rows = 3;
let tableData = [];
let currentTheme = 'light';

// ===== テーマ定義 =====
const THEMES = {
  light: {
    bg: '#ffffff',
    headerBg: '#f0faf5',
    headerText: '#1a6b4a',
    headerBorder: '#34c48a',
    cellBg: '#ffffff',
    cellAltBg: '#f8fffe',
    cellText: '#1a1a2e',
    border: '#d0e8dc',
    font: 'bold 14px "Noto Sans JP", "Hiragino Sans", sans-serif',
    bodyFont: '14px "Noto Sans JP", "Hiragino Sans", sans-serif',
  },
  dark: {
    bg: '#0f0f11',
    headerBg: '#1a2e24',
    headerText: '#41d9a0',
    headerBorder: '#41d9a0',
    cellBg: '#1a1a1f',
    cellAltBg: '#16161a',
    cellText: '#e8e8f0',
    border: '#2e2e38',
    font: 'bold 14px "Noto Sans JP", "Hiragino Sans", sans-serif',
    bodyFont: '14px "Noto Sans JP", "Hiragino Sans", sans-serif',
  },
  green: {
    bg: '#f0faf5',
    headerBg: '#1a6b4a',
    headerText: '#ffffff',
    headerBorder: '#0f4a31',
    cellBg: '#ffffff',
    cellAltBg: '#e8f8f0',
    cellText: '#1a2e24',
    border: '#a8ddc0',
    font: 'bold 14px "Noto Sans JP", "Hiragino Sans", sans-serif',
    bodyFont: '14px "Noto Sans JP", "Hiragino Sans", sans-serif',
  },
  blue: {
    bg: '#f0f6ff',
    headerBg: '#1a3a6b',
    headerText: '#ffffff',
    headerBorder: '#0f2448',
    cellBg: '#ffffff',
    cellAltBg: '#e8f0ff',
    cellText: '#1a2040',
    border: '#a8c0e8',
    font: 'bold 14px "Noto Sans JP", "Hiragino Sans", sans-serif',
    bodyFont: '14px "Noto Sans JP", "Hiragino Sans", sans-serif',
  },
};

// ===== テーブル初期化 =====
function initTable() {
  tableData = [];
  for (let r = 0; r < rows; r++) {
    tableData.push(Array(cols).fill(''));
  }
  renderTable();
}

function renderTable() {
  const grid = document.getElementById('table-grid');
  grid.innerHTML = '';
  tableData.forEach((row, ri) => {
    const tr = document.createElement('tr');
    row.forEach((cell, ci) => {
      const td = document.createElement('td');
      const input = document.createElement('textarea');
      input.value = cell;
      input.placeholder = ri === 0 ? `ヘッダー${ci + 1}` : 'セル';
      input.rows = 1;
      input.addEventListener('input', (e) => {
        tableData[ri][ci] = e.target.value;
        drawPreview();
      });
      td.appendChild(input);
      tr.appendChild(td);
    });
    grid.appendChild(tr);
  });
  drawPreview();
}

// ===== Canvas描画 =====
function drawPreview() {
  const canvas = document.getElementById('preview-canvas');
  const ctx = canvas.getContext('2d');
  const theme = THEMES[currentTheme];

  const PAD = 20;               // 外側余白
  const BASE_CELL_H = 38;       // セルの最小高さ
  const MIN_COL_W = 80;         // 最小列幅
  const LINE_H = 18;            // 1行あたりの描画高さ
  const CELL_PAD_Y = 8;         // セル内の縦余白

  const getPlaceholder = (ri, ci) => (ri === 0 ? `ヘッダー${ci + 1}` : 'セル');
  const getLines = (text) => String(text ?? '').split(/\r?\n/);

  // 列幅を計算（テキスト幅に基づく）
  ctx.font = theme.font;
  const colWidths = Array(cols).fill(MIN_COL_W);
  const rowHeights = Array(rows).fill(BASE_CELL_H);
  tableData.forEach((row, ri) => {
    let maxLineCount = 1;
    row.forEach((cell, ci) => {
      ctx.font = ri === 0 ? theme.font : theme.bodyFont;
      const textForWidth = cell || getPlaceholder(ri, ci);
      const lines = getLines(textForWidth);
      const maxLineW = lines.reduce((max, line) => Math.max(max, ctx.measureText(line).width), 0);
      const w = maxLineW + 32;
      colWidths[ci] = Math.max(colWidths[ci], w);
      maxLineCount = Math.max(maxLineCount, lines.length);
    });
    rowHeights[ri] = Math.max(BASE_CELL_H, maxLineCount * LINE_H + CELL_PAD_Y * 2);
  });

  const totalW = colWidths.reduce((a, b) => a + b, 0) + PAD * 2;
  const totalH = rowHeights.reduce((a, b) => a + b, 0) + PAD * 2;

  // HiDPI対応
  const dpr = window.devicePixelRatio || 1;
  canvas.width = totalW * dpr;
  canvas.height = totalH * dpr;
  canvas.style.width = totalW + 'px';
  canvas.style.height = totalH + 'px';
  ctx.scale(dpr, dpr);

  // 背景
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, totalW, totalH);

  // 角丸クリップ
  roundRect(ctx, PAD, PAD, totalW - PAD * 2, totalH - PAD * 2, 8);
  ctx.clip();

  // セル描画
  let y = PAD;
  tableData.forEach((row, ri) => {
    const rowH = rowHeights[ri];
    let x = PAD;
    row.forEach((cell, ci) => {
      const w = colWidths[ci];
      const isHeader = ri === 0;
      const isAlt = !isHeader && ri % 2 === 0;

      // セル背景
      ctx.fillStyle = isHeader ? theme.headerBg : (isAlt ? theme.cellAltBg : theme.cellBg);
      ctx.fillRect(x, y, w, rowH);

      // ヘッダー下ボーダー
      if (isHeader) {
        ctx.fillStyle = theme.headerBorder;
        ctx.fillRect(x, y + rowH - 2, w, 2);
      }

      // テキスト
      ctx.font = isHeader ? theme.font : theme.bodyFont;
      ctx.fillStyle = isHeader ? theme.headerText : theme.cellText;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';

      const lines = getLines(cell || '');
      const textBlockH = lines.length * LINE_H;
      const startY = y + Math.max((rowH - textBlockH) / 2, CELL_PAD_Y);
      lines.forEach((line, lineIdx) => {
        ctx.fillText(line, x + w / 2, startY + lineIdx * LINE_H, w - 16);
      });

      x += w;
    });
    y += rowH;
  });

  // グリッド線
  ctx.strokeStyle = theme.border;
  ctx.lineWidth = 1;

  // 横線
  let lineY = PAD;
  for (let r = 0; r <= rowHeights.length; r++) {
    ctx.beginPath();
    ctx.moveTo(PAD, lineY);
    ctx.lineTo(totalW - PAD, lineY);
    ctx.stroke();
    if (r < rowHeights.length) {
      lineY += rowHeights[r];
    }
  }

  // 縦線
  let lineX = PAD;
  for (let c = 0; c <= cols; c++) {
    ctx.beginPath();
    ctx.moveTo(lineX, PAD);
    ctx.lineTo(lineX, totalH - PAD);
    ctx.stroke();
    lineX += (c < cols ? colWidths[c] : 0);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}

// ===== クリップボードにコピー =====
async function copyImageToClipboard() {
  const canvas = document.getElementById('preview-canvas');
  try {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    await navigator.clipboard.write([
      new ClipboardItem({ 'image/png': blob })
    ]);
    showStatus('✓ 画像をクリップボードにコピーしました！noteで Ctrl+V して貼り付けてください', false);
  } catch (e) {
    // フォールバック: dataURL をダウンロード
    const link = document.createElement('a');
    link.download = 'note-table.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    showStatus('✓ 画像をダウンロードしました。noteにドラッグ&ドロップしてください', false);
  }
}

function showStatus(msg, isError) {
  const el = document.getElementById('status');
  el.textContent = msg;
  el.className = isError ? 'error' : '';
  setTimeout(() => { el.textContent = ''; el.className = ''; }, 4000);
}

// ===== Markdown 表の取り込み（docs/変更概要_Markdown表貼り付け.md） =====
const MAX_COLS = 7;

function splitRowToCells(line) {
  const parts = line.split('|').map((c) => c.trim());
  if (parts.length && parts[0] === '') parts.shift();
  if (parts.length && parts[parts.length - 1] === '') parts.pop();
  return parts;
}

function isSeparatorRow(line) {
  const core = splitRowToCells(line);
  if (core.length < 2) return false;
  return core.every((c) => /^[\s:\-]*$/.test(c));
}

function normalizeCellContent(s) {
  let t = String(s ?? '');
  t = t.replace(/`([^`]*)`/g, '$1');
  t = t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
  t = t.replace(/\*\*/g, '');
  return t;
}

function extractFirstTableBlock(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (t !== '' && line.includes('|')) break;
    i++;
  }
  if (i >= lines.length) return null;
  const block = [];
  while (i < lines.length) {
    const line = lines[i];
    const t = line.trim();
    if (t === '') break;
    if (!line.includes('|')) break;
    block.push(line);
    i++;
  }
  return block.length ? block : null;
}

function parseMarkdownTable(text) {
  const block = extractFirstTableBlock(text);
  if (!block) {
    return { ok: false, error: '表ブロックが見つかりません。先頭に | を含む行が必要です。' };
  }
  const dataLines = block.filter((line) => !isSeparatorRow(line));
  if (dataLines.length === 0) {
    return { ok: false, error: '有効な表行がありません。' };
  }
  const cellRows = dataLines.map(splitRowToCells);
  const maxColsRaw = cellRows.reduce((m, row) => Math.max(m, row.length), 0);
  if (maxColsRaw < 1) {
    return { ok: false, error: '列が解釈できませんでした。' };
  }
  if (dataLines.length < 2) {
    return { ok: false, error: '本文行が1行以上必要です（ヘッダーだけでは取り込めません）。' };
  }
  const truncated = maxColsRaw > MAX_COLS;
  const colCount = Math.min(maxColsRaw, MAX_COLS);
  const grid = cellRows.map((cells) => {
    const padded = [...cells];
    while (padded.length < maxColsRaw) padded.push('');
    const sliced = padded.slice(0, colCount);
    return sliced.map(normalizeCellContent);
  });
  return {
    ok: true,
    colCount,
    rowCount: grid.length,
    grid,
    truncated,
  };
}

function applyMarkdownImport() {
  const ta = document.getElementById('markdown-paste');
  const parsed = parseMarkdownTable(ta.value);
  if (!parsed.ok) {
    showStatus(parsed.error, true);
    return;
  }
  cols = parsed.colCount;
  rows = parsed.rowCount;
  tableData = parsed.grid.map((r) => [...r]);
  document.getElementById('col-count').textContent = String(cols);
  renderTable();
  let msg = '✓ Markdown 表を取り込みました';
  if (parsed.truncated) {
    msg += '（列を7列に切り詰めました）';
  }
  showStatus(msg, false);
}

// ===== イベントリスナー =====
document.getElementById('col-minus').addEventListener('click', () => {
  if (cols <= 1) return;
  cols--;
  document.getElementById('col-count').textContent = cols;
  tableData = tableData.map(row => row.slice(0, cols));
  renderTable();
});

document.getElementById('col-plus').addEventListener('click', () => {
  if (cols >= 7) return;
  cols++;
  document.getElementById('col-count').textContent = cols;
  tableData = tableData.map(row => [...row, '']);
  renderTable();
});

document.getElementById('add-row').addEventListener('click', () => {
  tableData.push(Array(cols).fill(''));
  rows++;
  renderTable();
});

document.getElementById('del-row').addEventListener('click', () => {
  if (rows <= 2) return;
  tableData.pop();
  rows--;
  renderTable();
});

document.getElementById('theme-select').addEventListener('change', (e) => {
  currentTheme = e.target.value;
  drawPreview();
});

document.getElementById('btn-copy-image').addEventListener('click', copyImageToClipboard);
document.getElementById('btn-import-md').addEventListener('click', applyMarkdownImport);

// 初期化
initTable();
