// ===== 状態 =====
let cols = 3;
let rows = 3;
let tableData = [];
let currentTheme = 'light';

/** @type {{ kind:'row'|'col', index: number } | null} HTML5 dragover では getData 不可なため dragstart で保持 */
let activeDnd = null;

// ===== テーマ定義 =====
const FF_SANS = '"Noto Sans JP", "Hiragino Sans", sans-serif';
const FF_MONO =
  '"ui-monospace", "Segoe UI Mono", "Noto Sans Mono", "Courier New", monospace';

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
    font: `bold 14px ${FF_SANS}`,
    bodyFont: `14px ${FF_SANS}`,
    linkAccentHeader: '#0d5fad',
    linkAccentCell: '#0d5fad',
    codeBgHeader: 'rgba(0,0,0,0.08)',
    codeBgCell: 'rgba(0,0,0,0.07)',
    codeTextHeader: '#1a4040',
    codeTextCell: '#1e2e2e',
    strikeColorHeader: '#5a7068',
    strikeColorCell: '#6a7280',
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
    font: `bold 14px ${FF_SANS}`,
    bodyFont: `14px ${FF_SANS}`,
    linkAccentHeader: '#6ec8ff',
    linkAccentCell: '#82bfff',
    codeBgHeader: 'rgba(255,255,255,0.10)',
    codeBgCell: 'rgba(255,255,255,0.09)',
    codeTextHeader: '#e6fff6',
    codeTextCell: '#eaf0fa',
    strikeColorHeader: '#9aab9e',
    strikeColorCell: '#a8b4c8',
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
    font: `bold 14px ${FF_SANS}`,
    bodyFont: `14px ${FF_SANS}`,
    linkAccentHeader: '#bde8ff',
    linkAccentCell: '#0d5fad',
    codeBgHeader: 'rgba(255,255,255,0.20)',
    codeBgCell: 'rgba(0,0,0,0.06)',
    codeTextHeader: '#ffffff',
    codeTextCell: '#1e2e2e',
    strikeColorHeader: '#cce8dc',
    strikeColorCell: '#5a7868',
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
    font: `bold 14px ${FF_SANS}`,
    bodyFont: `14px ${FF_SANS}`,
    linkAccentHeader: '#9ad5ff',
    linkAccentCell: '#0d5fad',
    codeBgHeader: 'rgba(255,255,255,0.20)',
    codeBgCell: 'rgba(0,0,0,0.06)',
    codeTextHeader: '#ffffff',
    codeTextCell: '#1e2e2e',
    strikeColorHeader: '#c8d8f8',
    strikeColorCell: '#5a6a88',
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

function moveRowToIndex(from, insertBefore) {
  if (from < 0 || from >= rows) return;
  if (insertBefore < 0 || insertBefore > rows) return;
  if (insertBefore === from || insertBefore === from + 1) return;
  const next = [...tableData];
  const [moved] = next.splice(from, 1);
  let adj = insertBefore;
  if (from < insertBefore) adj--;
  next.splice(adj, 0, moved);
  tableData = next;
  rows = tableData.length;
  renderTable();
}

function moveColumnToIndex(from, insertBefore) {
  if (from < 0 || from >= cols) return;
  if (insertBefore < 0 || insertBefore > cols) return;
  if (insertBefore === from || insertBefore === from + 1) return;
  tableData = tableData.map((row) => {
    const r = [...row];
    const [moved] = r.splice(from, 1);
    let adj = insertBefore;
    if (from < insertBefore) adj--;
    r.splice(adj, 0, moved);
    return r;
  });
  renderTable();
}

/**
 * ヘッダー td の範囲で clientX が「どの列の上にあるか」を返す。
 * 戻り n（=cols）は「末尾の右外」による追加（末尾へ挿す）。
 * td の隙間にいるときは両隣ヘッダの中点で振り分け。
 */
function columnTargetIndexFromPointerX(grid, clientX) {
  const cells = [...grid.querySelectorAll('tr.grid-col-handle-row td.grid-col-handle-cell[data-ci]')];
  cells.sort((a, b) => Number(a.dataset.ci) - Number(b.dataset.ci));
  const rects = cells.map((el) => el.getBoundingClientRect());
  const n = rects.length;
  if (n === 0) return 0;
  if (clientX < rects[0].left) return 0;
  if (clientX > rects[n - 1].right) return n;

  for (let k = 0; k < n; k++) {
    const r = rects[k];
    if (clientX >= r.left && clientX <= r.right) return k;
  }

  for (let k = 0; k < n - 1; k++) {
    const lo = rects[k].right;
    const hi = rects[k + 1].left;
    if (clientX > lo && clientX < hi) {
      const mid = (lo + hi) / 2;
      return clientX < mid ? k : k + 1;
    }
  }

  return n - 1;
}

/**
 * 「列 targetCol（0..cols-1）の場所へ」ドロップしたときの insertBefore を返す。
 * moveColumnToIndex の意味は「元の並びで insertBefore 列の手前へ挿す」。
 * - from < targetCol: target の「位置」を占めたいので、target の右へ（insertBefore = targetCol + 1）
 * - from > targetCol: target の「位置」を占めたいので、target の左へ（insertBefore = targetCol）
 * - targetCol === from: 同じ位置のため移動不要
 * - targetCol === cols: 末尾の右外へドロップ（明示的に末尾へ）
 * @returns {number|null} null は移動不要
 */
function resolveColumnInsertFromTarget(from, targetCol) {
  if (targetCol < 0 || targetCol > cols) return null;
  if (targetCol === cols) return cols;
  if (targetCol === from) return null;
  return from < targetCol ? targetCol + 1 : targetCol;
}

function clearDndIndicators(grid) {
  grid.querySelectorAll('tr.grid-data-row').forEach((tr) => {
    tr.classList.remove('dnd-indicator-row-before', 'dnd-indicator-row-after', 'dnd-indicator-row-middle');
  });
  grid.querySelectorAll('td[data-ci]').forEach((td) => {
    td.classList.remove(
      'dnd-indicator-col-before',
      'dnd-indicator-col-after',
      'dnd-indicator-col-band',
    );
  });
}

function renderTable() {
  const grid = document.getElementById('table-grid');
  grid.innerHTML = '';

  const trHandles = document.createElement('tr');
  trHandles.className = 'grid-col-handle-row';
  const corner = document.createElement('td');
  corner.className = 'grid-corner-cell';
  trHandles.appendChild(corner);

  for (let ci = 0; ci < cols; ci++) {
    const td = document.createElement('td');
    td.className = 'grid-col-handle-cell';
    td.dataset.ci = String(ci);

    const h = document.createElement('span');
    h.className = 'col-drag-handle';
    h.draggable = cols > 1;
    h.setAttribute('tabindex', cols > 1 ? '0' : '-1');
    h.setAttribute('aria-label', `列を並べ替え（列 ${ci + 1}）`);
    h.title = `列をドラッグして順序変更（${ci + 1}列目）`;

    td.appendChild(h);
    trHandles.appendChild(td);
  }
  grid.appendChild(trHandles);

  tableData.forEach((row, ri) => {
    const tr = document.createElement('tr');
    tr.className = 'grid-data-row';
    if (ri === 0) tr.classList.add('grid-header-row');
    tr.dataset.ri = String(ri);

    const opTd = document.createElement('td');
    opTd.className = 'grid-row-handle-cell';
    const rh = document.createElement('span');
    rh.className = 'row-drag-handle';
    rh.draggable = rows > 1;
    rh.setAttribute('tabindex', rows > 1 ? '0' : '-1');
    rh.setAttribute('aria-label', `行を並べ替え（${ri === 0 ? 'ヘッダー行' : `行 ${ri}`}）`);
    rh.title = '上下縁〜行前／行の後へ挿す。広い中央付近〜元の順に応じて並べ替え';
    rh.dataset.ri = String(ri);
    opTd.appendChild(rh);
    tr.appendChild(opTd);

    row.forEach((cell, ci) => {
      const td = document.createElement('td');
      td.dataset.ci = String(ci);
      const input = document.createElement('textarea');
      input.value = cell;
      input.draggable = false;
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

/**
 * grid 内の Y で「どのデータ行の上にあるか」(0 .. rows-1)、rows は最終行の下外側。
 */
function rowTargetIndexFromPointerY(grid, clientY) {
  const handleRow = grid.querySelector('tr.grid-col-handle-row');
  const trs = [...grid.querySelectorAll('tr.grid-data-row')];
  if (!trs.length) return 0;
  const first = trs[0].getBoundingClientRect();
  const last = trs[trs.length - 1].getBoundingClientRect();
  const topBound = handleRow ? handleRow.getBoundingClientRect().bottom : first.top;

  if (clientY < topBound) return 0;
  if (clientY > last.bottom) return trs.length;

  for (let k = 0; k < trs.length; k++) {
    const r = trs[k].getBoundingClientRect();
    if (clientY >= r.top && clientY <= r.bottom) return k;
  }
  for (let k = 0; k < trs.length - 1; k++) {
    const lo = trs[k].getBoundingClientRect().bottom;
    const hi = trs[k + 1].getBoundingClientRect().top;
    if (clientY > lo && clientY < hi) {
      const mid = (lo + hi) / 2;
      return clientY < mid ? k : k + 1;
    }
  }

  return trs.length - 1;
}

/**
 * 列 DnD と同じ「target 行の位置に並べる」解釈。
 * @returns {number|null}
 */
function resolveRowInsertFromTarget(from, targetRi) {
  if (targetRi < 0 || targetRi > rows) return null;
  if (targetRi === rows) return rows;
  if (targetRi === from) return null;
  return from < targetRi ? targetRi + 1 : targetRi;
}


function initTableDnDDelegation() {
  const grid = document.getElementById('table-grid');

  grid.addEventListener('dragstart', (e) => {
    const colH = e.target.closest('.col-drag-handle');
    const rowH = e.target.closest('.row-drag-handle');
    if (!colH && !rowH) return;

    if (colH) {
      const td = colH.closest('td.grid-col-handle-cell[data-ci]');
      const ix = Number(td?.dataset.ci ?? -1);
      if (ix < 0) return;
      activeDnd = { kind: 'col', index: ix };
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', 'col-drag');
      } catch (_) {}
    } else if (rowH) {
      activeDnd = { kind: 'row', index: Number(rowH.dataset.ri) };
      try {
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', 'row-drag');
      } catch (_) {}
    }

    document.body.classList.add('has-dnd-active');
    if (colH) document.body.classList.add('has-col-drag');
  });

  grid.addEventListener('dragover', (e) => {
    if (!activeDnd) return;
    if (activeDnd.kind === 'row') {
      if (!e.target.closest('#table-grid')) {
        clearDndIndicators(grid);
        return;
      }
      e.preventDefault();
      try {
        e.dataTransfer.dropEffect = 'move';
      } catch (_) {}
      clearDndIndicators(grid);
      const targetRi = rowTargetIndexFromPointerY(grid, e.clientY);
      const showRi = Math.min(targetRi, rows - 1);
      const trShow = grid.querySelector(`tr.grid-data-row[data-ri="${showRi}"]`);
      if (trShow) trShow.classList.add('dnd-indicator-row-middle');
      return;
    }
    if (activeDnd.kind !== 'col') return;
    if (!e.target.closest('#table-grid')) {
      clearDndIndicators(grid);
      return;
    }
    e.preventDefault();
    try {
      e.dataTransfer.dropEffect = 'move';
    } catch (_) {}
    clearDndIndicators(grid);
    const tgt = columnTargetIndexFromPointerX(grid, e.clientX);
    const indicatorCi = tgt < cols ? tgt : cols - 1;
    grid.querySelectorAll(`td[data-ci="${indicatorCi}"]`).forEach((td) => td.classList.add('dnd-indicator-col-band'));
  });

  grid.addEventListener('drop', (e) => {
    if (!activeDnd) return;
    try {
      e.preventDefault();
    } catch (_) {}
    clearDndIndicators(grid);

    if (activeDnd.kind === 'row') {
      const srcRi = activeDnd.index;
      const targetRi = rowTargetIndexFromPointerY(grid, e.clientY);
      const insertBefore = resolveRowInsertFromTarget(srcRi, targetRi);
      if (insertBefore !== null) moveRowToIndex(srcRi, insertBefore);
      return;
    }

    if (activeDnd.kind !== 'col') return;
    const srcCi = activeDnd.index;
    const tgt = columnTargetIndexFromPointerX(grid, e.clientX);
    const insertBefore = resolveColumnInsertFromTarget(srcCi, tgt);
    if (insertBefore !== null) moveColumnToIndex(srcCi, insertBefore);
  });

  grid.addEventListener('dragend', () => {
    activeDnd = null;
    document.body.classList.remove('has-dnd-active', 'has-col-drag');
    clearDndIndicators(grid);
  });
}
// ----- Markdown インライン（Canvas／PNG。docs/変更概要仕様書/Markdown表貼り付け.md §4.5〜4.6 サブセット） -----
/** プレビュー行高（measureText と揃える） */
const CELL_LINE_HEIGHT = 18;

/** @typedef {{ text: string; bold?: boolean; italic?: boolean; strike?: boolean; code?: boolean; link?: boolean }} MdRun */

function mdNormalizeImportedCellContent(s) {
  return String(s ?? '').replace(/\r\n/g, '\n');
}

function mdAnnotateRuns(innerRuns, add) {
  return innerRuns.map((r) => ({
    ...r,
    ...(add.bold ? { bold: true } : {}),
    ...(add.italic ? { italic: true } : {}),
    ...(add.strike ? { strike: true } : {}),
    ...(add.link ? { link: true } : {}),
  }));
}

function mdMergeAdjacentRuns(arr) {
  const out = [];
  for (const r of arr) {
    if (!r.text.length) continue;
    const prev = out[out.length - 1];
    const sameStyle =
      prev &&
      !!prev.bold === !!r.bold &&
      !!prev.italic === !!r.italic &&
      !!prev.strike === !!r.strike &&
      !!prev.code === !!r.code &&
      !!prev.link === !!r.link;
    if (sameStyle && prev.text.length) prev.text += r.text;
    else out.push({ ...r, text: r.text });
  }
  return out;
}

/** s[idx] と s[idx2] が ** のペアになり得るとき true（開き側で *** を読み飛ばすために使用） */
function mdIsTripleStarOpening(s, idx) {
  return s.startsWith('***', idx);
}

function mdNearestDelimHits(s) {
  /** @type {{ kind:string; idx:number; end:number } | null } */
  let best = null;

  const consider = (h) => {
    if (!h || h.idx < 0) return;
    if (!best || h.idx < best.idx) best = h;
  };

  consider(mdHitInlineCode(s));
  consider(mdHitStrike(s));
  consider(mdHitLink(s));
  consider(mdHitTripleAst(s));

  consider(mdHitStrongAst(s));

  consider(mdHitStrongUnd(s));
  consider(mdHitItalicAst(s));
  consider(mdHitItalicUnd(s));
  return best;
}

/** `` ` ``` */
function mdHitInlineCode(s) {
  const a = s.indexOf('`');
  if (a < 0) return null;
  const b = s.indexOf('`', a + 1);
  if (b < 0) return null;
  const inner = s.slice(a + 1, b);
  return { kind: 'code', idx: a, end: b + 1, inner };
}

/** ~~ ... ~~（未閉じは無視＝単なる文字として後段で処理） */
function mdHitStrike(s) {
  const a = s.indexOf('~~');
  if (a < 0) return null;
  const b = s.indexOf('~~', a + 2);
  if (b < 0) return null;
  return { kind: 'strike', idx: a, end: b + 2, inner: s.slice(a + 2, b) };
}

/** [...](...) （ラベル内 [] は簡略化のため許容しない／最小サブセット） */
function mdHitLink(s) {
  let i = s.indexOf('[');
  while (i !== -1) {
    let j = i + 1;
    while (j < s.length && s[j] !== ']') j++;
    if (j >= s.length) break;
    if (s[j + 1] !== '(') {
      i = s.indexOf('[', i + 1);
      continue;
    }
    let k = j + 2;
    while (k < s.length && s[k] !== ')') k++;
    if (k >= s.length) break;
    const label = s.slice(i + 1, j);
    return { kind: 'link', idx: i, end: k + 1, inner: label };
  }
  return null;
}

/** *** ... *** */
function mdHitTripleAst(s) {
  const o = s.indexOf('***');
  if (o < 0) return null;
  const close = s.indexOf('***', o + 3);
  if (close < 0) return null;
  return { kind: 'triple', idx: o, end: close + 3, inner: s.slice(o + 3, close) };
}

/** ** ... ** で *** に食われない */
function mdHitStrongAst(s) {
  let scan = 0;
  while (scan < s.length) {
    const o = s.indexOf('**', scan);
    if (o < 0) break;
    if (mdIsTripleStarOpening(s, o)) {
      scan = o + 3;
      continue;
    }
    const close = s.indexOf('**', o + 2);
    if (close < 0) {
      scan = o + 2;
      continue;
    }
    if (close === o + 2) {
      scan = o + 2;
      continue;
    }
    return { kind: 'strong_ast', idx: o, end: close + 2, inner: s.slice(o + 2, close) };
  }
  return null;
}

/** __ ... __ */
function mdHitStrongUnd(s) {
  let scan = 0;
  while (scan < s.length) {
    const o = s.indexOf('__', scan);
    if (o < 0) break;
    if (s[o + 2] === '_') {
      scan = o + 3;
      continue;
    }
    const close = s.indexOf('__', o + 2);
    if (close < 0) {
      scan = o + 2;
      continue;
    }
    if (close === o + 2) {
      scan = o + 2;
      continue;
    }
    return { kind: 'strong_u', idx: o, end: close + 2, inner: s.slice(o + 2, close) };
  }
  return null;
}

/** * ... *（** に食わせない単独のアスタリスク） */
function mdHitItalicAst(s) {
  let scan = 0;
  while (scan < s.length) {
    const i = s.indexOf('*', scan);
    if (i < 0) break;
    if (mdIsTripleStarOpening(s, i)) {
      scan = i + 3;
      continue;
    }
    if (s.startsWith('**', i)) {
      scan = i + 2;
      continue;
    }
    let j = i + 1;
    while (j < s.length) {
      const k = s.indexOf('*', j);
      if (k < 0) break;
      if (k > i && s[k - 1] === '\\') {
        j = k + 1;
        continue;
      }
      if (mdIsTripleStarOpening(s, k)) {
        break;
      }
      if (k < s.length - 1 && s[k + 1] === '*') {
        j = k + 1;
        continue;
      }
      if (k === i) {
        j = k + 1;
        continue;
      }
      return { kind: 'em_ast', idx: i, end: k + 1, inner: s.slice(i + 1, k) };
    }
    scan = i + 1;
  }
  return null;
}

/** _ ... _ で __ と三連を避ける */
function mdHitItalicUnd(s) {
  let scan = 0;
  while (scan < s.length) {
    const i = s.indexOf('_', scan);
    if (i < 0) break;
    if (s.startsWith('__', i)) {
      scan = i + 2;
      continue;
    }
    let j = i + 1;
    while (j < s.length) {
      const k = s.indexOf('_', j);
      if (k < 0) break;
      if (s.startsWith('__', k)) {
        j = k + 2;
        continue;
      }
      return { kind: 'em_u', idx: i, end: k + 1, inner: s.slice(i + 1, k) };
    }
    scan = i + 1;
  }
  return null;
}

function mdApplyDelimiterHit(hit) {
  switch (hit.kind) {
    case 'code':
      return [{ text: hit.inner, code: true }];
    case 'strike':
      return mdAnnotateRuns(mdParseFragment(hit.inner), { strike: true });
    case 'link':
      return mdAnnotateRuns(mdParseFragment(hit.inner), { link: true });
    case 'triple':
      return mdAnnotateRuns(mdParseFragment(hit.inner), { bold: true, italic: true });
    case 'strong_ast':
      return mdAnnotateRuns(mdParseFragment(hit.inner), { bold: true });
    case 'strong_u':
      return mdAnnotateRuns(mdParseFragment(hit.inner), { bold: true });
    case 'em_ast':
      return mdAnnotateRuns(mdParseFragment(hit.inner), { italic: true });
    case 'em_u':
      return mdAnnotateRuns(mdParseFragment(hit.inner), { italic: true });
    default:
      return [];
  }
}

function mdParseFragment(s) {
  if (!s) return [];
  const hit = mdNearestDelimHits(s);
  if (!hit) {
    return [{ text: s }];
  }

  const before = mdMergeAdjacentRuns(mdParseFragment(s.slice(0, hit.idx)));
  const mid = mdMergeAdjacentRuns(mdApplyDelimiterHit(hit));
  const after = mdMergeAdjacentRuns(mdParseFragment(s.slice(hit.end)));
  return mdMergeAdjacentRuns(before.concat(mid).concat(after));
}

const MD_CODE_HPAD = 4;
const MD_CODE_VPAD = 2;

/** Canvas 画像プレビュー用。実データが空なら描画しない（textarea のガイド placeholder は出さない）。 */
function mdRunsForPreviewCell(seg) {
  const s = String(seg ?? '');
  if (s.trim() === '') {
    return [];
  }
  return mdMergeAdjacentRuns(mdParseFragment(s));
}

function mdResolveCanvasFont(theme, ri, run) {
  if (run.code) {
    return `14px ${FF_MONO}`;
  }
  const wantItalic = !!run.italic;
  const wantBold = ri === 0 || !!run.bold;
  if (wantItalic && wantBold) {
    return `italic bold 14px ${FF_SANS}`;
  }
  if (wantItalic) {
    return `italic 14px ${FF_SANS}`;
  }
  return `${wantBold ? 'bold' : 'normal'} 14px ${FF_SANS}`;
}

function mdPickRunFill(theme, isHeader, run) {
  if (run.link) return isHeader ? theme.linkAccentHeader : theme.linkAccentCell;
  if (run.code) return isHeader ? theme.codeTextHeader : theme.codeTextCell;
  return isHeader ? theme.headerText : theme.cellText;
}

function mdPickStrikeColor(theme, isHeader) {
  return isHeader ? theme.strikeColorHeader : theme.strikeColorCell;
}

function mdPickCodeBg(theme, isHeader) {
  return isHeader ? theme.codeBgHeader : theme.codeBgCell;
}

function mdMeasureRichLineTotalWidth(ctx, theme, ri, runs) {
  let sum = 0;
  for (const run of runs) {
    ctx.font = mdResolveCanvasFont(theme, ri, run);
    sum += ctx.measureText(run.text).width + (run.code ? MD_CODE_HPAD * 2 : 0);
  }
  return sum;
}

function mdDrawRichLine(ctx, theme, cx, textMidY, ri, runs, availW) {
  if (!runs.length) return;

  let measuredAll = 0;
  const advs = [];
  for (const run of runs) {
    ctx.font = mdResolveCanvasFont(theme, ri, run);
    const tw = ctx.measureText(run.text).width;
    const adj = tw + (run.code ? MD_CODE_HPAD * 2 : 0);
    advs.push({ tw, adv: adj, run });
    measuredAll += adj;
  }

  const avail = Math.max(4, availW);
  const scale = measuredAll > avail ? avail / measuredAll : 1;
  const isHeader = ri === 0;

  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';

  ctx.translate(cx, textMidY);
  ctx.scale(scale, 1);

  let x = -measuredAll / 2;

  advs.forEach(({ tw, adv, run }) => {
    ctx.font = mdResolveCanvasFont(theme, ri, run);
    const drawLocalX = x + (run.code ? MD_CODE_HPAD : 0);

    if (run.code) {
      ctx.fillStyle = mdPickCodeBg(theme, isHeader);
      ctx.fillRect(
        x,
        -CELL_LINE_HEIGHT / 2 + MD_CODE_VPAD,
        MD_CODE_HPAD * 2 + tw,
        CELL_LINE_HEIGHT - MD_CODE_VPAD * 2,
      );
    }

    ctx.fillStyle = mdPickRunFill(theme, isHeader, run);
    ctx.fillText(run.text, drawLocalX, 0);

    const m = ctx.measureText(run.text);

    if (run.link) {
      ctx.strokeStyle = mdPickRunFill(theme, isHeader, run);
      ctx.lineWidth = 1;
      ctx.globalAlpha = 0.9;
      const uy = Math.max(m.actualBoundingBoxDescent, 3) + 1;
      ctx.beginPath();
      ctx.moveTo(drawLocalX, uy);
      ctx.lineTo(drawLocalX + tw, uy);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    if (run.strike) {
      ctx.strokeStyle = mdPickStrikeColor(theme, isHeader);
      ctx.lineWidth = 1;
      const ascent = m.actualBoundingBoxAscent > 0 ? m.actualBoundingBoxAscent : 10;
      const descent = m.actualBoundingBoxDescent > 0 ? m.actualBoundingBoxDescent : 3;
      const sy = -(ascent + descent) * 0.15;
      ctx.beginPath();
      ctx.moveTo(drawLocalX, sy);
      ctx.lineTo(drawLocalX + tw, sy);
      ctx.stroke();
    }

    x += adv;
  });

  ctx.restore();
}

function drawPreview() {
  const canvas = document.getElementById('preview-canvas');
  if (!canvas) {
    console.error('note-table-extension: #preview-canvas not found');
    return;
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    console.error('note-table-extension: preview canvas getContext("2d") returned null');
    showStatus('プレビューを描画できません（2D コンテキストが利用できません）', true);
    return;
  }
  const theme = THEMES[currentTheme];

  const PAD = 20;               // 外側余白
  const BASE_CELL_H = 38;       // セルの最小高さ
  const MIN_COL_W = 80;         // 最小列幅
  const CELL_TEXT_HPAD = 16;    // fillText と同様のセル横余白相当（両端で減ずる論理幅）
  const CELL_PAD_Y = 8;         // セル内の縦余白

  // 列幅を計算（インライン書式込み）
  ctx.font = theme.font;
  const colWidths = Array(cols).fill(MIN_COL_W);
  const rowHeights = Array(rows).fill(BASE_CELL_H);
  tableData.forEach((row, ri) => {
    let maxLineCount = 1;
    row.forEach((cell, ci) => {
      const trimmedAll = String(cell ?? '').trim();
      const segments = trimmedAll === '' ? [''] : String(cell ?? '').split(/\r?\n/);
      maxLineCount = Math.max(maxLineCount, segments.length);

      let maxLineW = 0;
      segments.forEach((seg) => {
        const runs = mdRunsForPreviewCell(seg);
        if (!runs.length) {
          return;
        }
        ctx.font = theme.font;
        maxLineW = Math.max(maxLineW, mdMeasureRichLineTotalWidth(ctx, theme, ri, runs));
      });

      colWidths[ci] = Math.max(colWidths[ci], maxLineW + 32);
    });
    rowHeights[ri] = Math.max(BASE_CELL_H, maxLineCount * CELL_LINE_HEIGHT + CELL_PAD_Y * 2);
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

      ctx.fillStyle = isHeader ? theme.headerBg : (isAlt ? theme.cellAltBg : theme.cellBg);
      ctx.fillRect(x, y, w, rowH);

      if (isHeader) {
        ctx.fillStyle = theme.headerBorder;
        ctx.fillRect(x, y + rowH - 2, w, 2);
      }

      const trimmedAll = String(cell ?? '').trim();
      const segments = trimmedAll === '' ? [''] : String(cell ?? '').split(/\r?\n/);

      const lineCountVisual = segments.length || 1;
      const textBlockH = lineCountVisual * CELL_LINE_HEIGHT;
      const startY = y + Math.max((rowH - textBlockH) / 2, CELL_PAD_Y);
      const availW = Math.max(4, w - CELL_TEXT_HPAD);

      segments.forEach((seg, lineIdx) => {
        const runs = mdRunsForPreviewCell(seg);
        if (!runs.length) return;
        const midY = startY + lineIdx * CELL_LINE_HEIGHT + CELL_LINE_HEIGHT / 2;
        mdDrawRichLine(ctx, theme, x + w / 2, midY, ri, runs, availW);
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
  if (!el) return;
  el.textContent = msg;
  el.className = isError ? 'error' : '';
  if (msg) {
    requestAnimationFrame(() => {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }
  setTimeout(() => { el.textContent = ''; el.className = ''; }, 4000);
}

// ===== Markdown 表の取り込み（docs/変更概要仕様書/Markdown表貼り付け.md） =====
const MAX_COLS = 7;

function splitRowToCells(line) {
  const parts = line.split('|').map((c) => c.trim());
  if (parts.length && parts[0] === '') parts.shift();
  if (parts.length && parts[parts.length - 1] === '') parts.pop();
  return parts;
}

function isSeparatorRow(line) {
  const core = splitRowToCells(line);
  if (core.length < 1) return false;
  if (!core.every((c) => /^[\s:\-]*$/.test(c))) return false;
  /** 区切り行は少なくとも 1 セルにハイフンを含む（空セルだけの行 `|  |  |` はデータ行扱い／TC-005）。 */
  if (!core.some((c) => c.includes('-'))) return false;
  /** 単列表の `| -- |` も区切り行とみなす（TC-050）。GFM §4.3 準拠。 */
  return true;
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
    return sliced.map(mdNormalizeImportedCellContent);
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
initTableDnDDelegation();
initTable();
