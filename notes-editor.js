/* Lightweight zero-dependency Markdown Viewer & Notepad */
(function () {
  "use strict";

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function safeUrl(raw) {
    const u = String(raw || "").trim();
    if (/^(https?:\/\/|mailto:|#)/i.test(u)) return u;
    return "#";
  }

  function renderInline(raw) {
    // Extract inline code spans first so markdown inside code is untouched
    const codeTokens = [];
    let s = String(raw || "").replace(/`([^`]+)`/g, (_m, code) => {
      const idx = codeTokens.length;
      codeTokens.push(`<code class="md-inline-code">${esc(code)}</code>`);
      return `\u0000CODE${idx}\u0000`;
    });

    // Escape remaining HTML safely
    s = esc(s);

    // Allow safe <u>...</u> underline tags (matching toolbar U button)
    s = s.replace(/&lt;u&gt;([\s\S]*?)&lt;\/u&gt;/gi, "<u>$1</u>");

    // Links: [text](url)
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label, url) => {
      const href = safeUrl(url.replace(/&amp;/g, "&"));
      return `<a class="md-link" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    });

    // Bold+Italic, Bold, Italic, Strikethrough
    s = s.replace(/\*\*\*([^*]+)\*\*\*/g, "<strong><em>$1</em></strong>");
    s = s.replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    s = s.replace(/__([^_\n]+)__/g, "<strong>$1</strong>");
    s = s.replace(/(^|[^\*])\*([^*\n]+)\*(?!\*)/g, "$1<em>$2</em>");
    s = s.replace(/~~([^~\n]+)~~/g, "<del>$1</del>");

    // Restore code tokens
    s = s.replace(/\u0000CODE(\d+)\u0000/g, (_m, i) => codeTokens[Number(i)] || "");
    return s;
  }

  function parseBlocks(text) {
    const lines = String(text == null ? "" : text).split("\n");
    const blocks = [];
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const startLine = i + 1;

      // Fenced code block
      if (/^```/.test(line)) {
        const buf = [line];
        i++;
        while (i < lines.length) {
          buf.push(lines[i]);
          if (/^```\s*$/.test(lines[i])) {
            i++;
            break;
          }
          i++;
        }
        blocks.push({ kind: "code", raw: buf.join("\n"), startLine, lineCount: buf.length });
        continue;
      }

      // Pipe table (header + separator row)
      if (
        line.includes("|") &&
        i + 1 < lines.length &&
        /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(lines[i + 1])
      ) {
        const buf = [line, lines[i + 1]];
        i += 2;
        while (i < lines.length && lines[i].includes("|") && lines[i].trim() !== "") {
          buf.push(lines[i]);
          i++;
        }
        blocks.push({ kind: "table", raw: buf.join("\n"), startLine, lineCount: buf.length });
        continue;
      }

      blocks.push({ kind: "line", raw: line, startLine, lineCount: 1 });
      i++;
    }

    if (blocks.length === 0) {
      blocks.push({ kind: "line", raw: "", startLine: 1, lineCount: 1 });
    }
    return blocks;
  }

  function renderTableHtml(raw) {
    const rows = raw.split("\n").map((r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()));
    if (rows.length < 2) return esc(raw);
    const header = rows[0];
    const body = rows.slice(2);
    return `<div class="md-table-wrap"><table class="md-table"><thead><tr>${header
      .map((c) => `<th>${renderInline(c)}</th>`)
      .join("")}</tr></thead><tbody>${body
      .map((r) => `<tr>${header.map((_h, ci) => `<td>${renderInline(r[ci] || "")}</td>`).join("")}</tr>`)
      .join("")}</tbody></table></div>`;
  }

  function renderBlockHtml(block, blockIdx) {
    const raw = block.raw;

    if (block.kind === "code") {
      const lines = raw.split("\n");
      const lang = lines[0].replace(/^```/, "").trim();
      const closing = lines.length > 1 && /^```\s*$/.test(lines[lines.length - 1]);
      const body = lines.slice(1, closing ? -1 : undefined).join("\n");
      return `<pre class="md-codeblock">${
        lang ? `<span class="md-code-lang">${esc(lang)}</span>` : ""
      }<code>${esc(body)}</code></pre>`;
    }

    if (block.kind === "table") {
      return renderTableHtml(raw);
    }

    if (raw === "") {
      return `<div class="md-empty">&nbsp;</div>`;
    }

    if (/^\s*(?:---+|___+|\*\*\*+)\s*$/.test(raw)) {
      return `<hr class="md-hr">`;
    }

    const hMatch = raw.match(/^(#{1,3})\s+(.*)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      return `<div class="md-h md-h${lvl}">${renderInline(hMatch[2]) || "&nbsp;"}</div>`;
    }

    const taskMatch = raw.match(/^(\s*)[-*]\s+\[([ xX])\]\s*(.*)$/);
    if (taskMatch) {
      const indentPx = Math.min(4, Math.floor(taskMatch[1].length / 2)) * 20;
      const checked = taskMatch[2].toLowerCase() === "x";
      return `<div class="md-task ${checked ? "is-done" : ""}" style="padding-left:${indentPx}px">
        <button type="button" class="md-checkbox ${checked ? "checked" : ""}" data-md-check="${blockIdx}" aria-pressed="${checked}" aria-label="${checked ? "Uncheck task" : "Check task"}">${
          checked ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : ""
        }</button>
        <span class="md-task-text">${renderInline(taskMatch[3]) || "&nbsp;"}</span>
      </div>`;
    }

    const ulMatch = raw.match(/^(\s*)[-*]\s+(.*)$/);
    if (ulMatch) {
      const indentPx = Math.min(4, Math.floor(ulMatch[1].length / 2)) * 20;
      return `<div class="md-li md-ul" style="padding-left:${indentPx}px"><span class="md-bullet">•</span><span class="md-li-text">${renderInline(ulMatch[2])}</span></div>`;
    }

    const olMatch = raw.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (olMatch) {
      const indentPx = Math.min(4, Math.floor(olMatch[1].length / 2)) * 20;
      return `<div class="md-li md-ol" style="padding-left:${indentPx}px"><span class="md-ol-num">${esc(olMatch[2])}.</span><span class="md-li-text">${renderInline(olMatch[3])}</span></div>`;
    }

    const bqMatch = raw.match(/^>\s?(.*)$/);
    if (bqMatch) {
      return `<div class="md-quote">${renderInline(bqMatch[1]) || "&nbsp;"}</div>`;
    }

    return `<div class="md-p">${renderInline(raw)}</div>`;
  }

  function renderMarkdown(text) {
    const blocks = parseBlocks(text);
    return blocks.map((b, idx) => renderBlockHtml(b, idx)).join("");
  }

  function toggleTaskAtBlock(text, blockIdx) {
    const blocks = parseBlocks(text);
    const b = blocks[blockIdx];
    if (!b || b.kind !== "line") return text;
    const next = b.raw.replace(/^(\s*[-*]\s+\[)([ xX])(\])/, (_m, p1, ch, p3) =>
      `${p1}${ch.toLowerCase() === "x" ? " " : "x"}${p3}`
    );
    if (next === b.raw) return text;
    b.raw = next;
    return blocks.map((blk) => blk.raw).join("\n");
  }

  function countWords(txt) {
    const cleaned = String(txt || "")
      .replace(/^\s*[-*]\s+\[[ xX]\]\s*/gm, "")
      .replace(/^\s*(?:[-*]|\d+\.|#{1,3}|>)\s+/gm, "")
      .replace(/```[^\n]*\n?/g, "")
      .trim();
    return cleaned ? cleaned.split(/\s+/).length : 0;
  }

  function getLineCol(text, pos) {
    const before = text.slice(0, Math.max(0, pos));
    const parts = before.split("\n");
    return { ln: parts.length, col: parts[parts.length - 1].length + 1 };
  }

  function detectHeadingLevel(line) {
    const m = String(line || "").match(/^(#{1,3})\s+/);
    return m ? m[1].length : 0;
  }

  function getActiveLineBounds(val, pos) {
    const p = Math.max(0, Math.min(val.length, pos));
    const start = p === 0 ? 0 : val.lastIndexOf("\n", p - 1) + 1;
    let end = val.indexOf("\n", p);
    if (end === -1) end = val.length;
    return { start, end, line: val.slice(start, end) };
  }

  function getSelectedLineRange(val, selStart, selEnd) {
    const s = Math.max(0, Math.min(val.length, selStart));
    const e = Math.max(s, Math.min(val.length, selEnd));
    const start = s === 0 ? 0 : val.lastIndexOf("\n", s - 1) + 1;
    const effEnd = e > s && val[e - 1] === "\n" ? e - 1 : e;
    let end = val.indexOf("\n", Math.max(start, effEnd));
    if (end === -1) end = val.length;
    return { start, end, slice: val.slice(start, end) };
  }

  function applyTextareaEdit(ta, nextValue, selStart, selEnd) {
    ta.focus();
    if (ta.value !== nextValue) {
      let usedExec = false;
      try {
        ta.setSelectionRange(0, ta.value.length);
        usedExec = document.execCommand("insertText", false, nextValue);
      } catch (_err) {
        usedExec = false;
      }
      if (!usedExec || ta.value !== nextValue) {
        ta.value = nextValue;
        ta.dispatchEvent(new Event("input", { bubbles: true }));
      }
    }
    const maxLen = ta.value.length;
    ta.setSelectionRange(
      Math.max(0, Math.min(maxLen, selStart)),
      Math.max(0, Math.min(maxLen, selEnd))
    );
    ta.dispatchEvent(new Event("keyup"));
  }

  function toggleHeadingPrefix(ta, level) {
    const prefix = "#".repeat(level) + " ";
    const val = ta.value;
    const collapsed = ta.selectionStart === ta.selectionEnd;
    const { start, end, slice } = getSelectedLineRange(val, ta.selectionStart, ta.selectionEnd);
    const lines = slice.split("\n");
    const targets = [];
    lines.forEach((line, i) => {
      if (line.trim() !== "") targets.push(i);
    });
    if (targets.length === 0) targets.push(0);

    const allHave = targets.every((i) => lines[i].startsWith(prefix));
    targets.forEach((i) => {
      if (allHave) {
        lines[i] = lines[i].slice(prefix.length);
      } else if (/^#{1,3}\s+/.test(lines[i])) {
        lines[i] = lines[i].replace(/^#{1,3}\s+/, prefix);
      } else {
        lines[i] = prefix + lines[i];
      }
    });

    const nextSlice = lines.join("\n");
    const nextVal = val.slice(0, start) + nextSlice + val.slice(end);
    if (collapsed && lines.length === 1) {
      const nextPos = Math.max(start, ta.selectionEnd + (nextSlice.length - slice.length));
      applyTextareaEdit(ta, nextVal, nextPos, nextPos);
    } else {
      applyTextareaEdit(ta, nextVal, start, start + nextSlice.length);
    }
  }

  const OTHER_BLOCK_PREFIX_RE = /^(\s*)([-*]\s+\[[ xX]\]\s+|[-*]\s+|\d+\.\s+|>\s?)/;

  function toggleListPrefix(ta, kind) {
    const val = ta.value;
    const collapsed = ta.selectionStart === ta.selectionEnd;
    const { start, end, slice } = getSelectedLineRange(val, ta.selectionStart, ta.selectionEnd);
    const lines = slice.split("\n");
    const targets = [];
    lines.forEach((line, i) => {
      if (line.trim() !== "") targets.push(i);
    });
    if (targets.length === 0) targets.push(0);

    const matchRe =
      kind === "ul"
        ? /^(\s*)[-*]\s+(?!\[[ xX]\]\s)/
        : kind === "ol"
        ? /^(\s*)\d+\.\s+/
        : kind === "task"
        ? /^(\s*)[-*]\s+\[[ xX]\]\s+/
        : /^(\s*)>\s?/;

    const allHave = targets.every((i) => matchRe.test(lines[i]));
    let num = 1;
    targets.forEach((i) => {
      const line = lines[i];
      if (allHave) {
        lines[i] = line.replace(matchRe, "$1");
      } else {
        const prefix =
          kind === "ul" ? "- " : kind === "ol" ? `${num++}. ` : kind === "task" ? "- [ ] " : "> ";
        if (OTHER_BLOCK_PREFIX_RE.test(line)) {
          lines[i] = line.replace(OTHER_BLOCK_PREFIX_RE, `$1${prefix}`);
        } else {
          const indent = (line.match(/^(\s*)/) || ["", ""])[1];
          lines[i] = indent + prefix + line.slice(indent.length);
        }
      }
    });

    const nextSlice = lines.join("\n");
    const nextVal = val.slice(0, start) + nextSlice + val.slice(end);
    if (collapsed && lines.length === 1) {
      const nextPos = Math.max(start, ta.selectionEnd + (nextSlice.length - slice.length));
      applyTextareaEdit(ta, nextVal, nextPos, nextPos);
    } else {
      applyTextareaEdit(ta, nextVal, start, start + nextSlice.length);
    }
  }

  function isInlineWrapped(str, before, after) {
    if (str.length < before.length + after.length) return false;
    if (!str.startsWith(before) || !str.endsWith(after)) return false;
    if (before === "*" && after === "*") {
      const multiStart = str.startsWith("**") && !str.startsWith("***");
      const multiEnd = str.endsWith("**") && !str.endsWith("***");
      if (multiStart || multiEnd) return false;
    }
    return true;
  }

  const INLINE_LINE_PREFIX_RE = /^(\s*(?:#{1,3}\s+|[-*]\s+\[[ xX]\]\s+|[-*]\s+|\d+\.\s+|>\s?)?)(.*)$/;

  function wrapSelection(ta, before, after, placeholder) {
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    const val = ta.value;
    const selected = val.slice(s, e);

    // Multi-line selection (e.g. Cmd/Ctrl+A or drag across rows): wrap/unwrap per line
    if (selected.includes("\n")) {
      const range = getSelectedLineRange(val, s, e);
      const lines = range.slice.split("\n");
      const parts = lines.map((line) => {
        const m = line.match(INLINE_LINE_PREFIX_RE);
        return { prefix: m[1], body: m[2] };
      });
      const targets = [];
      parts.forEach((pt, i) => {
        if (pt.body.trim() !== "") targets.push(i);
      });
      if (targets.length === 0) return;

      const allWrapped = targets.every((i) => isInlineWrapped(parts[i].body, before, after));
      targets.forEach((i) => {
        const b = parts[i].body;
        if (allWrapped) {
          parts[i].body = b.slice(before.length, b.length - after.length);
        } else if (!isInlineWrapped(b, before, after)) {
          parts[i].body = before + b + after;
        }
      });

      const nextSlice = parts.map((pt) => pt.prefix + pt.body).join("\n");
      const nextVal = val.slice(0, range.start) + nextSlice + val.slice(range.end);
      applyTextareaEdit(ta, nextVal, range.start, range.start + nextSlice.length);
      return;
    }

    // Single-line selection or collapsed cursor
    if (isInlineWrapped(selected, before, after)) {
      const inner = selected.slice(before.length, selected.length - after.length);
      applyTextareaEdit(ta, val.slice(0, s) + inner + val.slice(e), s, s + inner.length);
      return;
    }
    const leftMatch = val.slice(Math.max(0, s - before.length), s) === before;
    const rightMatch = val.slice(e, e + after.length) === after;
    const isItalicTrap =
      before === "*" &&
      after === "*" &&
      val.slice(Math.max(0, s - 2), s) === "**" &&
      val.slice(Math.max(0, s - 3), s) !== "***" &&
      val.slice(e, e + 2) === "**" &&
      val.slice(e, e + 3) !== "***";
    if (leftMatch && rightMatch && !isItalicTrap) {
      const nextVal = val.slice(0, s - before.length) + selected + val.slice(e + after.length);
      applyTextareaEdit(ta, nextVal, s - before.length, e - before.length);
      return;
    }
    const inner = selected || placeholder;
    const insert = before + inner + after;
    const nextVal = val.slice(0, s) + insert + val.slice(e);
    applyTextareaEdit(ta, nextVal, s + before.length, s + before.length + inner.length);
  }

  function indentSelection(ta, outdent) {
    const val = ta.value;
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    const { start, end, slice } = getSelectedLineRange(val, s, e);
    const lines = slice.split("\n");
    let firstDelta = 0;
    let totalDelta = 0;
    const nextLines = lines.map((line, idx) => {
      if (outdent) {
        if (line.startsWith("  ")) {
          if (idx === 0) firstDelta = -2;
          totalDelta -= 2;
          return line.slice(2);
        }
        if (line.startsWith(" ")) {
          if (idx === 0) firstDelta = -1;
          totalDelta -= 1;
          return line.slice(1);
        }
        return line;
      }
      if (idx === 0) firstDelta = 2;
      totalDelta += 2;
      return "  " + line;
    });
    const nextSlice = nextLines.join("\n");
    if (nextSlice === slice) return;
    const nextVal = val.slice(0, start) + nextSlice + val.slice(end);
    if (s === e) {
      const nextPos = Math.max(start, s + firstDelta);
      applyTextareaEdit(ta, nextVal, nextPos, nextPos);
    } else {
      applyTextareaEdit(ta, nextVal, Math.max(start, s + firstDelta), Math.max(start, e + totalDelta));
    }
  }

  function computeListContinuation(line) {
    const taskM = line.match(/^(\s*)([-*]\s+\[[ xX]\]\s+)(.*)$/);
    if (taskM) {
      if (taskM[3].trim() === "") return { clear: true };
      return { prefix: `${taskM[1]}- [ ] ` };
    }
    const ulM = line.match(/^(\s*)([-*]\s+)(.*)$/);
    if (ulM) {
      if (ulM[3].trim() === "") return { clear: true };
      return { prefix: `${ulM[1]}- ` };
    }
    const olM = line.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (olM) {
      if (olM[3].trim() === "") return { clear: true };
      return { prefix: `${olM[1]}${Number(olM[2]) + 1}. ` };
    }
    const bqM = line.match(/^(\s*>\s?)(.*)$/);
    if (bqM) {
      if (bqM[2].trim() === "") return { clear: true };
      return { prefix: `${bqM[1]}` };
    }
    return null;
  }

  function mount(container, opts) {
    let rawText = String(opts.value || "");
    let fontSize = Number(opts.fontSize) || 15;
    let previewMode = false;
    let activeTextarea = null;
    let destroyed = false;
    let resizeObserver = null;

    container.innerHTML = `
      <div class="md-notepad">
        <div class="md-toolbar" role="toolbar" aria-label="Markdown formatting">
          <div class="md-tb-group">
            <button type="button" class="md-tb-btn" data-cmd="h1" title="Heading 1">H1</button>
            <button type="button" class="md-tb-btn" data-cmd="h2" title="Heading 2">H2</button>
            <button type="button" class="md-tb-btn" data-cmd="h3" title="Heading 3">H3</button>
          </div>
          <span class="md-tb-sep"></span>
          <div class="md-tb-group">
            <button type="button" class="md-tb-btn" data-cmd="bold" title="Bold (Ctrl/Cmd+B)"><b>B</b></button>
            <button type="button" class="md-tb-btn" data-cmd="italic" title="Italic (Ctrl/Cmd+I)"><i>I</i></button>
            <button type="button" class="md-tb-btn" data-cmd="strike" title="Strikethrough"><s>S</s></button>
            <button type="button" class="md-tb-btn" data-cmd="underline" title="Underline"><u>U</u></button>
            <button type="button" class="md-tb-btn md-mono-btn" data-cmd="code" title="Inline code">&lt;/&gt;</button>
            <button type="button" class="md-tb-btn" data-cmd="codeblock" title="Code block">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><polyline points="9 10 7 12 9 14"/><polyline points="15 10 17 12 15 14"/></svg>
            </button>
          </div>
          <span class="md-tb-sep"></span>
          <div class="md-tb-group">
            <button type="button" class="md-tb-btn" data-cmd="ul" title="Bullet list">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>
            </button>
            <button type="button" class="md-tb-btn" data-cmd="ol" title="Numbered list">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="10" y1="6" x2="21" y2="6"/><line x1="10" y1="12" x2="21" y2="12"/><line x1="10" y1="18" x2="21" y2="18"/><path d="M4 6h1v4"/><path d="M4 10h2"/><path d="M6 18H4c0-1 2-2 2-3s-1-1.5-2-1"/></svg>
            </button>
            <button type="button" class="md-tb-btn" data-cmd="task" title="Checklist item">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 11 12 14 22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
            </button>
            <button type="button" class="md-tb-btn" data-cmd="quote" title="Blockquote">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21c3 0 7-1 7-8V5H4v7h3c0 2-1 3-4 4z"/><path d="M14 21c3 0 7-1 7-8V5h-6v7h3c0 2-1 3-4 4z"/></svg>
            </button>
          </div>
          <span class="md-tb-sep"></span>
          <div class="md-tb-group">
            <button type="button" class="md-tb-btn" data-cmd="link" title="Insert link (Ctrl/Cmd+K)">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>
            </button>
            <button type="button" class="md-tb-btn" data-cmd="table" title="Insert table">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
            </button>
            <button type="button" class="md-tb-btn" data-cmd="hr" title="Horizontal rule">—</button>
          </div>
          <span class="md-tb-sep"></span>
          <div class="md-tb-group md-font-group">
            <button type="button" class="md-tb-btn" data-cmd="font-dec" title="Decrease font size">−</button>
            <span class="md-font-val">${fontSize}</span>
            <button type="button" class="md-tb-btn" data-cmd="font-inc" title="Increase font size">+</button>
          </div>
          <div class="md-tb-right">
            <button type="button" class="md-tb-btn md-mode-btn" data-cmd="toggle-preview" title="Preview rendered Markdown" aria-pressed="false">#</button>
          </div>
        </div>
        <div class="md-body" style="--md-font-size:${fontSize}px"></div>
        <div class="md-statusbar">
          <div class="md-status-left">
            <span class="md-status-words">0 words</span>
            <span class="md-status-chars">0 characters</span>
            <span class="md-status-pos">Ln 1, Col 1</span>
          </div>
          <div class="md-status-right">
            <span class="md-status-save">Auto-saved locally</span>
          </div>
        </div>
      </div>
    `;

    const root = container.querySelector(".md-notepad");
    const toolbar = root.querySelector(".md-toolbar");
    const bodyEl = root.querySelector(".md-body");
    const fontValEl = root.querySelector(".md-font-val");
    const previewBtn = root.querySelector("[data-cmd='toggle-preview']");
    const wordsEl = root.querySelector(".md-status-words");
    const charsEl = root.querySelector(".md-status-chars");
    const posEl = root.querySelector(".md-status-pos");
    const saveEl = root.querySelector(".md-status-save");

    function disconnectObserver() {
      if (resizeObserver) {
        resizeObserver.disconnect();
        resizeObserver = null;
      }
    }

    function updateToolbarHeadingHighlight(lineText) {
      const lvl = detectHeadingLevel(lineText);
      toolbar.querySelectorAll("[data-cmd='h1'],[data-cmd='h2'],[data-cmd='h3']").forEach((btn) => {
        btn.classList.toggle("active", !previewMode && btn.dataset.cmd === `h${lvl}`);
      });
    }

    function updateStats(ln, col, lineText) {
      const w = countWords(rawText);
      wordsEl.textContent = `${w} ${w === 1 ? "word" : "words"}`;
      charsEl.textContent = `${rawText.length} ${rawText.length === 1 ? "character" : "characters"}`;
      posEl.textContent = previewMode ? "Preview" : `Ln ${ln || 1}, Col ${col || 1}`;
      updateToolbarHeadingHighlight(lineText || "");
    }

    function setSaveStatus(label, isSaving) {
      saveEl.textContent = label;
      saveEl.classList.toggle("saving", Boolean(isSaving));
    }

    function renderPreviewPane() {
      disconnectObserver();
      activeTextarea = null;
      previewBtn.classList.add("active");
      previewBtn.setAttribute("aria-pressed", "true");
      previewBtn.title = "Back to Markdown editor";
      bodyEl.innerHTML = `<div class="md-preview-inline">${
        rawText.trim()
          ? renderMarkdown(rawText)
          : `<div class="md-empty-msg">Nothing to preview yet — click # to write notes.</div>`
      }</div>`;
      updateStats(1, 1, "");
    }

    function renderEditorPane(focusPos) {
      disconnectObserver();
      previewBtn.classList.remove("active");
      previewBtn.setAttribute("aria-pressed", "false");
      previewBtn.title = "Preview rendered Markdown";
      bodyEl.innerHTML = `
        <div class="md-editor-wrap">
          <div class="md-editor-gutter" aria-hidden="true"></div>
          <div class="md-editor-area">
            <div class="md-editor-active-line" aria-hidden="true"></div>
            <div class="md-line-mirror" aria-hidden="true"></div>
            <textarea class="md-textarea" spellcheck="true" placeholder="Write Markdown notes here… (# heading, **bold**, - [ ] checklist, \`\`\`code\`\`\`)"></textarea>
          </div>
        </div>
      `;
      const gutter = bodyEl.querySelector(".md-editor-gutter");
      const activeBand = bodyEl.querySelector(".md-editor-active-line");
      const mirror = bodyEl.querySelector(".md-line-mirror");
      const ta = bodyEl.querySelector(".md-textarea");
      activeTextarea = ta;
      ta.value = rawText;

      let lastMeasureKey = "";
      let lineHeights = [];
      let lineTops = [];
      const padTop = 14;

      const measureLines = (force) => {
        const w = mirror.clientWidth;
        const key = `${fontSize}|${w}|${ta.value}`;
        if (!force && key === lastMeasureKey && lineHeights.length > 0) return;
        lastMeasureKey = key;

        const lines = ta.value.split("\n");
        const frag = document.createDocumentFragment();
        for (let i = 0; i < lines.length; i++) {
          const d = document.createElement("div");
          d.textContent = lines[i] === "" ? "\u200b" : lines[i];
          frag.appendChild(d);
        }
        mirror.innerHTML = "";
        mirror.appendChild(frag);

        const lh = parseFloat(getComputedStyle(ta).lineHeight) || fontSize * 1.65;
        lineHeights = new Array(lines.length);
        lineTops = new Array(lines.length);
        let y = 0;
        const kids = mirror.children;
        for (let i = 0; i < kids.length; i++) {
          const h = Math.max(lh, kids[i].getBoundingClientRect().height);
          lineTops[i] = y;
          lineHeights[i] = h;
          y += h;
        }

        // Grow textarea naturally so the entire right sidebar scrolls (no inner scroll)
        ta.style.height = "0px";
        ta.style.height = Math.max(280, y + padTop + 36, ta.scrollHeight) + "px";
      };

      const syncEditorUi = (forceMeasure) => {
        if (destroyed || ta !== activeTextarea) return;
        measureLines(forceMeasure);
        const selPos = ta.selectionDirection === "backward" ? ta.selectionStart : ta.selectionEnd;
        const { ln, col } = getLineCol(ta.value, selPos);
        const { line } = getActiveLineBounds(ta.value, selPos);
        const lh = parseFloat(getComputedStyle(ta).lineHeight) || fontSize * 1.65;

        const gHtml = lineHeights
          .map(
            (h, idx) =>
              `<div class="md-gnum ${idx + 1 === ln ? "active" : ""}" style="height:${h}px;line-height:${lh}px">${idx + 1}</div>`
          )
          .join("");
        gutter.innerHTML = gHtml;

        const bandTop = padTop + (lineTops[ln - 1] || 0);
        const bandH = lineHeights[ln - 1] || lh;
        activeBand.style.top = `${bandTop}px`;
        activeBand.style.height = `${bandH}px`;

        updateStats(ln, col, line);
      };

      ta.addEventListener("input", () => {
        rawText = ta.value;
        syncEditorUi(false);
        if (opts.onChange) opts.onChange(rawText);
      });
      ["click", "keyup", "select", "focus"].forEach((ev) =>
        ta.addEventListener(ev, () => syncEditorUi(false))
      );

      ta.addEventListener("keydown", (e) => {
        const mod = e.metaKey || e.ctrlKey;
        if (mod && e.key.toLowerCase() === "b") {
          e.preventDefault();
          wrapSelection(ta, "**", "**", "bold text");
          return;
        }
        if (mod && e.key.toLowerCase() === "i") {
          e.preventDefault();
          wrapSelection(ta, "*", "*", "italic text");
          return;
        }
        if (mod && e.key.toLowerCase() === "k") {
          e.preventDefault();
          wrapSelection(ta, "[", "](https://)", "link text");
          return;
        }
        if (e.key === "Tab") {
          e.preventDefault();
          indentSelection(ta, e.shiftKey);
          return;
        }
        if (e.key === "Enter" && !e.shiftKey && !mod) {
          const val = ta.value;
          const { start, end, line } = getActiveLineBounds(val, ta.selectionStart);
          // Only auto-continue when cursor is collapsed (not replacing a selection)
          if (ta.selectionStart !== ta.selectionEnd) return;
          const cont = computeListContinuation(line);
          if (!cont) return;
          e.preventDefault();
          if (cont.clear) {
            applyTextareaEdit(ta, val.slice(0, start) + val.slice(end), start, start);
          } else {
            const s = ta.selectionStart;
            const nextVal = val.slice(0, s) + "\n" + cont.prefix + val.slice(s);
            const nextPos = s + 1 + cont.prefix.length;
            applyTextareaEdit(ta, nextVal, nextPos, nextPos);
          }
        }
      });

      if (typeof ResizeObserver === "function") {
        resizeObserver = new ResizeObserver(() => syncEditorUi(true));
        resizeObserver.observe(mirror);
      }

      syncEditorUi(true);
      if (typeof focusPos === "number") {
        ta.focus();
        const clamped = Math.max(0, Math.min(ta.value.length, focusPos));
        ta.setSelectionRange(clamped, clamped);
        syncEditorUi(false);
      }
    }

    bodyEl.addEventListener("click", (e) => {
      if (!previewMode) return;
      const checkBtn = e.target.closest("[data-md-check]");
      if (!checkBtn) return;
      e.stopPropagation();
      const next = toggleTaskAtBlock(rawText, Number(checkBtn.dataset.mdCheck));
      if (next !== rawText) {
        rawText = next;
        renderPreviewPane();
        if (opts.onChange) opts.onChange(rawText);
      }
    });

    toolbar.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) e.preventDefault();
    });

    toolbar.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cmd]");
      if (!btn) return;
      const cmd = btn.dataset.cmd;

      if (cmd === "font-inc" || cmd === "font-dec") {
        fontSize = Math.max(12, Math.min(22, fontSize + (cmd === "font-inc" ? 1 : -1)));
        fontValEl.textContent = String(fontSize);
        bodyEl.style.setProperty("--md-font-size", `${fontSize}px`);
        if (opts.onFontSizeChange) opts.onFontSizeChange(fontSize);
        if (!previewMode && activeTextarea) {
          activeTextarea.dispatchEvent(new Event("keyup"));
        }
        return;
      }

      if (cmd === "toggle-preview") {
        previewMode = !previewMode;
        if (previewMode) renderPreviewPane();
        else renderEditorPane(rawText.length);
        return;
      }

      // If user clicks a formatting button while in inline preview, switch back to editor
      if (previewMode) {
        previewMode = false;
        renderEditorPane(rawText.length);
      }

      const ta = activeTextarea;
      if (!ta) return;

      if (cmd === "h1") toggleHeadingPrefix(ta, 1);
      else if (cmd === "h2") toggleHeadingPrefix(ta, 2);
      else if (cmd === "h3") toggleHeadingPrefix(ta, 3);
      else if (cmd === "bold") wrapSelection(ta, "**", "**", "bold text");
      else if (cmd === "italic") wrapSelection(ta, "*", "*", "italic text");
      else if (cmd === "strike") wrapSelection(ta, "~~", "~~", "strikethrough");
      else if (cmd === "underline") wrapSelection(ta, "<u>", "</u>", "underlined");
      else if (cmd === "code") wrapSelection(ta, "`", "`", "code");
      else if (cmd === "codeblock") {
        const s = ta.selectionStart;
        const ePos = ta.selectionEnd;
        const val = ta.value;
        const sel = val.slice(s, ePos) || "// code here";
        const pre = s > 0 && val[s - 1] !== "\n" ? "\n" : "";
        const post = ePos < val.length && val[ePos] !== "\n" ? "\n" : "";
        const snippet = `${pre}\`\`\`\n${sel}\n\`\`\`${post}`;
        const codeStart = s + pre.length + 4;
        applyTextareaEdit(ta, val.slice(0, s) + snippet + val.slice(ePos), codeStart, codeStart + sel.length);
      } else if (cmd === "ul") toggleListPrefix(ta, "ul");
      else if (cmd === "ol") toggleListPrefix(ta, "ol");
      else if (cmd === "task") toggleListPrefix(ta, "task");
      else if (cmd === "quote") toggleListPrefix(ta, "quote");
      else if (cmd === "link") wrapSelection(ta, "[", "](https://)", "link text");
      else if (cmd === "table") {
        const s = ta.selectionStart;
        const ePos = ta.selectionEnd;
        const val = ta.value;
        const pre = s > 0 && val[s - 1] !== "\n" ? "\n" : "";
        const post = ePos < val.length && val[ePos] !== "\n" ? "\n" : "";
        const tbl =
          `${pre}| Approach | Time | Space |\n| --- | --- | --- |\n| Brute force | O(n²) | O(1) |\n| Optimal | O(n) | O(n) |${post}`;
        applyTextareaEdit(ta, val.slice(0, s) + tbl + val.slice(ePos), s + pre.length, s + tbl.length - post.length);
      } else if (cmd === "hr") {
        const s = ta.selectionStart;
        const ePos = ta.selectionEnd;
        const val = ta.value;
        const pre = s > 0 && val[s - 1] !== "\n" ? "\n" : "";
        const post = ePos < val.length && val[ePos] !== "\n" ? "\n" : "";
        const insert = `${pre}---${post}`;
        applyTextareaEdit(ta, val.slice(0, s) + insert + val.slice(ePos), s + insert.length, s + insert.length);
      }
    });

    renderEditorPane();

    return {
      focus() {
        if (previewMode) {
          previewMode = false;
          renderEditorPane(rawText.length);
        } else if (activeTextarea) {
          activeTextarea.focus();
          const len = activeTextarea.value.length;
          activeTextarea.setSelectionRange(len, len);
          activeTextarea.dispatchEvent(new Event("keyup"));
        }
      },
      setValue(v) {
        rawText = String(v || "");
        if (previewMode) renderPreviewPane();
        else renderEditorPane(rawText.length);
      },
      getValue() {
        return activeTextarea ? activeTextarea.value : rawText;
      },
      setSaveStatus,
      destroy() {
        destroyed = true;
        disconnectObserver();
      },
    };
  }

  window.NotesEditor = { mount, renderMarkdown, toggleTaskAtBlock };
})();
