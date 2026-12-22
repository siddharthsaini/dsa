/* Lightweight zero-dependency Markdown Live-Preview & Raw Notepad */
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
    return `<table class="md-table"><thead><tr>${header
      .map((c) => `<th>${renderInline(c)}</th>`)
      .join("")}</tr></thead><tbody>${body
      .map((r) => `<tr>${header.map((_h, ci) => `<td>${renderInline(r[ci] || "")}</td>`).join("")}</tr>`)
      .join("")}</tbody></table>`;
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

    // Horizontal rule
    if (/^\s*(?:---+|___+|\*\*\*+)\s*$/.test(raw)) {
      return `<hr class="md-hr">`;
    }

    // Headings
    const hMatch = raw.match(/^(#{1,3})\s+(.*)$/);
    if (hMatch) {
      const lvl = hMatch[1].length;
      return `<div class="md-h md-h${lvl}">${renderInline(hMatch[2]) || "&nbsp;"}</div>`;
    }

    // Task checklist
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

    // Bullet list
    const ulMatch = raw.match(/^(\s*)[-*]\s+(.*)$/);
    if (ulMatch) {
      const indentPx = Math.min(4, Math.floor(ulMatch[1].length / 2)) * 20;
      return `<div class="md-li md-ul" style="padding-left:${indentPx}px"><span class="md-bullet">•</span><span class="md-li-text">${renderInline(ulMatch[2])}</span></div>`;
    }

    // Ordered list
    const olMatch = raw.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (olMatch) {
      const indentPx = Math.min(4, Math.floor(olMatch[1].length / 2)) * 20;
      return `<div class="md-li md-ol" style="padding-left:${indentPx}px"><span class="md-ol-num">${esc(olMatch[2])}.</span><span class="md-li-text">${renderInline(olMatch[3])}</span></div>`;
    }

    // Blockquote
    const bqMatch = raw.match(/^>\s?(.*)$/);
    if (bqMatch) {
      return `<div class="md-quote">${renderInline(bqMatch[1]) || "&nbsp;"}</div>`;
    }

    return `<div class="md-p">${renderInline(raw)}</div>`;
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

  function applyTextareaEdit(ta, nextValue, selStart, selEnd) {
    ta.focus();
    ta.value = nextValue;
    ta.setSelectionRange(selStart, selEnd);
    ta.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function getActiveLineBounds(val, pos) {
    const start = val.lastIndexOf("\n", Math.max(0, pos - 1)) + 1;
    let end = val.indexOf("\n", pos);
    if (end === -1) end = val.length;
    return { start, end, line: val.slice(start, end) };
  }

  function toggleLinePrefix(ta, prefix, replaceRegex) {
    const val = ta.value;
    const { start, end, line } = getActiveLineBounds(val, ta.selectionStart);
    let nextLine;
    if (line.startsWith(prefix)) {
      nextLine = line.slice(prefix.length);
    } else if (replaceRegex && replaceRegex.test(line)) {
      nextLine = line.replace(replaceRegex, prefix);
    } else {
      nextLine = prefix + line;
    }
    const delta = nextLine.length - line.length;
    const nextVal = val.slice(0, start) + nextLine + val.slice(end);
    const nextPos = Math.max(start, ta.selectionEnd + delta);
    applyTextareaEdit(ta, nextVal, nextPos, nextPos);
  }

  function wrapSelection(ta, before, after, placeholder) {
    const s = ta.selectionStart;
    const e = ta.selectionEnd;
    const val = ta.value;
    const selected = val.slice(s, e);
    if (
      selected.length >= before.length + after.length &&
      selected.startsWith(before) &&
      selected.endsWith(after)
    ) {
      const inner = selected.slice(before.length, selected.length - after.length);
      applyTextareaEdit(ta, val.slice(0, s) + inner + val.slice(e), s, s + inner.length);
      return;
    }
    if (
      val.slice(Math.max(0, s - before.length), s) === before &&
      val.slice(e, e + after.length) === after
    ) {
      const nextVal = val.slice(0, s - before.length) + selected + val.slice(e + after.length);
      applyTextareaEdit(ta, nextVal, s - before.length, e - before.length);
      return;
    }
    const inner = selected || placeholder;
    const insert = before + inner + after;
    const nextVal = val.slice(0, s) + insert + val.slice(e);
    applyTextareaEdit(ta, nextVal, s + before.length, s + before.length + inner.length);
  }

  function mount(container, opts) {
    let rawText = String(opts.value || "");
    let mode = opts.mode === "raw" ? "raw" : "live";
    let fontSize = Number(opts.fontSize) || 15;
    let activeBlockIdx = null;
    let activeTextarea = null;
    let isRendering = false;
    let renderToken = 0;
    let destroyed = false;

    const blocksFromRaw = () => parseBlocks(rawText);
    let blocks = blocksFromRaw();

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
            <span class="md-font-val" id="mdFontVal">${fontSize}</span>
            <button type="button" class="md-tb-btn" data-cmd="font-inc" title="Increase font size">+</button>
          </div>
          <div class="md-tb-right">
            <button type="button" class="md-tb-btn md-mode-btn" data-cmd="toggle-raw" title="Toggle Raw Markdown / Live Preview">#</button>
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
    const modeBtn = root.querySelector("[data-cmd='toggle-raw']");
    const wordsEl = root.querySelector(".md-status-words");
    const charsEl = root.querySelector(".md-status-chars");
    const posEl = root.querySelector(".md-status-pos");
    const saveEl = root.querySelector(".md-status-save");

    function updateToolbarHeadingHighlight(lineText) {
      const lvl = detectHeadingLevel(lineText);
      toolbar.querySelectorAll("[data-cmd='h1'],[data-cmd='h2'],[data-cmd='h3']").forEach((btn) => {
        btn.classList.toggle("active", btn.dataset.cmd === `h${lvl}`);
      });
    }

    function updateStats(ln, col, lineText) {
      const w = countWords(rawText);
      wordsEl.textContent = `${w} ${w === 1 ? "word" : "words"}`;
      charsEl.textContent = `${rawText.length} ${rawText.length === 1 ? "character" : "characters"}`;
      posEl.textContent = `Ln ${ln || 1}, Col ${col || 1}`;
      updateToolbarHeadingHighlight(lineText || "");
    }

    function setSaveStatus(label, isSaving) {
      saveEl.textContent = label;
      saveEl.classList.toggle("saving", Boolean(isSaving));
    }

    function syncRawFromBlocks() {
      rawText = blocks.map((b) => b.raw).join("\n");
      let ln = 1;
      blocks.forEach((b) => {
        b.startLine = ln;
        b.lineCount = b.raw.split("\n").length;
        ln += b.lineCount;
      });
      if (opts.onChange) opts.onChange(rawText);
    }

    function autoResize(ta) {
      ta.style.height = "0px";
      ta.style.height = Math.max(24, ta.scrollHeight) + "px";
    }

    function bindCommonShortcuts(ta, onEnterOverride, onBackspaceStart, onArrowNav) {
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
          const val = ta.value;
          const { start, end, line } = getActiveLineBounds(val, ta.selectionStart);
          if (e.shiftKey) {
            if (line.startsWith("  ")) {
              applyTextareaEdit(ta, val.slice(0, start) + line.slice(2) + val.slice(end), Math.max(start, ta.selectionStart - 2), Math.max(start, ta.selectionEnd - 2));
            }
          } else {
            applyTextareaEdit(ta, val.slice(0, start) + "  " + line + val.slice(end), ta.selectionStart + 2, ta.selectionEnd + 2);
          }
          return;
        }
        if (e.key === "Enter" && !e.shiftKey && onEnterOverride && onEnterOverride(e, ta)) {
          return;
        }
        if (e.key === "Backspace" && onBackspaceStart && ta.selectionStart === 0 && ta.selectionEnd === 0) {
          if (onBackspaceStart(e, ta)) return;
        }
        if (onArrowNav && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
          onArrowNav(e, ta);
        }
      });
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

    function renderRawMode(focusPos) {
      activeBlockIdx = null;
      modeBtn.classList.add("active");
      bodyEl.innerHTML = `
        <div class="md-raw-wrap">
          <div class="md-raw-gutter" aria-hidden="true"></div>
          <div class="md-raw-editor-area">
            <div class="md-raw-active-line" aria-hidden="true"></div>
            <textarea class="md-raw-textarea" spellcheck="true" placeholder="Write Markdown notes here… (# heading, **bold**, - [ ] checklist, \`\`\`code\`\`\`)"></textarea>
          </div>
        </div>
      `;
      const gutter = bodyEl.querySelector(".md-raw-gutter");
      const activeBand = bodyEl.querySelector(".md-raw-active-line");
      const ta = bodyEl.querySelector(".md-raw-textarea");
      activeTextarea = ta;
      ta.value = rawText;

      const syncRawUi = () => {
        const lineCount = Math.max(1, ta.value.split("\n").length);
        const { ln, col } = getLineCol(ta.value, ta.selectionStart);
        const { line } = getActiveLineBounds(ta.value, ta.selectionStart);
        const lh = parseFloat(getComputedStyle(ta).lineHeight) || fontSize * 1.65;
        gutter.innerHTML = Array.from({ length: lineCount }, (_v, idx) =>
          `<div class="md-gnum ${idx + 1 === ln ? "active" : ""}" style="height:${lh}px;line-height:${lh}px">${idx + 1}</div>`
        ).join("");
        activeBand.style.top = `${14 + (ln - 1) * lh}px`;
        activeBand.style.height = `${lh}px`;
        autoResize(ta);
        updateStats(ln, col, line);
      };

      ta.addEventListener("input", () => {
        rawText = ta.value;
        syncRawUi();
        if (opts.onChange) opts.onChange(rawText);
      });
      ["click", "keyup", "select"].forEach((ev) => ta.addEventListener(ev, syncRawUi));

      bindCommonShortcuts(ta, (e) => {
        const val = ta.value;
        const { start, end, line } = getActiveLineBounds(val, ta.selectionStart);
        const cont = computeListContinuation(line);
        if (!cont) return false;
        e.preventDefault();
        if (cont.clear) {
          applyTextareaEdit(ta, val.slice(0, start) + val.slice(end), start, start);
        } else {
          const s = ta.selectionStart;
          const nextVal = val.slice(0, s) + "\n" + cont.prefix + val.slice(ta.selectionEnd);
          const nextPos = s + 1 + cont.prefix.length;
          applyTextareaEdit(ta, nextVal, nextPos, nextPos);
        }
        return true;
      });

      syncRawUi();
      if (typeof focusPos === "number") {
        ta.focus();
        ta.setSelectionRange(focusPos, focusPos);
        syncRawUi();
      }
    }

    function renderLiveMode(focusSpec) {
      modeBtn.classList.remove("active");
      ++renderToken;
      isRendering = true;
      blocks = blocksFromRaw();
      if (focusSpec && typeof focusSpec.idx === "number") {
        activeBlockIdx = Math.max(0, Math.min(blocks.length - 1, focusSpec.idx));
      } else if (activeBlockIdx !== null && activeBlockIdx >= blocks.length) {
        activeBlockIdx = blocks.length - 1;
      }

      const rowsHtml = blocks
        .map((b, idx) => {
          const isActive = idx === activeBlockIdx;
          const isMulti = !isActive && (b.kind === "code" || b.kind === "table");
          const gutterNums = Array.from({ length: b.lineCount }, (_v, li) =>
            `<div class="md-gnum ${isActive ? "active" : ""}">${b.startLine + li}</div>`
          ).join("");
          return `<div class="md-row ${isActive ? "is-active" : ""} ${isMulti ? "is-multi" : ""}" data-block-idx="${idx}">
            <div class="md-gutter" aria-hidden="true">${gutterNums}</div>
            <div class="md-content">${
              isActive
                ? `<textarea class="md-block-input" rows="1" spellcheck="true" placeholder="${idx === 0 && blocks.length === 1 ? "Write Markdown notes… (# heading, **bold**, - [ ] todo, ```code```)" : ""}"></textarea>`
                : renderBlockHtml(b, idx)
            }</div>
          </div>`;
        })
        .join("");

      bodyEl.innerHTML = `<div class="md-live-wrap">${rowsHtml}<div class="md-tail-pad" data-md-tail="1" title="Click to add a new line"></div></div>`;
      isRendering = false;

      activeTextarea = null;
      if (activeBlockIdx !== null) {
        const activeRow = bodyEl.querySelector(`[data-block-idx="${activeBlockIdx}"]`);
        const ta = activeRow ? activeRow.querySelector(".md-block-input") : null;
        if (ta) {
          activeTextarea = ta;
          const curBlock = blocks[activeBlockIdx];
          ta.value = curBlock.raw;
          autoResize(ta);

          const syncActiveStats = () => {
            const { ln, col } = getLineCol(ta.value, ta.selectionStart);
            const { line } = getActiveLineBounds(ta.value, ta.selectionStart);
            updateStats(curBlock.startLine + ln - 1, col, line);
          };

          ta.addEventListener("input", () => {
            curBlock.raw = ta.value;
            autoResize(ta);
            syncRawFromBlocks();
            // Update gutter line numbers in-place for multi-line growth
            const newRows = bodyEl.querySelectorAll(".md-row");
            newRows.forEach((r, rIdx) => {
              const b = blocks[rIdx];
              if (!b) return;
              const g = r.querySelector(".md-gutter");
              if (g && g.childElementCount !== b.lineCount) {
                g.innerHTML = Array.from({ length: b.lineCount }, (_v, li) =>
                  `<div class="md-gnum ${rIdx === activeBlockIdx ? "active" : ""}">${b.startLine + li}</div>`
                ).join("");
              } else if (g) {
                [...g.children].forEach((elNum, li) => {
                  elNum.textContent = String(b.startLine + li);
                });
              }
            });
            syncActiveStats();
          });

          ["click", "keyup", "select"].forEach((ev) => ta.addEventListener(ev, syncActiveStats));

          ta.addEventListener("blur", (e) => {
            if (destroyed || isRendering || ta !== activeTextarea) return;
            // Keep active if focus moved to toolbar button so toolbar can act on this block
            if (e.relatedTarget && toolbar.contains(e.relatedTarget)) return;
            const blurRenderToken = renderToken;
            setTimeout(() => {
              if (destroyed || mode !== "live" || renderToken !== blurRenderToken) return;
              if (ta !== activeTextarea) return;
              if (document.activeElement === ta || toolbar.contains(document.activeElement)) return;
              activeBlockIdx = null;
              renderLiveMode();
            }, 90);
          });

          bindCommonShortcuts(
            ta,
            (e) => {
              // Inside fenced code block or table, Enter stays inside the block
              if (/^```/.test(ta.value) || ta.value.includes("\n|") || /^\|.*\|/.test(ta.value)) {
                return false;
              }
              const s = ta.selectionStart;
              const endPos = ta.selectionEnd;
              const lineText = ta.value;
              const cont = computeListContinuation(lineText);
              if (cont && cont.clear && s === lineText.length) {
                e.preventDefault();
                curBlock.raw = "";
                syncRawFromBlocks();
                renderLiveMode({ idx: activeBlockIdx, pos: 0 });
                return true;
              }
              e.preventDefault();
              const before = lineText.slice(0, s);
              const after = lineText.slice(endPos);
              const nextLine = (cont && cont.prefix ? cont.prefix : "") + after;
              const targetIdx = activeBlockIdx + 1;
              const targetPos = cont && cont.prefix ? cont.prefix.length : 0;
              blocks[activeBlockIdx].raw = before;
              blocks.splice(targetIdx, 0, { kind: "line", raw: nextLine, startLine: 1, lineCount: 1 });
              syncRawFromBlocks();
              renderLiveMode({ idx: targetIdx, pos: targetPos, fromEnter: true });
              return true;
            },
            (e) => {
              if (activeBlockIdx <= 0) return false;
              e.preventDefault();
              const prevIdx = activeBlockIdx - 1;
              const prevRaw = blocks[prevIdx].raw;
              const joinPos = prevRaw.length;
              blocks[prevIdx].raw = prevRaw + ta.value;
              blocks.splice(activeBlockIdx, 1);
              syncRawFromBlocks();
              renderLiveMode({ idx: prevIdx, pos: joinPos });
              return true;
            },
            (e) => {
              if (e.key === "ArrowUp" && activeBlockIdx > 0) {
                const before = ta.value.slice(0, ta.selectionStart);
                if (!before.includes("\n")) {
                  e.preventDefault();
                  const prevIdx = activeBlockIdx - 1;
                  renderLiveMode({ idx: prevIdx, pos: blocks[prevIdx].raw.length });
                }
              } else if (e.key === "ArrowDown" && activeBlockIdx < blocks.length - 1) {
                const after = ta.value.slice(ta.selectionStart);
                if (!after.includes("\n")) {
                  e.preventDefault();
                  renderLiveMode({ idx: activeBlockIdx + 1, pos: 0 });
                }
              }
            }
          );

          ta.focus();
          const pos = focusSpec && typeof focusSpec.pos === "number" ? Math.min(ta.value.length, focusSpec.pos) : ta.value.length;
          ta.setSelectionRange(pos, pos);
          if (focusSpec && focusSpec.fromEnter) {
            let activeSwallow = true;
            const onStrayBreak = (ev) => {
              if (activeSwallow && (ev.inputType === "insertLineBreak" || ev.inputType === "insertParagraph")) {
                ev.preventDefault();
                activeSwallow = false;
              }
            };
            ta.addEventListener("beforeinput", onStrayBreak, { once: true });
            ta.addEventListener("keypress", (ev) => {
              if (activeSwallow && ev.key === "Enter") {
                ev.preventDefault();
                activeSwallow = false;
              }
            }, { once: true });
            setTimeout(() => { activeSwallow = false; }, 50);
          }
          syncActiveStats();
        }
      } else {
        updateStats(1, 1, "");
      }
    }

    bodyEl.addEventListener("click", (e) => {
      if (mode !== "live") return;
      const checkBtn = e.target.closest("[data-md-check]");
      if (checkBtn) {
        e.stopPropagation();
        const bi = Number(checkBtn.dataset.mdCheck);
        if (blocks[bi]) {
          blocks[bi].raw = blocks[bi].raw.replace(/^(\s*[-*]\s+\[)([ xX])(\])/, (_m, p1, ch, p3) =>
            `${p1}${ch.toLowerCase() === "x" ? " " : "x"}${p3}`
          );
          syncRawFromBlocks();
          renderLiveMode();
        }
        return;
      }
      if (e.target.closest("a.md-link")) return;
      if (window.getSelection && window.getSelection().toString()) return;

      if (e.target.closest("[data-md-tail]")) {
        if (blocks.length > 0 && blocks[blocks.length - 1].raw === "") {
          renderLiveMode({ idx: blocks.length - 1, pos: 0 });
        } else {
          blocks.push({ kind: "line", raw: "", startLine: 1, lineCount: 1 });
          syncRawFromBlocks();
          renderLiveMode({ idx: blocks.length - 1, pos: 0 });
        }
        return;
      }

      const row = e.target.closest("[data-block-idx]");
      if (!row) return;
      const bi = Number(row.dataset.blockIdx);
      if (bi === activeBlockIdx) return;
      renderLiveMode({ idx: bi, pos: blocks[bi] ? blocks[bi].raw.length : 0 });
    });

    function ensureActiveTextarea() {
      if (activeTextarea) return activeTextarea;
      if (mode === "live") {
        if (blocks.length === 0) blocks.push({ kind: "line", raw: "", startLine: 1, lineCount: 1 });
        renderLiveMode({ idx: blocks.length - 1, pos: blocks[blocks.length - 1].raw.length });
      }
      return activeTextarea;
    }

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
        if (mode === "raw" && activeTextarea) activeTextarea.dispatchEvent(new Event("keyup"));
        return;
      }

      if (cmd === "toggle-raw") {
        mode = mode === "live" ? "raw" : "live";
        if (opts.onModeChange) opts.onModeChange(mode);
        if (mode === "raw") renderRawMode(rawText.length);
        else renderLiveMode();
        return;
      }

      const ta = ensureActiveTextarea();
      if (!ta) return;

      if (cmd === "h1") toggleLinePrefix(ta, "# ", /^#{1,3}\s+/);
      else if (cmd === "h2") toggleLinePrefix(ta, "## ", /^#{1,3}\s+/);
      else if (cmd === "h3") toggleLinePrefix(ta, "### ", /^#{1,3}\s+/);
      else if (cmd === "bold") wrapSelection(ta, "**", "**", "bold text");
      else if (cmd === "italic") wrapSelection(ta, "*", "*", "italic text");
      else if (cmd === "strike") wrapSelection(ta, "~~", "~~", "strikethrough");
      else if (cmd === "underline") wrapSelection(ta, "<u>", "</u>", "underlined");
      else if (cmd === "code") wrapSelection(ta, "`", "`", "code");
      else if (cmd === "codeblock") {
        const s = ta.selectionStart;
        const val = ta.value;
        const sel = val.slice(s, ta.selectionEnd) || "// code here";
        const snippet = `\`\`\`\n${sel}\n\`\`\``;
        applyTextareaEdit(ta, val.slice(0, s) + snippet + val.slice(ta.selectionEnd), s + 4, s + 4 + sel.length);
      } else if (cmd === "ul") toggleLinePrefix(ta, "- ", /^(\s*)([-*]\s+\[[ xX]\]\s+|\d+\.\s+|>\s?)/);
      else if (cmd === "ol") toggleLinePrefix(ta, "1. ", /^(\s*)([-*]\s+\[[ xX]\]\s+|[-*]\s+|>\s?)/);
      else if (cmd === "task") toggleLinePrefix(ta, "- [ ] ", /^(\s*)([-*]\s+|\d+\.\s+|>\s?)/);
      else if (cmd === "quote") toggleLinePrefix(ta, "> ", /^(\s*)([-*]\s+\[[ xX]\]\s+|[-*]\s+|\d+\.\s+)/);
      else if (cmd === "link") wrapSelection(ta, "[", "](https://)", "link text");
      else if (cmd === "table") {
        const tbl = "| Approach | Time | Space |\n| --- | --- | --- |\n| Brute force | O(n²) | O(1) |\n| Optimal | O(n) | O(n) |";
        const s = ta.selectionStart;
        const val = ta.value;
        applyTextareaEdit(ta, val.slice(0, s) + tbl + val.slice(ta.selectionEnd), s, s + tbl.length);
      } else if (cmd === "hr") {
        const s = ta.selectionStart;
        const val = ta.value;
        const insert = val && !val.endsWith("\n") && mode === "raw" ? "\n---\n" : "---";
        applyTextareaEdit(ta, val.slice(0, s) + insert + val.slice(ta.selectionEnd), s + insert.length, s + insert.length);
      }
    });

    if (mode === "raw") renderRawMode();
    else renderLiveMode();

    return {
      focus() {
        if (mode === "raw" && activeTextarea) {
          activeTextarea.focus();
        } else {
          const targetIdx = blocks.length > 0 ? blocks.length - 1 : 0;
          renderLiveMode({ idx: targetIdx, pos: blocks[targetIdx].raw.length });
        }
      },
      setValue(v) {
        rawText = String(v || "");
        activeBlockIdx = null;
        if (mode === "raw") renderRawMode();
        else renderLiveMode();
      },
      getValue() {
        return rawText;
      },
      setSaveStatus,
      destroy() {
        destroyed = true;
      },
    };
  }

  window.NotesEditor = { mount };
})();
