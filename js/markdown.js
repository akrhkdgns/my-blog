// 마크다운 → HTML 변환기 (라이브러리 없이 직접 구현)
//
// 1단계: 줄 단위로 블록(제목, 목록, 코드 블록, 표 등)을 나눈다.
// 2단계: 각 블록 안의 인라인 문법(굵게, 링크, 인라인 코드 등)을 처리한다.
//
// 보안: 원문은 항상 HTML 이스케이프한 뒤에 태그를 만들기 때문에
// 글 안에 <script> 같은 HTML을 써도 글자로만 보인다.

const FENCE_RE = /^( {0,3})(`{3,}|~{3,})[ \t]*([^\s`]*)[^`]*$/;
const HEADING_RE = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const HR_RE = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE_RE = /^ {0,3}> ?(.*)$/;
const LIST_RE = /^( {0,3})([-*+]|\d{1,9}[.)])(?:([ \t]+)(.*))?$/;
const TABLE_SEP_RE = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;
const INDENT_CODE_RE = /^ {4}/;
const TASK_RE = /^\[([ xX])\][ \t]+/;
const ESCAPABLE_RE = /\\([\\`*_{}[\]()#+\-.!~|>])/g;
const PLACEHOLDER_RE = /\u0000(\d+)\u0000/g;

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 마크다운 문자열을 HTML 문자열로 바꾼다.
 * @param {string} markdown
 * @param {{ baseUrl?: string, postLink?: (slug: string) => string }} options
 *   baseUrl  — 상대 경로 이미지·링크 앞에 붙일 경로 (예: 'posts/')
 *   postLink — `다른-글.md` 링크를 블로그 주소로 바꾸는 함수
 */
export function markdownToHtml(markdown, options = {}) {
  const lines = String(markdown)
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ')
    .split('\n');
  return parseBlocks(lines, options);
}

/* ------------------------------------------------------------------------
   블록 처리
   ------------------------------------------------------------------------ */

const isBlank = (line) => /^\s*$/.test(line);
const indentOf = (line) => line.match(/^ */)[0].length;
const isOrderedMarker = (marker) => /\d/.test(marker);
const markerKind = (marker) => (isOrderedMarker(marker) ? marker.slice(-1) : marker);

function splitRow(line) {
  let row = line.trim();
  if (row.startsWith('|')) row = row.slice(1);
  if (row.endsWith('|') && !row.endsWith('\\|')) row = row.slice(0, -1);
  return row.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

function isTableStart(lines, i) {
  const header = lines[i];
  const separator = lines[i + 1];
  return (
    separator !== undefined &&
    header.includes('|') &&
    separator.includes('|') &&
    TABLE_SEP_RE.test(separator) &&
    splitRow(header).length === splitRow(separator).length
  );
}

// 문단 도중에 이 줄이 나오면 문단을 끝내고 새 블록을 시작한다.
function interruptsParagraph(lines, i) {
  const line = lines[i];
  if (FENCE_RE.test(line) || HEADING_RE.test(line) || HR_RE.test(line) || QUOTE_RE.test(line)) {
    return true;
  }
  const list = line.match(LIST_RE);
  if (list && list[4]?.trim() && (/^[-*+]$/.test(list[2]) || /^1[.)]$/.test(list[2]))) {
    return true;
  }
  return isTableStart(lines, i);
}

function parseBlocks(lines, ctx, tight = false) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    if (isBlank(line)) {
      i++;
      continue;
    }

    const fence = line.match(FENCE_RE);
    if (fence) {
      i = parseFence(lines, i, fence, out);
      continue;
    }

    const heading = line.match(HEADING_RE);
    if (heading) {
      const level = heading[1].length;
      out.push(`<h${level}>${renderInline(heading[2] ?? '', ctx)}</h${level}>`);
      i++;
      continue;
    }

    if (HR_RE.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    if (QUOTE_RE.test(line)) {
      i = parseQuote(lines, i, ctx, out);
      continue;
    }

    if (LIST_RE.test(line)) {
      i = parseList(lines, i, ctx, out);
      continue;
    }

    if (isTableStart(lines, i)) {
      i = parseTable(lines, i, ctx, out);
      continue;
    }

    if (INDENT_CODE_RE.test(line)) {
      i = parseIndentedCode(lines, i, out);
      continue;
    }

    i = parseParagraph(lines, i, ctx, out, tight);
  }

  return out.join('\n');
}

function codeBlock(code, lang = '') {
  const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
  return `<pre><code${cls}>${escapeHtml(code)}</code></pre>`;
}

function parseFence(lines, start, match, out) {
  const indent = match[1].length;
  const marker = match[2];
  const closeRe = new RegExp(`^ {0,3}${marker[0]}{${marker.length},}[ \\t]*$`);
  const stripIndent = new RegExp(`^ {0,${indent}}`);
  const body = [];
  let i = start + 1;

  while (i < lines.length && !closeRe.test(lines[i])) {
    body.push(lines[i].replace(stripIndent, ''));
    i++;
  }

  out.push(codeBlock(body.join('\n'), match[3]));
  return Math.min(i + 1, lines.length); // 닫는 펜스는 건너뛴다
}

function parseIndentedCode(lines, start, out) {
  const body = [];
  let i = start;

  while (i < lines.length && (INDENT_CODE_RE.test(lines[i]) || isBlank(lines[i]))) {
    body.push(lines[i].slice(4));
    i++;
  }
  while (body.length && isBlank(body[body.length - 1])) body.pop();

  out.push(codeBlock(body.join('\n')));
  return i;
}

function parseQuote(lines, start, ctx, out) {
  const inner = [];
  let i = start;

  while (i < lines.length) {
    const match = lines[i].match(QUOTE_RE);
    if (match) {
      inner.push(match[1]);
      i++;
      continue;
    }
    // '>' 없이 이어지는 줄은 앞 문단의 연속으로 본다.
    const lastLine = inner[inner.length - 1];
    if (!isBlank(lines[i]) && lastLine !== undefined && !isBlank(lastLine) && !interruptsParagraph(lines, i)) {
      inner.push(lines[i]);
      i++;
      continue;
    }
    break;
  }

  out.push(`<blockquote>\n${parseBlocks(inner, ctx)}\n</blockquote>`);
  return i;
}

function parseList(lines, start, ctx, out) {
  const first = lines[start].match(LIST_RE);
  const baseIndent = first[1].length;
  const ordered = isOrderedMarker(first[2]);
  const kind = markerKind(first[2]);
  const items = [];
  let current = null;
  let loose = false;
  let pendingBlank = false;
  let i = start;

  while (i < lines.length) {
    const line = lines[i];

    if (isBlank(line)) {
      pendingBlank = true;
      current?.lines.push('');
      i++;
      continue;
    }

    const indent = indentOf(line);
    const match = line.match(LIST_RE);

    // 같은 목록의 다음 항목
    if (match && !HR_RE.test(line) && indent < baseIndent + 2) {
      if (isOrderedMarker(match[2]) !== ordered || markerKind(match[2]) !== kind) break;
      if (pendingBlank && current) loose = true;
      const spaces = match[3] ? match[3].length : 1;
      current = {
        lines: [match[4] ?? ''],
        contentIndent: indent + match[2].length + (spaces > 4 ? 1 : spaces),
      };
      items.push(current);
      pendingBlank = false;
      i++;
      continue;
    }

    // 들여쓴 줄: 현재 항목의 내용 (중첩 목록, 이어지는 문단, 코드 등)
    if (current && indent >= Math.min(current.contentIndent, baseIndent + 2)) {
      const dedented = line.slice(Math.min(indent, current.contentIndent));
      if (pendingBlank && !LIST_RE.test(dedented)) loose = true;
      current.lines.push(dedented);
      pendingBlank = false;
      i++;
      continue;
    }

    // 들여쓰지 않았지만 앞 문단에 이어지는 줄
    if (current && !pendingBlank && !interruptsParagraph(lines, i)) {
      current.lines.push(line.trim());
      i++;
      continue;
    }

    break;
  }

  const tag = ordered ? 'ol' : 'ul';
  const startNumber = ordered ? parseInt(first[2], 10) : 1;
  const startAttr = ordered && startNumber !== 1 ? ` start="${startNumber}"` : '';
  let hasTask = false;

  const html = items.map((item) => {
    while (item.lines.length && isBlank(item.lines[item.lines.length - 1])) item.lines.pop();

    let prefix = '';
    let cls = '';
    const task = item.lines[0]?.match(TASK_RE);
    if (task) {
      hasTask = true;
      item.lines[0] = item.lines[0].slice(task[0].length);
      cls = ' class="task-item"';
      prefix = `<input type="checkbox" disabled${task[1] === ' ' ? '' : ' checked'}> `;
    }

    return `<li${cls}>${prefix}${parseBlocks(item.lines, ctx, !loose)}</li>`;
  });

  const listCls = hasTask ? ' class="task-list"' : '';
  out.push(`<${tag}${startAttr}${listCls}>\n${html.join('\n')}\n</${tag}>`);
  return i;
}

function parseTable(lines, start, ctx, out) {
  const headers = splitRow(lines[start]);
  const aligns = splitRow(lines[start + 1]).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    return left ? 'left' : '';
  });

  const rows = [];
  let i = start + 2;
  while (i < lines.length && !isBlank(lines[i]) && lines[i].includes('|')) {
    rows.push(splitRow(lines[i]));
    i++;
  }

  const cell = (tag, text, col) => {
    const style = aligns[col] ? ` style="text-align: ${aligns[col]}"` : '';
    return `<${tag}${style}>${renderInline(text ?? '', ctx)}</${tag}>`;
  };

  const head = `<thead><tr>${headers.map((text, col) => cell('th', text, col)).join('')}</tr></thead>`;
  const body = rows.length
    ? `<tbody>${rows
        .map((row) => `<tr>${headers.map((_, col) => cell('td', row[col], col)).join('')}</tr>`)
        .join('')}</tbody>`
    : '';

  out.push(`<div class="table-wrap"><table>${head}${body}</table></div>`);
  return i;
}

function parseParagraph(lines, start, ctx, out, tight) {
  const buffer = [lines[start].replace(/^ +/, '')];
  let i = start + 1;

  while (i < lines.length && !isBlank(lines[i]) && !interruptsParagraph(lines, i)) {
    buffer.push(lines[i].replace(/^ +/, ''));
    i++;
  }

  const html = renderInline(buffer.join('\n').replace(/\s+$/, ''), ctx);
  out.push(tight ? html : `<p>${html}</p>`);
  return i;
}

/* ------------------------------------------------------------------------
   인라인 처리
   ------------------------------------------------------------------------ */

// 위험한 주소(javascript: 등)를 막고, 상대 경로를 블로그 기준으로 바꾼다.
// url은 이미 HTML 이스케이프된 상태로 들어온다.
function resolveUrl(url, ctx, isImage) {
  const compact = url.replace(/[\u0000- \u007f]/g, '').toLowerCase();
  if (/^(?:javascript|vbscript|data|file):/.test(compact)) return '#';

  // 절대 주소, 페이지 안 앵커, 사이트 루트 기준 경로는 그대로 둔다.
  if (/^[a-z][a-z0-9+.-]*:/i.test(url) || url.startsWith('#') || url.startsWith('/')) return url;

  const relative = url.replace(/^\.\//, '');
  if (!isImage && ctx.postLink) {
    const post = relative.match(/^([a-z0-9-]+)\.md$/);
    if (post) return ctx.postLink(post[1]);
  }
  return (ctx.baseUrl ?? '') + relative;
}

function renderInline(text, ctx) {
  const tokens = [];
  const stash = (html) => `\u0000${tokens.push(html) - 1}\u0000`;
  const plain = (str) => str.replace(PLACEHOLDER_RE, (_, n) => tokens[Number(n)].replace(/<[^>]*>/g, ''));

  let s = text.replace(/\u0000/g, '');

  // 1. 인라인 코드 — 안쪽 내용에는 다른 문법을 적용하지 않는다.
  s = s.replace(/(?<!`)(`+)(?!`)([\s\S]*?[^`])\1(?!`)/g, (_, __, code) => {
    const content = code.replace(/\n/g, ' ').replace(/^ (.+) $/, '$1');
    return stash(`<code>${escapeHtml(content)}</code>`);
  });

  // 2. 백슬래시 이스케이프 (\* → 글자 *)
  s = s.replace(ESCAPABLE_RE, (_, ch) => stash(escapeHtml(ch)));

  // 3. 나머지 모두 HTML 이스케이프
  s = escapeHtml(s);

  // 4. 이미지 ![설명](주소 "제목")
  s = s.replace(
    /!\[([^\]]*)\]\(\s*([^\s)]+)(?:\s+&quot;(.*?)&quot;)?\s*\)/g,
    (_, alt, url, title) => {
      const titleAttr = title ? ` title="${plain(title)}"` : '';
      return stash(`<img src="${resolveUrl(url, ctx, true)}" alt="${plain(alt)}"${titleAttr} loading="lazy">`);
    },
  );

  // 5. 링크 [텍스트](주소 "제목")
  s = s.replace(
    /\[([^\]]+)\]\(\s*([^\s)]+)(?:\s+&quot;(.*?)&quot;)?\s*\)/g,
    (_, label, url, title) => {
      const href = resolveUrl(url, ctx, false);
      const titleAttr = title ? ` title="${plain(title)}"` : '';
      const external = /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `${stash(`<a href="${href}"${titleAttr}${external}>`)}${label}${stash('</a>')}`;
    },
  );

  // 6. 자동 링크 <https://...>
  s = s.replace(/&lt;(https?:\/\/[^\s]+?)&gt;/g, (_, url) =>
    stash(`<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`),
  );

  // 7. 강조
  s = s.replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, '$1<strong>$2</strong>');
  s = s.replace(/\*(?=\S)([\s\S]*?\S)\*/g, '<em>$1</em>');
  s = s.replace(/(^|[^\w])_(?=\S)([\s\S]*?\S)_(?!\w)/g, '$1<em>$2</em>');
  s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');

  // 8. 줄 끝 공백 두 칸 또는 백슬래시 → 줄바꿈
  s = s.replace(/(?: {2,}|\\)\n/g, '<br>\n');

  // 9. 따로 보관해 둔 조각 되돌리기
  return s.replace(PLACEHOLDER_RE, (_, n) => tokens[Number(n)]);
}
