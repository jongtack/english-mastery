const HAIR_SPACE = '\u200A';
const PUNCT_OR_SYMBOL_RE = /[\p{P}\p{S}]/u;

function isPunctOrSymbol(ch: string): boolean {
  return ch.length > 0 && PUNCT_OR_SYMBOL_RE.test(ch);
}

function isWordOrCjk(ch: string): boolean {
  return ch.length > 0 && !/\s/.test(ch) && !isPunctOrSymbol(ch);
}

interface DelimiterToken {
  index: number;
  len: number;
}

function findDelimiterTokens(line: string): DelimiterToken[] {
  const tokens: DelimiterToken[] = [];
  let i = 0;

  while (i < line.length) {
    const ch = line[i];

    // Skip escaped characters
    if (ch === '\\') {
      i += 2;
      continue;
    }

    // Skip inline code spans so we never modify asterisks inside pure code `...`
    if (ch === '`') {
      let tickCount = 1;
      while (i + tickCount < line.length && line[i + tickCount] === '`') {
        tickCount++;
      }
      const closeFence = '`'.repeat(tickCount);
      const closeIdx = line.indexOf(closeFence, i + tickCount);
      if (closeIdx !== -1) {
        i = closeIdx + tickCount;
        continue;
      }
      i += tickCount;
      continue;
    }

    if (ch === '*') {
      let runLen = 1;
      while (i + runLen < line.length && line[i + runLen] === '*') {
        runLen++;
      }
      if (runLen === 2 || runLen === 3) {
        tokens.push({ index: i, len: runLen });
      }
      i += runLen;
      continue;
    }

    i++;
  }

  return tokens;
}

function normalizeLineBold(line: string, isStreamingLastLine: boolean): string {
  // Preserve thematic breaks / horizontal rules (e.g. ***, ---)
  if (/^\s*(\*\s*){3,}$/.test(line)) {
    return line;
  }

  // 1. Prevent accidental 4-space / tab indented code blocks on non-list lines
  //    (in CommonMark, 4+ leading spaces turns a line into <pre><code> and disables **bold**)
  let workingLine = line.replace(/^(?:\t+| {4,})(?!(?:[-*+]|\d+\.)\s)/, '  ');

  // 2. Unwrap inline backticks ONLY when that actual backtick span itself contains **bold**
  //    (matching all `...` pairs left-to-right prevents accidentally pairing a closing ` with the next opening `)
  workingLine = workingLine.replace(/`([^`\n]+)`/g, (match, content: string) => {
    return content.includes('**') ? content : match;
  });

  // 3. Unescape accidentally escaped asterisks like \*\*was\*\*
  workingLine = workingLine.replace(/\\\*/g, '*');

  let tokens = findDelimiterTokens(workingLine);
  if (tokens.length === 0) return workingLine;

  // 4. Unwrap nested bold (**outer **inner** outer**) where an inner opener is preceded by whitespace
  //    and followed by non-whitespace, so **inner** stays highlighted cleanly instead of inverting bold
  let unwrappedNested = true;
  while (unwrappedNested && tokens.length >= 4) {
    unwrappedNested = false;
    for (let k = 0; k + 3 < tokens.length; k += 2) {
      const t0 = tokens[k];
      const t1 = tokens[k + 1];
      const t2 = tokens[k + 2];
      const t3 = tokens[k + 3];

      const beforeT1 = t1.index > 0 ? workingLine[t1.index - 1] : '';
      const afterT1 = t1.index + t1.len < workingLine.length ? workingLine[t1.index + t1.len] : '';
      const beforeT2 = t2.index > 0 ? workingLine[t2.index - 1] : '';
      const beforeT3 = t3.index > 0 ? workingLine[t3.index - 1] : '';

      if (/\s/.test(beforeT1) && /\S/.test(afterT1) && /\S/.test(beforeT2) && /\S/.test(beforeT3)) {
        // Remove outer t3 first (higher index), then outer t0
        workingLine =
          workingLine.slice(0, t3.index) +
          workingLine.slice(t3.index + t3.len);
        workingLine =
          workingLine.slice(0, t0.index) +
          workingLine.slice(t0.index + t0.len);
        tokens = findDelimiterTokens(workingLine);
        unwrappedNested = true;
        break;
      }
    }
  }

  // 5. If there is an odd number of ** / *** tokens on a completed line, remove the stray one first
  if (tokens.length % 2 === 1) {
    if (isStreamingLastLine) {
      // While streaming the final line, keep the trailing opener untouched in case its closer is arriving
      tokens = tokens.slice(0, -1);
    } else if (tokens.length === 1) {
      const stray = tokens[0];
      return workingLine.slice(0, stray.index) + workingLine.slice(stray.index + stray.len);
    } else {
      // Find if an odd-indexed token was actually a stray opener (preceded by whitespace)
      let strayPos = -1;
      for (let k = 0; k + 1 < tokens.length; k += 2) {
        const candidateCloser = tokens[k + 1];
        const charBeforeCandidate = candidateCloser.index > 0 ? workingLine[candidateCloser.index - 1] : '';
        if (/\s/.test(charBeforeCandidate)) {
          strayPos = k + 1;
          break;
        }
      }
      if (strayPos === -1) {
        strayPos = tokens.length - 1;
      }
      const stray = tokens[strayPos];
      workingLine = workingLine.slice(0, stray.index) + workingLine.slice(stray.index + stray.len);
      tokens = findDelimiterTokens(workingLine);
    }
  }

  // 6. Build pair edits from left to right (trim inner spaces + fix CommonMark CJK/punctuation flanking)
  type Edit = { start: number; end: number; replacement: string };
  const edits: Edit[] = [];

  for (let k = 0; k + 1 < tokens.length; k += 2) {
    const openTok = tokens[k];
    const closeTok = tokens[k + 1];
    const delim = '*'.repeat(Math.min(openTok.len, closeTok.len));
    const inner = workingLine.slice(openTok.index + openTok.len, closeTok.index);

    if (inner.trim().length === 0) {
      edits.push({
        start: openTok.index,
        end: closeTok.index + closeTok.len,
        replacement: inner,
      });
      continue;
    }

    const leadingSpaceMatch = inner.match(/^(\s+)/);
    const trailingSpaceMatch = inner.match(/(\s+)$/);
    const leadingSpace = leadingSpaceMatch ? leadingSpaceMatch[1] : '';
    const trailingSpace = trailingSpaceMatch ? trailingSpaceMatch[1] : '';
    const trimmedInner = inner.trim();

    const charBefore =
      leadingSpace.length > 0
        ? leadingSpace[leadingSpace.length - 1]
        : openTok.index > 0
        ? workingLine[openTok.index - 1]
        : '';
    const charAfter =
      trailingSpace.length > 0
        ? trailingSpace[0]
        : closeTok.index + closeTok.len < workingLine.length
        ? workingLine[closeTok.index + closeTok.len]
        : '';

    const firstChar = trimmedInner[0];
    const lastChar = trimmedInner[trimmedInner.length - 1];

    const prefix = isWordOrCjk(charBefore) && isPunctOrSymbol(firstChar) ? HAIR_SPACE : '';
    const suffix = isPunctOrSymbol(lastChar) && isWordOrCjk(charAfter) ? HAIR_SPACE : '';

    edits.push({
      start: openTok.index,
      end: closeTok.index + closeTok.len,
      replacement: `${leadingSpace}${prefix}${delim}${trimmedInner}${delim}${suffix}${trailingSpace}`,
    });
  }

  edits.sort((a, b) => a.start - b.start);

  let result = '';
  let cursor = 0;
  for (const edit of edits) {
    if (edit.start < cursor) continue;
    result += workingLine.slice(cursor, edit.start) + edit.replacement;
    cursor = edit.end;
  }
  result += workingLine.slice(cursor);

  return result;
}

/**
 * Normalizes Korean/English Markdown so CommonMark reliably parses bold (**...**)
 * even when punctuation inside bold is immediately followed by Korean particles
 * (e.g., **"I went."**는), when LLMs put **bold** inside backticks or indented blocks,
 * or when an LLM emits nested or unbalanced ** markers.
 */
export function normalizeKoreanMarkdown(markdown: string, isStreaming = false): string {
  if (!markdown) return '';

  // Unwrap plain fenced code blocks (no language tag) that contain **bold** markers,
  // since English writing feedback should never hide bold corrections inside code fences
  const cleaned = markdown.replace(/```[ \t]*\n([\s\S]*?)```/g, (match, content: string) => {
    return content.includes('**') ? content : match;
  });

  // Keep remaining genuine fenced code blocks untouched
  const parts = cleaned.split(/(```[\s\S]*?```)/g);
  return parts
    .map((part, partIdx) => {
      if (partIdx % 2 === 1) return part;
      const lines = part.split('\n');
      const isLastPart = partIdx === parts.length - 1;
      return lines
        .map((line, lineIdx) =>
          normalizeLineBold(line, isStreaming && isLastPart && lineIdx === lines.length - 1)
        )
        .join('\n');
    })
    .join('');
}

/**
 * Remark plugin that strips the temporary hair space inserted by normalizeKoreanMarkdown
 * after CommonMark has finished parsing emphasis nodes.
 */
export function remarkStripHairSpace() {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const walk = (node: any) => {
    if (!node) return;
    if (node.type === 'text' && typeof node.value === 'string' && node.value.includes(HAIR_SPACE)) {
      node.value = node.value.replaceAll(HAIR_SPACE, '');
    }
    if (Array.isArray(node.children)) {
      for (const child of node.children) {
        walk(child);
      }
    }
  };

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return (tree: any) => {
    walk(tree);
  };
}
