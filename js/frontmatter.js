// 글 맨 위의 front matter(--- 사이의 메타데이터)를 본문과 분리한다.
//
// ---
// title: 글 제목
// date: 2026-12-16
// tags: [일상, 개발]
// ---

const FRONTMATTER_RE = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

const unquote = (value) => (/^(["']).*\1$/.test(value) ? value.slice(1, -1) : value);

const parseValue = (raw) => {
  if (raw.startsWith('[') && raw.endsWith(']')) {
    return raw
      .slice(1, -1)
      .split(',')
      .map((item) => unquote(item.trim()))
      .filter(Boolean);
  }
  return unquote(raw);
};

export function parseFrontmatter(text) {
  const source = text.replace(/^﻿/, '');
  const match = source.match(FRONTMATTER_RE);
  if (!match) return { data: {}, content: source };

  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    const colon = line.indexOf(':');
    if (colon === -1) continue;
    const key = line.slice(0, colon).trim();
    if (key) data[key] = parseValue(line.slice(colon + 1).trim());
  }

  return { data, content: source.slice(match[0].length) };
}
