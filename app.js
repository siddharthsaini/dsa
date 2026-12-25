/* problemManager — Client-side interactive interface */
(function () {
  "use strict";

  const DATA = window.LC_DATA;
  if (!DATA || !Array.isArray(DATA.problems)) {
    document.body.innerHTML =
      '<div style="padding:40px;font-family:sans-serif;color:#eee;background:#111">Failed to load <code>data.js</code>. Make sure <code>data.js</code> sits beside <code>index.html</code>.</div>';
    return;
  }

  const STORAGE_KEY = "problem_manager_state_v2";
  const LEGACY_STORAGE_KEY = "company_wise_problems_state_v2";
  const WIN_INDEX = { all: 0, "30d": 1, "3m": 2, "6m": 3, gt6m: 4 };
  const WIN_LABELS = {
    all: "All Time",
    "30d": "30 Days",
    "3m": "3 Months",
    "6m": "6 Months",
    gt6m: "> 6 Months",
  };
  const DIFF_LABELS = ["Easy", "Medium", "Hard"];
  const DIFF_CLASSES = ["easy", "medium", "hard"];
  const VALID_SORTS = ["companies", "freq", "id", "title", "diff", "acc", "rating"];
  const VALID_VIEWS = ["table", "cards", "patterns", "topics", "companies"];
  const VALID_PAGE_SIZES = [25, 50, 100, 200];
  const BRAND_EMOJIS = ["🥴", "🤧", "😮‍💨", "😬", "🥸", "😶‍🌫️", "🤔", "🫨", "🥱", "😵‍💫", "🙄"];

  // ── Curated Interview Pattern Rules (Exact + Heuristic) ───────
  const hasAnyTag = (t, arr) => arr.some((x) => t.has(x));
  const PATTERN_DEFS = [
    // Option 1: Exact (strictly derived from upstream tags)
    { name: "Two Pointers", kind: "exact", desc: "Exact tag: Two Pointers", match: (_p, t) => t.has("Two Pointers") },
    { name: "Sliding Window", kind: "exact", desc: "Exact tag: Sliding Window", match: (_p, t) => t.has("Sliding Window") },
    { name: "Prefix Sum", kind: "exact", desc: "Exact tag: Prefix Sum", match: (_p, t) => t.has("Prefix Sum") },
    { name: "Binary Search", kind: "exact", desc: "Exact tag: Binary Search", match: (_p, t) => t.has("Binary Search") },
    { name: "Monotonic Stack / Queue", kind: "exact", desc: "Monotonic Stack or Monotonic Queue", match: (_p, t) => hasAnyTag(t, ["Monotonic Stack", "Monotonic Queue"]) },
    { name: "Top K / Heap", kind: "exact", desc: "Heap (Priority Queue), Quickselect, or Bucket Sort", match: (_p, t) => hasAnyTag(t, ["Heap (Priority Queue)", "Quickselect", "Bucket Sort"]) },
    { name: "Backtracking & Subsets", kind: "exact", desc: "Exact tag: Backtracking", match: (_p, t) => t.has("Backtracking") },
    { name: "BFS / Level-Order", kind: "exact", desc: "Exact tag: Breadth-First Search", match: (_p, t) => t.has("Breadth-First Search") },
    { name: "DFS / Tree & Graph", kind: "exact", desc: "Exact tag: Depth-First Search", match: (_p, t) => t.has("Depth-First Search") },
    { name: "Union-Find (DSU)", kind: "exact", desc: "Exact tag: Union-Find", match: (_p, t) => t.has("Union-Find") },
    { name: "Topological Sort", kind: "exact", desc: "Exact tag: Topological Sort", match: (_p, t) => t.has("Topological Sort") },
    { name: "Shortest Path", kind: "exact", desc: "Dijkstra, Bellman-Ford, Floyd-Warshall, 0-1 BFS, A*", match: (_p, t) => hasAnyTag(t, ["Shortest Path", "Dijkstra's Algorithm", "Bellman–Ford Algorithm", "Floyd–Warshall Algorithm", "0-1 BFS", "K Shortest Path", "A* Search"]) },
    { name: "MST & Connectivity", kind: "exact", desc: "Kruskal, Prim, Borůvka, SCC, Bridges, Articulation Points", match: (_p, t) => hasAnyTag(t, ["Minimum Spanning Tree", "Kruskal's Algorithm", "Prim's Algorithm", "Borůvka's Algorithm", "Strongly Connected Component", "Tarjan's SCC Algorithm", "Kosaraju's Algorithm", "Biconnected Component", "Bridge (Graph)", "Articulation Point"]) },
    { name: "DP: Core & Memo", kind: "exact", desc: "Dynamic Programming or Memoization", match: (_p, t) => hasAnyTag(t, ["Dynamic Programming", "Memoization"]) },
    { name: "DP: Knapsack", kind: "exact", desc: "0-1, Complete, Mixed, Multiple, or Knapsack Problem", match: (_p, t) => hasAnyTag(t, ["Knapsack Problem", "0-1 Knapsack", "Complete Knapsack", "Mixed Knapsack", "Multiple Knapsack"]) },
    { name: "DP: Subsequence (LIS/LCS)", kind: "exact", desc: "Longest Increasing or Common Subsequence", match: (_p, t) => hasAnyTag(t, ["Longest Increasing Subsequence", "Longest Common Subsequence"]) },
    { name: "DP: Trees & Bitmask", kind: "exact", desc: "DP on Trees, or Bitmask paired with DP/Memoization", match: (_p, t) => t.has("DP on Trees") || (t.has("Bitmask") && hasAnyTag(t, ["Dynamic Programming", "Memoization"])) },
    { name: "Range Queries (Seg / BIT)", kind: "exact", desc: "Segment Tree, BIT, RMQ, Sparse Table, Sqrt Decomp, Li Chao", match: (_p, t) => hasAnyTag(t, ["Segment Tree", "Binary Indexed Tree", "Range Minimum/Maximum Query", "Sparse Table", "Sqrt Decomposition", "Li Chao Tree"]) },
    { name: "Divide & Conquer", kind: "exact", desc: "Exact tag: Divide and Conquer", match: (_p, t) => t.has("Divide and Conquer") },
    { name: "String Matching & Hashing", kind: "exact", desc: "KMP, Z, Rolling Hash, Boyer-Moore, Aho-Corasick, Manacher, Suffix", match: (_p, t) => hasAnyTag(t, ["String Matching", "Knuth–Morris–Pratt Algorithm", "Z Algorithm", "Rolling Hash", "Boyer–Moore String-Search Algorithm", "Aho–Corasick Algorithm", "Manacher", "Suffix Array", "Suffix Automaton", "Suffix Tree"]) },
    { name: "Trie / Prefix Tree", kind: "exact", desc: "Exact tag: Trie", match: (_p, t) => t.has("Trie") },
    { name: "Parentheses / Brackets", kind: "exact", desc: "Exact tag: Bracket Sequences", match: (_p, t) => t.has("Bracket Sequences") },
    { name: "Grid / Matrix Traversal", kind: "exact", desc: "Matrix paired with BFS, DFS, Union-Find, or Shortest Path", match: (_p, t) => t.has("Matrix") && hasAnyTag(t, ["Breadth-First Search", "Depth-First Search", "Union-Find", "0-1 BFS", "Shortest Path"]) },
    { name: "Data Stream", kind: "exact", desc: "Exact tag: Data Stream", match: (_p, t) => t.has("Data Stream") },
    { name: "Bit Manipulation", kind: "exact", desc: "Exact tag: Bit Manipulation", match: (_p, t) => t.has("Bit Manipulation") },
    { name: "Game Theory / Minimax", kind: "exact", desc: "Game Theory, Minimax, Nim, Sprague-Grundy, Zero-Sum", match: (_p, t) => hasAnyTag(t, ["Game Theory", "Minimax", "Nim Game", "Sprague–Grundy Theorem", "Impartial Game", "Zero-Sum Game"]) },

    // Option 2: Heuristic (Grokking-style tag + title rules)
    {
      name: "Intervals / Sweep Line",
      kind: "heuristic",
      desc: "Sweep Line tag or interval/meeting/calendar title heuristic",
      match: (titleL, t) =>
        t.has("Sweep Line") ||
        (!t.has("Database") &&
          hasAnyTag(t, ["Array", "Sorting", "Greedy", "Heap (Priority Queue)", "Binary Search", "Ordered Set"]) &&
          /\binterval(s)?\b|\bmeeting rooms?\b|\bmy calendar\b|\bemployee free time\b|\bcar pooling\b|\bcorporate flight\b|\bminimum number of arrows\b|\bbrightest position\b|\brange module\b|\bcount days without meetings\b|\boverlap\b/.test(titleL)),
    },
    {
      name: "Binary Search on Answer",
      kind: "heuristic",
      desc: "Binary Search tag + minimax/capacity/threshold title heuristic",
      match: (titleL, t) =>
        t.has("Binary Search") &&
        /\bkoko\b|\bship packages\b|\bsplit array largest\b|\bmagnetic force\b|\bdivisor given a threshold\b|\bbouquets\b|\bminimum (time|speed|days|cost|limit|effort|penalty|number of days|number of trips|garden|moves|initial|maximum|size of)\b|\bmaximum (candies|tastiness|running time|value at a given|distance between|side length|white tiles|font|number of (removable|alloys|tasks))\b|\bminimized maximum\b|\bminimize (the )?(max|maximum)\b|\bmaximize (the )?(min|minimum)\b|\bcapacity to\b|\bhouse robber iv\b|\ballocate\b|\bcutting ribbons\b|\bmaximum average subarray ii\b|\bheaters\b|\bswim in rising water\b|\bpath with minimum effort\b|\bkth smallest pair distance\b|\bseparate squares\b/.test(titleL),
    },
    {
      name: "Subsets / Permutations / Combo",
      kind: "heuristic",
      desc: "Backtracking/Bitmask/Recursion + subset/perm/combo title heuristic",
      match: (titleL, t) =>
        hasAnyTag(t, ["Backtracking", "Bitmask", "Recursion"]) &&
        /\bsubset|\bpermutation|\bcombination|\bpower set\b|\bletter case\b|\bgenerate parentheses\b|\bletter combinations\b|\bpalindrome partitioning\b|\bfind unique binary string\b/.test(titleL),
    },
    {
      name: "In-place Linked List",
      kind: "heuristic",
      desc: "Linked List tag + reverse/rotate/reorder/partition title heuristic",
      match: (titleL, t) =>
        t.has("Linked List") &&
        !titleL.includes("copy") &&
        /\breverse\b|\brotate\b|\bswap nodes\b|\bpartition\b|\bodd even\b|\bsplit linked\b|\breorder list\b|\bremove nth\b|\bk-group\b|\bpair sum\b|\bsort list\b|\bremove duplicates\b|\binsert into a sorted\b/.test(titleL),
    },
    {
      name: "Fast & Slow Pointers",
      kind: "heuristic",
      desc: "Floyd's Cycle tag or cycle/middle/palindrome linked-list heuristic",
      match: (titleL, t) =>
        t.has("Floyd's Cycle Finding Algorithm") ||
        (t.has("Linked List") &&
          !/design circular|insert into a sorted circular/.test(titleL) &&
          /\bcycle\b|\bmiddle of\b|\bpalindrome linked\b|\breorder list\b|\bdelete the middle\b/.test(titleL)) ||
        /\bhappy number\b|\bcircular array loop\b|\bfind the duplicate number\b/.test(titleL),
    },
    {
      name: "Two Heaps",
      kind: "heuristic",
      desc: "Heap/Stream/Ordered Set + median/IPO/dual-heap scheduling heuristic",
      match: (titleL, t) =>
        hasAnyTag(t, ["Heap (Priority Queue)", "Data Stream", "Ordered Set"]) &&
        /\bmedian\b|\bipo\b|\btotal cost to hire\b|\bmeeting rooms iii\b|\bmaximum subsequence score\b|\bmaximum performance of a team\b|\bfind right interval\b|\bminimize deviation\b|\bsingle-threaded cpu\b|\bprocess tasks using servers\b/.test(titleL),
    },
    {
      name: "Cyclic Sort",
      kind: "heuristic",
      desc: "Array tag + 1..N missing/duplicate index-placement title heuristic",
      match: (titleL, t) =>
        t.has("Array") &&
        !titleL.includes("arithmetic progression") &&
        /\bfirst missing positive\b|\bmissing number\b|\bdisappeared in an array\b|\bfind all duplicates\b|\bset mismatch\b|\bfind the duplicate number\b|\bcouples holding hands\b/.test(titleL),
    },
    {
      name: "K-way Merge",
      kind: "heuristic",
      desc: "Heap/Merge Sort/D&C + merge-k/kth-in-sorted title heuristic",
      match: (titleL, t) =>
        hasAnyTag(t, ["Heap (Priority Queue)", "Merge Sort", "Divide and Conquer"]) &&
        /\bmerge k\b|\bkth smallest\b.*\b(sorted|matrix)\b|\bsmallest range\b|\bk pairs with smallest\b|\bsmallest sum\b.*\brows\b|\bk-th smallest prime\b/.test(titleL),
    },
  ];
  const PATTERN_NAMES = PATTERN_DEFS.map((d) => d.name);
  const PAT_TO_IDX = new Map(PATTERN_NAMES.map((name, i) => [name, i]));

  // ── Preprocess Problems for Fast Filtering ────────────────────
  const CATEGORIES = DATA.categories;
  const CAT_TO_IDX = new Map(CATEGORIES.map((name, i) => [name, i]));
  const TOPICS = DATA.topics;
  const TOPIC_TO_IDX = new Map(TOPICS.map((name, i) => [name, i]));
  const COMPANIES = DATA.companies; // [name, uniqueTotal, all, 30d, 3m, 6m, gt6m, paidUnique]
  const COMPANY_NAMES = COMPANIES.map((c) => c[0]);
  const COMP_TO_IDX = new Map(COMPANY_NAMES.map((name, i) => [name, i]));
  const SOL_BASE = DATA.meta.doocsSolBase || "https://github.com/doocs/leetcode/blob/main";

  const PROBLEMS = DATA.problems.map((raw, idx) => {
    const id = raw[0];
    const slug = raw[1];
    const title = raw[2];
    const diff = raw[3];
    const acc = raw[4];
    const paid = raw[5] === 1;
    const catIdx = raw[6];
    const tagIndices = raw[7];
    const compEntries = raw[8]; // [[cIdx, all, 30d, 3m, 6m, gt6m], ...]
    const rating = raw[9] || 0;
    const contest = raw[10] || "";
    const sol = raw[11] || "";

    const compMap = new Map();
    const peak = [0, 0, 0, 0, 0];
    const compLowerParts = [];
    for (let i = 0; i < compEntries.length; i++) {
      const e = compEntries[i];
      const ci = e[0];
      const vals = [e[1] || 0, e[2] || 0, e[3] || 0, e[4] || 0, e[5] || 0];
      compMap.set(ci, vals);
      compLowerParts.push(COMPANY_NAMES[ci]);
      for (let w = 0; w < 5; w++) {
        if (vals[w] > peak[w]) peak[w] = vals[w];
      }
    }

    const tagNames = tagIndices.map((ti) => TOPICS[ti]);
    const tagNameSet = new Set(tagNames);
    const titleLower = title.toLowerCase();
    const patIndices = [];
    for (let i = 0; i < PATTERN_DEFS.length; i++) {
      if (PATTERN_DEFS[i].match(titleLower, tagNameSet)) patIndices.push(i);
    }
    const patNames = patIndices.map((pi) => PATTERN_NAMES[pi]);

    const searchText = [
      String(id || ""),
      "#" + String(id || ""),
      title,
      slug,
      CATEGORIES[catIdx] || "",
      contest,
      tagNames.join(" "),
      patNames.join(" "),
      compLowerParts.join(" "),
    ]
      .join(" ")
      .toLowerCase();

    return {
      idx,
      id,
      slug,
      title,
      diff,
      acc,
      paid,
      catIdx,
      catName: CATEGORIES[catIdx] || "Algorithms",
      tags: tagIndices,
      tagSet: new Set(tagIndices),
      tagNames,
      pats: patIndices,
      patSet: new Set(patIndices),
      patNames,
      companies: compEntries, // sorted by all-time freq desc
      compMap,
      compCount: compEntries.length,
      peak,
      rating,
      contest,
      sol,
      url: `https://leetcode.com/problems/${slug}/`,
      searchText,
    };
  });

  const PROBLEMS_BY_SLUG = new Map(PROBLEMS.map((p) => [p.slug, p]));

  // Precompute global topic & pattern baseline stats for directories
  const PATTERN_BASE = PATTERN_DEFS.map((d, pi) => ({
    pi,
    name: d.name,
    kind: d.kind,
    desc: d.desc,
    total: 0,
    paid: 0,
    diffs: [0, 0, 0],
    ratingSum: 0,
    ratingCnt: 0,
    slugs: [],
  }));
  const TOPIC_BASE = TOPICS.map((name, ti) => ({
    ti,
    name,
    total: 0,
    paid: 0,
    diffs: [0, 0, 0],
    ratingSum: 0,
    ratingCnt: 0,
    slugs: [],
  }));
  const COMP_SLUGS = COMPANIES.map(() => []);
  PROBLEMS.forEach((p) => {
    p.pats.forEach((pi) => {
      const pt = PATTERN_BASE[pi];
      pt.total++;
      if (p.paid) pt.paid++;
      pt.diffs[p.diff]++;
      if (p.rating > 0) {
        pt.ratingSum += p.rating;
        pt.ratingCnt++;
      }
      pt.slugs.push(p.slug);
    });
    p.tags.forEach((ti) => {
      const t = TOPIC_BASE[ti];
      t.total++;
      if (p.paid) t.paid++;
      t.diffs[p.diff]++;
      if (p.rating > 0) {
        t.ratingSum += p.rating;
        t.ratingCnt++;
      }
      t.slugs.push(p.slug);
    });
    p.companies.forEach((e) => {
      COMP_SLUGS[e[0]].push(p.slug);
    });
  });

  const SHEETS = Array.isArray(window.SDE_SHEETS)
    ? window.SDE_SHEETS.map((s) => ({
        id: s.id,
        name: s.name,
        desc: s.desc || "",
        slugs: new Set(Array.isArray(s.slugs) ? s.slugs : []),
      }))
    : [];
  const SHEET_BY_ID = new Map(SHEETS.map((s) => [s.id, s]));

  // ── Filter & UI State ─────────────────────────────────────────
  const state = {
    access: "all", // all | paid | free
    status: "all", // all | todo | attempted | solved | bookmarked
    diffs: new Set(),
    cats: new Set(),
    sheets: new Set(),
    win: "all", // all | 30d | 3m | 6m | gt6m
    search: "",
    compInclude: new Set(),
    compMode: "any", // any | all
    patInclude: new Set(),
    patExclude: new Set(),
    patMode: "any", // any | all
    patKind: "all", // all | exact | heuristic
    topicInclude: new Set(),
    topicExclude: new Set(),
    topicMode: "any", // any | all
    freqMin: null,
    freqMax: null,
    accMin: null,
    accMax: null,
    minCompanies: null,
    ratingMin: null,
    ratingMax: null,
    ratedOnly: false,
    hideTags: false,
    hideDiff: false,
    zenMode: false,
    sidebarCollapsed: false,
    noteFontSize: 15,
    noteMode: "live", // kept for backup compatibility
    noteEditing: false,
    sortBy: "companies",
    sortDir: "desc",
    view: "table", // table | cards | patterns | topics | companies
    page: 1,
    pageSize: 50,
    theme: "light",
    compSearch: "",
    patSearch: "",
    topicSearch: "",
    dirPatSearch: "",
    dirPatKind: "all",
    dirPatSort: "total:desc",
    dirTopicSearch: "",
    dirTopicSort: "total:desc",
    dirCompSearch: "",
    dirCompSort: "total:desc",
    drawerSlug: null,
    drawerMode: null, // "problem" | "plan" | null
    drawerCompSort: "win",
    planTab: "patterns", // "patterns" | "topics" | "next"
  };

  // ── Persistent User State (selections, notes & sticky filters) ─
  function buildPrefsSnapshot() {
    return {
      access: state.access,
      statusFilter: state.status,
      diffs: [...state.diffs],
      catNames: [...state.cats].map((ci) => CATEGORIES[ci]).filter(Boolean),
      sheetIds: [...state.sheets].filter((id) => SHEET_BY_ID.has(id)),
      win: state.win,
      search: state.search,
      compNames: [...state.compInclude].map((ci) => COMPANY_NAMES[ci]).filter(Boolean),
      compMode: state.compMode,
      patNames: [...state.patInclude].map((pi) => PATTERN_NAMES[pi]).filter(Boolean),
      xPatNames: [...state.patExclude].map((pi) => PATTERN_NAMES[pi]).filter(Boolean),
      patMode: state.patMode,
      patKind: state.patKind,
      topicNames: [...state.topicInclude].map((ti) => TOPICS[ti]).filter(Boolean),
      xTopicNames: [...state.topicExclude].map((ti) => TOPICS[ti]).filter(Boolean),
      topicMode: state.topicMode,
      freqMin: state.freqMin,
      freqMax: state.freqMax,
      accMin: state.accMin,
      accMax: state.accMax,
      minCompanies: state.minCompanies,
      ratingMin: state.ratingMin,
      ratingMax: state.ratingMax,
      ratedOnly: state.ratedOnly,
      hideTags: state.hideTags,
      hideDiff: state.hideDiff,
      zenMode: state.zenMode,
      sidebarCollapsed: state.sidebarCollapsed,
      noteFontSize: state.noteFontSize,
      noteMode: state.noteMode,
      sortBy: state.sortBy,
      sortDir: state.sortDir,
      view: state.view,
      pageSize: state.pageSize,
      theme: state.theme,
      dirPatKind: state.dirPatKind,
      dirPatSort: state.dirPatSort,
      dirTopicSort: state.dirTopicSort,
      dirCompSort: state.dirCompSort,
    };
  }

  function sanitizeNullableNum(val) {
    if (val === null || val === undefined || val === "") return null;
    const n = Number(val);
    return Number.isFinite(n) ? n : null;
  }

  function applyPrefsObject(prefs) {
    if (!prefs || typeof prefs !== "object") return;
    if (["all", "paid", "free"].includes(prefs.access)) state.access = prefs.access;
    if (["all", "todo", "attempted", "solved", "bookmarked"].includes(prefs.statusFilter)) {
      state.status = prefs.statusFilter;
    }
    if (Array.isArray(prefs.diffs)) {
      state.diffs = new Set(prefs.diffs.map(Number).filter((d) => d >= 0 && d <= 2));
    }
    if (Array.isArray(prefs.catNames)) {
      state.cats = new Set(prefs.catNames.map((n) => CAT_TO_IDX.get(n)).filter((x) => x !== undefined));
    }
    if (Array.isArray(prefs.sheetIds)) {
      state.sheets = new Set(prefs.sheetIds.filter((id) => SHEET_BY_ID.has(id)));
    }
    if (WIN_INDEX[prefs.win] !== undefined) state.win = prefs.win;
    if (typeof prefs.search === "string") state.search = prefs.search;
    if (Array.isArray(prefs.compNames)) {
      state.compInclude = new Set(prefs.compNames.map((n) => COMP_TO_IDX.get(n)).filter((x) => x !== undefined));
    }
    if (["any", "all", "xor"].includes(prefs.compMode)) state.compMode = prefs.compMode;
    if (Array.isArray(prefs.patNames)) {
      state.patInclude = new Set(prefs.patNames.map((n) => PAT_TO_IDX.get(n)).filter((x) => x !== undefined));
    }
    if (Array.isArray(prefs.xPatNames)) {
      state.patExclude = new Set(prefs.xPatNames.map((n) => PAT_TO_IDX.get(n)).filter((x) => x !== undefined));
    }
    if (prefs.patMode === "any" || prefs.patMode === "all") state.patMode = prefs.patMode;
    if (["all", "exact", "heuristic"].includes(prefs.patKind)) state.patKind = prefs.patKind;
    if (Array.isArray(prefs.topicNames)) {
      state.topicInclude = new Set(prefs.topicNames.map((n) => TOPIC_TO_IDX.get(n)).filter((x) => x !== undefined));
    }
    if (Array.isArray(prefs.xTopicNames)) {
      state.topicExclude = new Set(prefs.xTopicNames.map((n) => TOPIC_TO_IDX.get(n)).filter((x) => x !== undefined));
    }
    if (prefs.topicMode === "any" || prefs.topicMode === "all") state.topicMode = prefs.topicMode;
    state.freqMin = sanitizeNullableNum(prefs.freqMin);
    state.freqMax = sanitizeNullableNum(prefs.freqMax);
    state.accMin = sanitizeNullableNum(prefs.accMin);
    state.accMax = sanitizeNullableNum(prefs.accMax);
    state.minCompanies = sanitizeNullableNum(prefs.minCompanies);
    state.ratingMin = sanitizeNullableNum(prefs.ratingMin);
    state.ratingMax = sanitizeNullableNum(prefs.ratingMax);
    if (typeof prefs.ratedOnly === "boolean") state.ratedOnly = prefs.ratedOnly;
    if (typeof prefs.hideTags === "boolean") state.hideTags = prefs.hideTags;
    if (typeof prefs.hideDiff === "boolean") state.hideDiff = prefs.hideDiff;
    if (typeof prefs.zenMode === "boolean") state.zenMode = prefs.zenMode;
    if (typeof prefs.sidebarCollapsed === "boolean") state.sidebarCollapsed = prefs.sidebarCollapsed;
    if (Number.isFinite(Number(prefs.noteFontSize))) {
      state.noteFontSize = Math.max(12, Math.min(22, Number(prefs.noteFontSize)));
    }
    if (prefs.noteMode === "live" || prefs.noteMode === "raw") state.noteMode = prefs.noteMode;
    if (VALID_SORTS.includes(prefs.sortBy)) state.sortBy = prefs.sortBy;
    if (prefs.sortDir === "asc" || prefs.sortDir === "desc") state.sortDir = prefs.sortDir;
    if (VALID_VIEWS.includes(prefs.view)) state.view = prefs.view;
    if (VALID_PAGE_SIZES.includes(Number(prefs.pageSize))) state.pageSize = Number(prefs.pageSize);
    if (prefs.theme === "dark" || prefs.theme === "light") state.theme = prefs.theme;
    if (["all", "exact", "heuristic"].includes(prefs.dirPatKind)) state.dirPatKind = prefs.dirPatKind;
    if (typeof prefs.dirPatSort === "string" && prefs.dirPatSort.includes(":")) {
      state.dirPatSort = prefs.dirPatSort;
    }
    if (typeof prefs.dirTopicSort === "string" && prefs.dirTopicSort.includes(":")) {
      state.dirTopicSort = prefs.dirTopicSort;
    }
    if (typeof prefs.dirCompSort === "string" && prefs.dirCompSort.includes(":")) {
      state.dirCompSort = prefs.dirCompSort;
    }
  }

  function loadUserState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY) || "{}";
      const parsed = JSON.parse(raw);
      return {
        status: parsed.status && typeof parsed.status === "object" ? parsed.status : {},
        bookmarks: parsed.bookmarks && typeof parsed.bookmarks === "object" ? parsed.bookmarks : {},
        notes: parsed.notes && typeof parsed.notes === "object" ? parsed.notes : {},
        prefs: parsed.prefs && typeof parsed.prefs === "object" ? parsed.prefs : null,
      };
    } catch {
      return { status: {}, bookmarks: {}, notes: {}, prefs: null };
    }
  }
  const userState = loadUserState();

  function saveUserState() {
    userState.prefs = buildPrefsSnapshot();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
    } catch {
      showToast("Could not save to browser storage");
    }
  }
  function getStatus(slug) {
    return userState.status[slug] || "todo";
  }
  function setStatus(slug, next) {
    if (next === "todo") delete userState.status[slug];
    else userState.status[slug] = next;
    saveUserState();
  }
  function isBookmarked(slug) {
    return Boolean(userState.bookmarks[slug]);
  }
  function toggleBookmark(slug) {
    if (userState.bookmarks[slug]) delete userState.bookmarks[slug];
    else userState.bookmarks[slug] = 1;
    saveUserState();
  }
  function getNote(slug) {
    return userState.notes[slug] || "";
  }
  function setNote(slug, text) {
    const trimmed = text.trim();
    if (!trimmed) delete userState.notes[slug];
    else userState.notes[slug] = text;
    saveUserState();
  }

  let filteredProblems = [];
  let cachedCompCounts = new Array(COMPANIES.length).fill(0);
  let cachedPatCounts = new Array(PATTERN_DEFS.length).fill(0);
  let cachedTopicCounts = new Array(TOPICS.length).fill(0);
  let initialized = false;

  // ── DOM Refs ──────────────────────────────────────────────────
  const $ = (id) => document.getElementById(id);
  const el = {
    datasetMeta: $("datasetMeta"),
    brandLogo: $("brandLogo"),
    accessSegment: $("accessSegment"),
    segCountAll: $("segCountAll"),
    segCountPaid: $("segCountPaid"),
    segCountFree: $("segCountFree"),
    headerProgressFill: $("headerProgressFill"),
    headerProgressText: $("headerProgressText"),
    randomBtn: $("randomBtn"),
    exportCsvBtn: $("exportCsvBtn"),
    zenModeBtn: $("zenModeBtn"),
    zenModeLabel: $("zenModeLabel"),
    backupMenuBtn: $("backupMenuBtn"),
    backupMenu: $("backupMenu"),
    exportProgressBtn: $("exportProgressBtn"),
    importProgressBtn: $("importProgressBtn"),
    resetFiltersMenuBtn: $("resetFiltersMenuBtn"),
    resetProgressBtn: $("resetProgressBtn"),
    importFileInput: $("importFileInput"),
    themeToggle: $("themeToggle"),
    themeIconSun: $("themeIconSun"),
    themeIconMoon: $("themeIconMoon"),
    mobileFilterBtn: $("mobileFilterBtn"),
    expandSidebarBtn: $("expandSidebarBtn"),
    collapseSidebarBtn: $("collapseSidebarBtn"),
    closeSidebarBtn: $("closeSidebarBtn"),
    sidebar: $("sidebar"),
    sidebarBackdrop: $("sidebarBackdrop"),
    clearFiltersBtn: $("clearFiltersBtn"),
    searchInput: $("searchInput"),
    statusFilter: $("statusFilter"),
    diffFilter: $("diffFilter"),
    windowFilter: $("windowFilter"),
    categoryFilter: $("categoryFilter"),
    sheetFilter: $("sheetFilter"),
    companyModeSwitch: $("companyModeSwitch"),
    companyModeHint: $("companyModeHint"),
    companySelCount: $("companySelCount"),
    companySearch: $("companySearch"),
    companyList: $("companyList"),
    patternModeSwitch: $("patternModeSwitch"),
    patternSelCount: $("patternSelCount"),
    patternKindFilter: $("patternKindFilter"),
    patternSearch: $("patternSearch"),
    patternList: $("patternList"),
    topicModeSwitch: $("topicModeSwitch"),
    topicSelCount: $("topicSelCount"),
    topicSearch: $("topicSearch"),
    topicList: $("topicList"),
    freqMin: $("freqMin"),
    freqMax: $("freqMax"),
    accMin: $("accMin"),
    accMax: $("accMax"),
    minCompanies: $("minCompanies"),
    ratingMin: $("ratingMin"),
    ratingMax: $("ratingMax"),
    ratedOnlyCheck: $("ratedOnlyCheck"),
    kpiTotal: $("kpiTotal"),
    kpiTotalSub: $("kpiTotalSub"),
    planBtn: $("planBtn"),
    kpiDiffBar: $("kpiDiffBar"),
    kpiEasy: $("kpiEasy"),
    kpiMed: $("kpiMed"),
    kpiHard: $("kpiHard"),
    kpiPaidCard: $("kpiPaidCard"),
    kpiPaid: $("kpiPaid"),
    kpiPaidSub: $("kpiPaidSub"),
    kpiSolved: $("kpiSolved"),
    kpiSolvedSub: $("kpiSolvedSub"),
    activePills: $("activePills"),
    viewTabs: $("viewTabs"),
    problemToolbarControls: $("problemToolbarControls"),
    hideTagsToggle: $("hideTagsToggle"),
    hideDiffToggle: $("hideDiffToggle"),
    sortSelect: $("sortSelect"),
    clearSortBtn: $("clearSortBtn"),
    zenClearBtn: $("zenClearBtn"),
    resultSummary: $("resultSummary"),
    tableView: $("tableView"),
    tableBody: $("tableBody"),
    freqColHeader: $("freqColHeader"),
    emptyState: $("emptyState"),
    emptyResetBtn: $("emptyResetBtn"),
    cardsView: $("cardsView"),
    cardsGrid: $("cardsGrid"),
    paginationBar: $("paginationBar"),
    pageSizeSelect: $("pageSizeSelect"),
    prevPageBtn: $("prevPageBtn"),
    nextPageBtn: $("nextPageBtn"),
    pageInfo: $("pageInfo"),
    patternsView: $("patternsView"),
    dirPatSearch: $("dirPatSearch"),
    dirPatKind: $("dirPatKind"),
    dirPatSort: $("dirPatSort"),
    dirPatternsBody: $("dirPatternsBody"),
    topicsView: $("topicsView"),
    dirTopicSearch: $("dirTopicSearch"),
    dirTopicSort: $("dirTopicSort"),
    dirTopicsBody: $("dirTopicsBody"),
    companiesView: $("companiesView"),
    dirCompSearch: $("dirCompSearch"),
    dirCompSort: $("dirCompSort"),
    dirCompaniesGrid: $("dirCompaniesGrid"),
    drawerBackdrop: $("drawerBackdrop"),
    detailDrawer: $("detailDrawer"),
    drawerPrevBtn: $("drawerPrevBtn"),
    drawerNextBtn: $("drawerNextBtn"),
    drawerHeaderTitle: $("drawerHeaderTitle"),
    drawerEditNoteBtn: $("drawerEditNoteBtn"),
    drawerCloseBtn: $("drawerCloseBtn"),
    drawerContent: $("drawerContent"),
    toast: $("toast"),
  };

  // ── Utilities ─────────────────────────────────────────────────
  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.remove("hidden");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.toast.classList.add("hidden"), 2600);
  }

  function ratingClass(r) {
    if (!r) return "";
    if (r < 1400) return "r-easy";
    if (r < 1800) return "r-mid";
    if (r < 2200) return "r-hard";
    return "r-elite";
  }

  function parseNum(input) {
    const v = input.value.trim();
    if (v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function debounce(fn, ms) {
    let t = null;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), ms);
    };
  }

  // Frequency metric for a problem under the active company selection & time window
  function getActiveFreq(p) {
    const wi = WIN_INDEX[state.win];
    if (state.compInclude.size === 0) {
      return p.peak[wi] || 0;
    }
    let best = 0;
    state.compInclude.forEach((ci) => {
      const vals = p.compMap.get(ci);
      if (vals && vals[wi] > best) best = vals[wi];
    });
    return best;
  }

  function getFreqHeaderLabel() {
    const wShort =
      state.win === "all" ? "All" : state.win === "gt6m" ? ">6M" : state.win.toUpperCase();
    if (state.compInclude.size === 1) {
      const [ci] = state.compInclude;
      const name = COMPANY_NAMES[ci];
      const shortName = name.length > 12 ? name.slice(0, 11) + "…" : name;
      return `Freq (${shortName} · ${wShort})`;
    }
    if (state.compInclude.size > 1) {
      return `Peak (${state.compInclude.size} co · ${wShort})`;
    }
    return `Peak Freq (${wShort})`;
  }

  function hasAnyFilter() {
    return (
      state.access !== "all" ||
      state.status !== "all" ||
      state.diffs.size > 0 ||
      state.cats.size > 0 ||
      state.sheets.size > 0 ||
      state.win !== "all" ||
      state.search.trim() !== "" ||
      state.compInclude.size > 0 ||
      state.patInclude.size > 0 ||
      state.patExclude.size > 0 ||
      state.topicInclude.size > 0 ||
      state.topicExclude.size > 0 ||
      state.freqMin !== null ||
      state.freqMax !== null ||
      state.accMin !== null ||
      state.accMax !== null ||
      state.minCompanies !== null ||
      state.ratingMin !== null ||
      state.ratingMax !== null ||
      state.ratedOnly
    );
  }

  // ── Filtering & Sorting Core ──────────────────────────────────
  function matchesBaseFilters(p, opts) {
    const skipDiff = opts && opts.skipDiff;
    const skipSheet = opts && opts.skipSheet;
    const skipComp = opts && opts.skipComp;
    const skipPat = opts && opts.skipPat;
    const skipTopic = opts && opts.skipTopic;

    if (state.access === "paid" && !p.paid) return false;
    if (state.access === "free" && p.paid) return false;

    if (state.status !== "all") {
      if (state.status === "bookmarked") {
        if (!isBookmarked(p.slug)) return false;
      } else if (getStatus(p.slug) !== state.status) {
        return false;
      }
    }

    if (!skipDiff && state.diffs.size > 0 && !state.diffs.has(p.diff)) return false;
    if (state.cats.size > 0 && !state.cats.has(p.catIdx)) return false;
    if (!skipSheet && state.sheets.size > 0) {
      let inSheet = false;
      for (const sid of state.sheets) {
        const sh = SHEET_BY_ID.get(sid);
        if (sh && sh.slugs.has(p.slug)) {
          inSheet = true;
          break;
        }
      }
      if (!inSheet) return false;
    }

    const wi = WIN_INDEX[state.win];
    if (state.win !== "all" && p.peak[wi] <= 0) return false;

    if (state.search.trim()) {
      const tokens = state.search.trim().toLowerCase().split(/\s+/);
      for (let i = 0; i < tokens.length; i++) {
        if (!p.searchText.includes(tokens[i])) return false;
      }
    }

    if (!skipComp && state.compInclude.size > 0) {
      let hitCount = 0;
      let anyTimeHitCount = 0;
      for (const ci of state.compInclude) {
        const vals = p.compMap.get(ci);
        if (vals) {
          anyTimeHitCount++;
          if (state.win === "all" || vals[wi] > 0) hitCount++;
        }
      }
      if (state.compMode === "all") {
        if (hitCount !== state.compInclude.size) return false;
      } else if (state.compMode === "xor") {
        if (state.compInclude.size >= 2) {
          if (hitCount === 0 || anyTimeHitCount === state.compInclude.size) return false;
        } else if (hitCount === 0) {
          return false;
        }
      } else {
        if (hitCount === 0) return false;
      }
    }

    if (!skipPat) {
      if (state.patExclude.size > 0) {
        for (const pi of state.patExclude) {
          if (p.patSet.has(pi)) return false;
        }
      }
      if (state.patInclude.size > 0) {
        if (state.patMode === "all") {
          for (const pi of state.patInclude) {
            if (!p.patSet.has(pi)) return false;
          }
        } else {
          let matched = false;
          for (const pi of state.patInclude) {
            if (p.patSet.has(pi)) {
              matched = true;
              break;
            }
          }
          if (!matched) return false;
        }
      }
    }

    if (!skipTopic) {
      if (state.topicExclude.size > 0) {
        for (const ti of state.topicExclude) {
          if (p.tagSet.has(ti)) return false;
        }
      }
      if (state.topicInclude.size > 0) {
        if (state.topicMode === "all") {
          for (const ti of state.topicInclude) {
            if (!p.tagSet.has(ti)) return false;
          }
        } else {
          let matched = false;
          for (const ti of state.topicInclude) {
            if (p.tagSet.has(ti)) {
              matched = true;
              break;
            }
          }
          if (!matched) return false;
        }
      }
    }

    if (state.minCompanies !== null && p.compCount < state.minCompanies) return false;
    if (state.accMin !== null && p.acc < state.accMin) return false;
    if (state.accMax !== null && p.acc > state.accMax) return false;

    if (state.ratedOnly && p.rating <= 0) return false;
    if (state.ratingMin !== null && (p.rating <= 0 || p.rating < state.ratingMin)) return false;
    if (state.ratingMax !== null && (p.rating <= 0 || p.rating > state.ratingMax)) return false;

    if (state.freqMin !== null || state.freqMax !== null) {
      const f = getActiveFreq(p);
      if (state.freqMin !== null && f < state.freqMin) return false;
      if (state.freqMax !== null && f > state.freqMax) return false;
    }

    return true;
  }

  function recompute(resetPage) {
    if (resetPage) state.page = 1;

    const list = [];
    const diffCounts = [0, 0, 0];
    const sheetCounts = new Map(SHEETS.map((s) => [s.id, 0]));
    cachedCompCounts.fill(0);
    cachedPatCounts.fill(0);
    cachedTopicCounts.fill(0);
    const wi = WIN_INDEX[state.win];

    for (let i = 0; i < PROBLEMS.length; i++) {
      const p = PROBLEMS[i];
      if (matchesBaseFilters(p)) {
        list.push(p);
      }
      if (matchesBaseFilters(p, { skipDiff: true })) {
        diffCounts[p.diff]++;
      }
      if (SHEETS.length > 0 && matchesBaseFilters(p, { skipSheet: true })) {
        for (let j = 0; j < SHEETS.length; j++) {
          const sh = SHEETS[j];
          if (sh.slugs.has(p.slug)) sheetCounts.set(sh.id, sheetCounts.get(sh.id) + 1);
        }
      }
      if (matchesBaseFilters(p, { skipComp: true })) {
        for (let j = 0; j < p.companies.length; j++) {
          const e = p.companies[j];
          if (state.win === "all" || (e[wi + 1] || 0) > 0) {
            cachedCompCounts[e[0]]++;
          }
        }
      }
      if (matchesBaseFilters(p, { skipPat: true })) {
        for (let j = 0; j < p.pats.length; j++) {
          cachedPatCounts[p.pats[j]]++;
        }
      }
      if (matchesBaseFilters(p, { skipTopic: true })) {
        for (let j = 0; j < p.tags.length; j++) {
          cachedTopicCounts[p.tags[j]]++;
        }
      }
    }

    const dir = state.sortDir === "asc" ? 1 : -1;
    const sb = state.sortBy;
    list.sort((a, b) => {
      let cmp = 0;
      if (sb === "freq") {
        cmp = getActiveFreq(a) - getActiveFreq(b);
      } else if (sb === "companies") {
        cmp = a.compCount - b.compCount;
      } else if (sb === "id") {
        const ai = a.id || 999999;
        const bi = b.id || 999999;
        cmp = ai - bi;
      } else if (sb === "title") {
        cmp = a.title.localeCompare(b.title);
      } else if (sb === "diff") {
        cmp = a.diff - b.diff;
      } else if (sb === "acc") {
        cmp = a.acc - b.acc;
      } else if (sb === "rating") {
        const ar = a.rating || (dir === -1 ? -1 : 99999);
        const br = b.rating || (dir === -1 ? -1 : 99999);
        cmp = ar - br;
      }
      if (cmp !== 0) return cmp * dir;
      return b.compCount - a.compCount || (a.id || 999999) - (b.id || 999999);
    });

    filteredProblems = list;

    renderHeaderProgress();
    renderDiffFacetCounts(diffCounts);
    renderCategoryChips();
    renderSheetChips(sheetCounts);
    renderCompanyFacet();
    renderPatternFacet();
    renderTopicFacet();
    renderKPIs();
    renderActivePills();
    renderSortHeaders();

    if (state.view === "table" || state.view === "cards") {
      renderProblemViews();
    } else if (state.view === "patterns") {
      renderPatternsDirectory();
    } else if (state.view === "topics") {
      renderTopicsDirectory();
    } else if (state.view === "companies") {
      renderCompaniesDirectory();
    }

    el.clearFiltersBtn.classList.toggle("hidden", !hasAnyFilter());
    if (el.zenClearBtn) {
      const canReset = hasAnyFilter() || state.sortBy !== "companies" || state.sortDir !== "desc";
      el.zenClearBtn.classList.toggle("hidden", !canReset);
    }
    if (initialized) {
      saveUserState();
    }
    syncUrlHash();
  }

  // ── Rendering Helpers ─────────────────────────────────────────
  function renderHeaderProgress() {
    let solved = 0;
    for (let i = 0; i < PROBLEMS.length; i++) {
      if (getStatus(PROBLEMS[i].slug) === "solved") solved++;
    }
    const total = PROBLEMS.length;
    const pct = total ? (solved / total) * 100 : 0;
    el.headerProgressFill.style.width = `${pct.toFixed(1)}%`;
    el.headerProgressText.textContent = `${solved.toLocaleString()} / ${total.toLocaleString()}`;
  }

  function renderDiffFacetCounts(counts) {
    el.diffFilter.querySelectorAll(".diff-btn").forEach((btn) => {
      const d = Number(btn.dataset.diff);
      btn.classList.toggle("active", state.diffs.has(d));
      const span = btn.querySelector(".cnt");
      if (span) span.textContent = counts[d].toLocaleString();
    });
  }

  function renderCategoryChips() {
    const html = CATEGORIES.map((name, ci) => {
      const active = state.cats.has(ci) ? "active" : "";
      return `<button class="chip ${active}" data-cat="${ci}">${esc(name)}</button>`;
    }).join("");
    el.categoryFilter.innerHTML = html;
  }

  function renderSheetChips(sheetCounts) {
    if (!el.sheetFilter) return;
    if (SHEETS.length === 0) {
      el.sheetFilter.innerHTML = `<span class="facet-empty">No sheets loaded</span>`;
      return;
    }
    el.sheetFilter.innerHTML = SHEETS.map((sh) => {
      const active = state.sheets.has(sh.id) ? "active" : "";
      const cnt = sheetCounts ? sheetCounts.get(sh.id) || 0 : sh.slugs.size;
      return `<button type="button" class="chip sheet-chip ${active}" data-sheet="${esc(sh.id)}" title="${esc(sh.desc)}">${esc(sh.name)} <span class="cnt">${cnt}</span></button>`;
    }).join("");
  }

  function renderCompanyFacet() {
    el.companySelCount.textContent = String(state.compInclude.size);
    el.companySelCount.classList.toggle("hidden", state.compInclude.size === 0);

    if (el.companyModeHint) {
      if (state.compMode === "xor" && state.compInclude.size < 2) {
        el.companyModeHint.textContent = "Select 2+ companies to exclude overlap.";
        el.companyModeHint.classList.remove("hidden");
      } else if (state.compMode === "all" && state.compInclude.size < 2) {
        el.companyModeHint.textContent = "Select 2+ companies to show overlap.";
        el.companyModeHint.classList.remove("hidden");
      } else {
        el.companyModeHint.textContent = "";
        el.companyModeHint.classList.add("hidden");
      }
    }

    const q = state.compSearch.trim().toLowerCase();
    const indices = [];
    for (let i = 0; i < COMPANIES.length; i++) {
      if (q && !COMPANY_NAMES[i].toLowerCase().includes(q)) continue;
      if (state.compInclude.has(i) || cachedCompCounts[i] > 0 || q) {
        indices.push(i);
      }
    }
    indices.sort((a, b) => {
      const sa = state.compInclude.has(a) ? 1 : 0;
      const sb = state.compInclude.has(b) ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return cachedCompCounts[b] - cachedCompCounts[a] || COMPANY_NAMES[a].localeCompare(COMPANY_NAMES[b]);
    });

    const limit = q ? 120 : 80;
    const shown = indices.slice(0, limit);
    if (shown.length === 0) {
      el.companyList.innerHTML = `<div class="facet-empty">No matching companies</div>`;
      return;
    }
    const rows = shown
      .map((ci) => {
        const sel = state.compInclude.has(ci) ? "selected" : "";
        return `<div class="facet-row ${sel}" data-ci="${ci}" title="${esc(COMPANY_NAMES[ci])}">
          <span class="facet-name">${esc(COMPANY_NAMES[ci])}</span>
          <span class="facet-cnt">${cachedCompCounts[ci]}</span>
        </div>`;
      })
      .join("");
    const tail =
      indices.length > limit
        ? `<div class="facet-empty">+${indices.length - limit} more — type to search</div>`
        : "";
    el.companyList.innerHTML = rows + tail;
  }

  function renderPatternFacet() {
    const selTotal = state.patInclude.size + state.patExclude.size;
    el.patternSelCount.textContent = String(selTotal);
    el.patternSelCount.classList.toggle("hidden", selTotal === 0);

    const q = state.patSearch.trim().toLowerCase();
    const indices = [];
    for (let i = 0; i < PATTERN_DEFS.length; i++) {
      const def = PATTERN_DEFS[i];
      const pinned = state.patInclude.has(i) || state.patExclude.has(i);
      if (!pinned && state.patKind !== "all" && def.kind !== state.patKind) continue;
      if (q && !def.name.toLowerCase().includes(q) && !def.desc.toLowerCase().includes(q)) continue;
      indices.push(i);
    }
    indices.sort((a, b) => {
      const sa = state.patInclude.has(a) || state.patExclude.has(a) ? 1 : 0;
      const sb = state.patInclude.has(b) || state.patExclude.has(b) ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return cachedPatCounts[b] - cachedPatCounts[a] || PATTERN_DEFS[a].name.localeCompare(PATTERN_DEFS[b].name);
    });

    if (indices.length === 0) {
      el.patternList.innerHTML = `<div class="facet-empty">No matching patterns</div>`;
      return;
    }
    el.patternList.innerHTML = indices
      .map((pi) => {
        const def = PATTERN_DEFS[pi];
        const inc = state.patInclude.has(pi);
        const exc = state.patExclude.has(pi);
        const cls = inc ? "selected" : exc ? "excluded" : "";
        const heur = def.kind === "heuristic" ? `<span class="facet-heur-mark" title="Heuristic rule">~</span>` : "";
        return `<div class="facet-row ${cls}" data-pi="${pi}" title="${esc(def.desc)} · Click to include · − to exclude">
          <span class="facet-name">${esc(def.name)}${heur}</span>
          <span class="facet-cnt">${cachedPatCounts[pi]}</span>
          <button type="button" class="facet-excl-btn" data-excl-pi="${pi}" title="${exc ? "Remove exclusion" : "Exclude pattern"}">−</button>
        </div>`;
      })
      .join("");
  }

  function renderTopicFacet() {
    const selTotal = state.topicInclude.size + state.topicExclude.size;
    el.topicSelCount.textContent = String(selTotal);
    el.topicSelCount.classList.toggle("hidden", selTotal === 0);

    const q = state.topicSearch.trim().toLowerCase();
    const indices = [];
    for (let i = 0; i < TOPICS.length; i++) {
      if (q && !TOPICS[i].toLowerCase().includes(q)) continue;
      indices.push(i);
    }
    indices.sort((a, b) => {
      const sa = state.topicInclude.has(a) || state.topicExclude.has(a) ? 1 : 0;
      const sb = state.topicInclude.has(b) || state.topicExclude.has(b) ? 1 : 0;
      if (sa !== sb) return sb - sa;
      return cachedTopicCounts[b] - cachedTopicCounts[a] || TOPICS[a].localeCompare(TOPICS[b]);
    });

    if (indices.length === 0) {
      el.topicList.innerHTML = `<div class="facet-empty">No matching topics</div>`;
      return;
    }
    el.topicList.innerHTML = indices
      .map((ti) => {
        const inc = state.topicInclude.has(ti);
        const exc = state.topicExclude.has(ti);
        const cls = inc ? "selected" : exc ? "excluded" : "";
        return `<div class="facet-row ${cls}" data-ti="${ti}" title="Click to include · click − to exclude">
          <span class="facet-name">${esc(TOPICS[ti])}</span>
          <span class="facet-cnt">${cachedTopicCounts[ti]}</span>
          <button type="button" class="facet-excl-btn" data-excl-ti="${ti}" title="${exc ? "Remove exclusion" : "Exclude topic"}">−</button>
        </div>`;
      })
      .join("");
  }

  function renderKPIs() {
    const list = filteredProblems;
    const n = list.length;
    let e = 0,
      m = 0,
      h = 0,
      paid = 0,
      solved = 0;
    for (let i = 0; i < n; i++) {
      const p = list[i];
      if (p.diff === 0) e++;
      else if (p.diff === 1) m++;
      else h++;
      if (p.paid) paid++;
      if (getStatus(p.slug) === "solved") solved++;
    }

    el.kpiTotal.textContent = n.toLocaleString();
    el.kpiTotalSub.textContent = `of ${PROBLEMS.length.toLocaleString()}`;
    if (el.planBtn) el.planBtn.disabled = n === 0;
    el.kpiEasy.textContent = e.toLocaleString();
    el.kpiMed.textContent = m.toLocaleString();
    el.kpiHard.textContent = h.toLocaleString();

    const segs = el.kpiDiffBar.querySelectorAll(".seg");
    segs[0].style.width = n ? `${(e / n) * 100}%` : "0%";
    segs[1].style.width = n ? `${(m / n) * 100}%` : "0%";
    segs[2].style.width = n ? `${(h / n) * 100}%` : "0%";

    el.kpiPaid.textContent = paid.toLocaleString();
    el.kpiPaidSub.textContent = n ? `${((paid / n) * 100).toFixed(1)}%` : "0%";
    el.kpiSolved.textContent = solved.toLocaleString();
    el.kpiSolvedSub.textContent = n ? `${((solved / n) * 100).toFixed(1)}%` : "0%";
  }

  function renderActivePills() {
    const pills = [];
    const add = (label, key, cls = "") =>
      pills.push(
        `<span class="pill-filter ${cls}">${esc(label)} <button type="button" data-rm="${esc(key)}" aria-label="Remove filter">×</button></span>`
      );

    if (state.access === "paid") add("Paid-Only (Locked)", "access", "gold");
    if (state.access === "free") add("Free Only", "access");
    if (state.status !== "all") add(`Status: ${state.status}`, "status");
    if (state.win !== "all") add(`Window: ${WIN_LABELS[state.win]}`, "win");
    if (state.search.trim()) add(`Search: "${state.search.trim()}"`, "search");

    state.diffs.forEach((d) => add(DIFF_LABELS[d], `diff:${d}`));
    state.cats.forEach((ci) => add(`Category: ${CATEGORIES[ci]}`, `cat:${ci}`));
    state.sheets.forEach((sid) => {
      const sh = SHEET_BY_ID.get(sid);
      if (sh) add(`Sheet: ${sh.name}`, `sheet:${sid}`);
    });
    state.compInclude.forEach((ci) => add(COMPANY_NAMES[ci], `comp:${ci}`));
    if (state.compInclude.size >= 2 && state.compMode === "all") {
      add("Companies: ∩ Common", "cmode");
    } else if (state.compInclude.size >= 2 && state.compMode === "xor") {
      add("Companies: Δ Exclusive", "cmode");
    }
    state.patInclude.forEach((pi) => {
      const prefix = PATTERN_DEFS[pi].kind === "heuristic" ? "~ " : "";
      add(`Pattern: ${prefix}${PATTERN_NAMES[pi]}`, `pat:${pi}`);
    });
    state.patExclude.forEach((pi) => add(`NOT Pattern: ${PATTERN_NAMES[pi]}`, `xpat:${pi}`, "exclude"));
    state.topicInclude.forEach((ti) => add(TOPICS[ti], `topic:${ti}`));
    state.topicExclude.forEach((ti) => add(`NOT ${TOPICS[ti]}`, `xtopic:${ti}`, "exclude"));

    if (state.freqMin !== null || state.freqMax !== null) {
      add(`Freq: ${state.freqMin ?? 0}–${state.freqMax ?? 100}`, "freq");
    }
    if (state.accMin !== null || state.accMax !== null) {
      add(`Accept: ${state.accMin ?? 0}%–${state.accMax ?? 100}%`, "acc");
    }
    if (state.minCompanies !== null) {
      add(`Companies ≥ ${state.minCompanies}`, "mincomp");
    }
    if (state.ratedOnly || state.ratingMin !== null || state.ratingMax !== null) {
      const rTxt =
        state.ratingMin !== null || state.ratingMax !== null
          ? `Rating: ${state.ratingMin ?? "any"}–${state.ratingMax ?? "any"}`
          : "Rated only";
      add(rTxt, "rating");
    }

    if (pills.length === 0) {
      el.activePills.classList.add("hidden");
      el.activePills.innerHTML = "";
    } else {
      el.activePills.classList.remove("hidden");
      el.activePills.innerHTML =
        pills.join("") + `<button type="button" class="link-btn" data-rm="ALL">Clear all</button>`;
    }
  }

  function renderSortHeaders() {
    el.freqColHeader.innerHTML = `${esc(getFreqHeaderLabel())} <span class="sort-arrow"></span>`;
    document.querySelectorAll(".data-table thead th.sortable").forEach((th) => {
      const s = th.dataset.sort;
      const arrow = th.querySelector(".sort-arrow");
      if (!arrow) return;
      arrow.textContent = s === state.sortBy ? (state.sortDir === "asc" ? "↑" : "↓") : "";
    });
    const combined = `${state.sortBy}:${state.sortDir}`;
    if ([...el.sortSelect.options].some((o) => o.value === combined)) {
      el.sortSelect.value = combined;
    }
    if (el.clearSortBtn) {
      el.clearSortBtn.classList.toggle("hidden", combined === "companies:desc");
    }
  }

  function renderProblemViews() {
    const total = filteredProblems.length;
    const totalPages = Math.max(1, Math.ceil(total / state.pageSize));
    if (state.page > totalPages) state.page = totalPages;
    if (state.page < 1) state.page = 1;

    const start = (state.page - 1) * state.pageSize;
    const end = Math.min(total, start + state.pageSize);
    const slice = filteredProblems.slice(start, end);

    el.resultSummary.textContent = total
      ? `${(start + 1).toLocaleString()}–${end.toLocaleString()} of ${total.toLocaleString()}`
      : "0 results";
    el.pageInfo.textContent = `Page ${state.page} / ${totalPages}`;
    el.prevPageBtn.disabled = state.page <= 1;
    el.nextPageBtn.disabled = state.page >= totalPages;

    const isEmpty = total === 0;
    el.emptyState.classList.toggle("hidden", !isEmpty);
    el.paginationBar.classList.toggle("hidden", isEmpty);

    if (state.view === "table") {
      renderTableRows(slice);
    } else {
      renderCards(slice);
    }
  }

  function lockBadgeHtml() {
    return `<span class="lock-badge" title="Paid-Only (Locked)">
      <svg width="9" height="9" viewBox="0 0 24 24" fill="currentColor"><path d="M17 11V7a5 5 0 0 0-10 0v4H5a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-2zm-8-4a3 3 0 0 1 6 0v4H9V7z"/></svg>
      Locked
    </span>`;
  }

  function statusGlyph(st) {
    if (st === "solved") return "✓";
    if (st === "attempted") return "·";
    return "";
  }

  function renderTopCompaniesInline(p, maxShown) {
    const wi = WIN_INDEX[state.win];
    let entries = p.companies;
    if (state.win !== "all" || state.compInclude.size > 0) {
      entries = p.companies.slice().sort((a, b) => {
        const as = state.compInclude.has(a[0]) ? 1 : 0;
        const bs = state.compInclude.has(b[0]) ? 1 : 0;
        if (as !== bs) return bs - as;
        return (b[wi + 1] || 0) - (a[wi + 1] || 0) || (b[1] || 0) - (a[1] || 0);
      });
    }
    const shown = entries.slice(0, maxShown);
    const pills = shown
      .map((e) => {
        const name = COMPANY_NAMES[e[0]];
        return `<button type="button" class="mini-pill comp" data-qcomp="${e[0]}" title="Filter by ${esc(name)}">${esc(name)}</button>`;
      })
      .join("");
    const rem = entries.length - shown.length;
    const more =
      rem > 0
        ? `<button type="button" class="mini-pill more" data-open="${esc(p.slug)}" title="View all ${entries.length} companies">+${rem}</button>`
        : "";
    return `<div class="pill-list"><span class="comp-count-pill" title="Asked by ${p.compCount} companies">${p.compCount}</span>${pills}${more}</div>`;
  }

  function renderTagsInline(p, maxShown) {
    if (state.hideTags) {
      return `<span class="tags-hidden-msg">Hidden (spoiler-free)</span>`;
    }
    if (p.tags.length === 0) {
      return `<span class="tags-hidden-msg">${esc(p.catName)}</span>`;
    }
    const shown = p.tags.slice(0, maxShown);
    const pills = shown
      .map(
        (ti) =>
          `<button type="button" class="mini-pill" data-qtopic="${ti}" title="Filter by ${esc(TOPICS[ti])}">${esc(TOPICS[ti])}</button>`
      )
      .join("");
    const rem = p.tags.length - shown.length;
    const more =
      rem > 0
        ? `<button type="button" class="mini-pill more" data-open="${esc(p.slug)}">+${rem}</button>`
        : "";
    return `<div class="pill-list">${pills}${more}</div>`;
  }

  function renderDiffPill(diff) {
    if (state.hideDiff) {
      return `<span class="tags-hidden-msg" title="Difficulty hidden (spoiler-free)">Hidden</span>`;
    }
    return `<span class="diff-pill ${DIFF_CLASSES[diff]}">${DIFF_LABELS[diff]}</span>`;
  }

  function renderTableRows(slice) {
    el.tableBody.innerHTML = slice
      .map((p) => {
        const st = getStatus(p.slug);
        const bm = isBookmarked(p.slug);
        const f = getActiveFreq(p);
        const hasNote = Boolean(getNote(p.slug));
        const dCls = DIFF_CLASSES[p.diff];
        const catChip = p.catName !== "Algorithms" ? `<span class="cat-badge">${esc(p.catName)}</span>` : "";
        const solChip = p.sol
          ? `<a class="sol-link" href="${esc(SOL_BASE + p.sol)}" target="_blank" rel="noopener noreferrer" title="Open community solution on GitHub (doocs/leetcode)">Sol</a>`
          : "";
        const ratingHtml = p.rating
          ? `<span class="rating-pill ${ratingClass(p.rating)}" title="${esc(p.contest)}">${p.rating}</span>`
          : `<span class="rating-none">—</span>`;
        const statusLabel =
          st === "solved"
            ? "Solved — click: todo · right-click: attempted"
            : st === "attempted"
            ? "Attempted — click: solved · right-click: todo"
            : "Todo — click: solved · right-click: attempted";
        const starLabel = bm ? "Remove bookmark" : "Bookmark problem";

        return `<tr class="${st === "solved" ? "is-solved" : ""}" data-row-slug="${esc(p.slug)}">
          <td class="col-status">
            <button type="button" class="status-btn ${st}" data-toggle-status="${esc(p.slug)}" title="${statusLabel}" aria-label="${statusLabel}">${statusGlyph(st)}</button>
          </td>
          <td class="col-star">
            <button type="button" class="star-btn ${bm ? "active" : ""}" data-toggle-bm="${esc(p.slug)}" title="${starLabel}" aria-label="${starLabel}">${bm ? "★" : "☆"}</button>
          </td>
          <td class="col-id">${p.id || "—"}</td>
          <td class="col-title">
            <div class="title-cell">
              <div class="title-line">
                <a class="problem-link" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.title)}</a>
                ${hasNote ? '<span class="note-dot" title="Has personal notes">●</span>' : ""}
              </div>
              <div class="title-sub">
                ${p.paid ? lockBadgeHtml() : ""}
                ${catChip}
                ${solChip}
                ${renderTagsInline(p, 3)}
              </div>
            </div>
          </td>
          <td class="col-diff">${renderDiffPill(p.diff)}</td>
          <td class="col-rating">${ratingHtml}</td>
          <td class="col-acc">${p.acc.toFixed(1)}%</td>
          <td class="col-freq">
            <div class="freq-cell">
              <div class="freq-top"><span>${f.toFixed(1)}</span></div>
              <div class="freq-bar"><div class="freq-bar-fill" style="width:${Math.min(100, f)}%"></div></div>
            </div>
          </td>
          <td class="col-comps">${renderTopCompaniesInline(p, 2)}</td>
          <td class="col-act">
            <button type="button" class="icon-btn note-row-btn ${hasNote ? "has-note" : ""}" data-open-notes="${esc(p.slug)}" title="${hasNote ? "Open notes (saved)" : "Add notes"}" aria-label="${hasNote ? "Open notes" : "Add notes"}">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>
            </button>
          </td>
        </tr>`;
      })
      .join("");
  }

  function renderCards(slice) {
    el.cardsGrid.innerHTML = slice
      .map((p) => {
        const st = getStatus(p.slug);
        const bm = isBookmarked(p.slug);
        const f = getActiveFreq(p);
        const dCls = DIFF_CLASSES[p.diff];
        const statusLabel =
          st === "solved"
            ? "Solved — click: todo · right-click: attempted"
            : st === "attempted"
            ? "Attempted — click: solved · right-click: todo"
            : "Todo — click: solved · right-click: attempted";
        const starLabel = bm ? "Remove bookmark" : "Bookmark problem";
        return `<article class="prob-card ${st === "solved" ? "is-solved" : ""}" data-row-slug="${esc(p.slug)}">
          <div class="prob-card-head">
            <div class="prob-card-title-row">
              <button type="button" class="status-btn ${st}" data-toggle-status="${esc(p.slug)}" title="${statusLabel}" aria-label="${statusLabel}">${statusGlyph(st)}</button>
              <div>
                <a class="prob-card-title" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${p.id ? p.id + ". " : ""}${esc(p.title)}</a>
              </div>
            </div>
            <button type="button" class="star-btn ${bm ? "active" : ""}" data-toggle-bm="${esc(p.slug)}" title="${starLabel}" aria-label="${starLabel}">${bm ? "★" : "☆"}</button>
          </div>
          <div class="prob-card-meta">
            ${renderDiffPill(p.diff)}
            ${p.paid ? lockBadgeHtml() : ""}
            ${p.catName !== "Algorithms" ? `<span class="cat-badge">${esc(p.catName)}</span>` : ""}
            ${p.rating ? `<span class="rating-pill ${ratingClass(p.rating)}">${p.rating}</span>` : ""}
          </div>
          <div class="prob-card-stats">
            <div><div class="card-stat-lbl">Freq</div><div class="card-stat-val">${f.toFixed(1)}</div></div>
            <div><div class="card-stat-lbl">Accept</div><div class="card-stat-val">${p.acc.toFixed(1)}%</div></div>
            <div><div class="card-stat-lbl">Companies</div><div class="card-stat-val">${p.compCount}</div></div>
          </div>
          ${renderTagsInline(p, 4)}
          <div class="prob-card-foot">
            ${renderTopCompaniesInline(p, 2)}
            <button type="button" class="btn btn-sm ${getNote(p.slug) ? "zen-active" : ""}" data-open-notes="${esc(p.slug)}" title="${getNote(p.slug) ? "Open saved notes" : "Add notes"}">Notes</button>
          </div>
        </article>`;
      })
      .join("");
  }

  // ── Directory Views ───────────────────────────────────────────
  function renderPatternsDirectory() {
    const q = state.dirPatSearch.trim().toLowerCase();
    const kindFilter = state.dirPatKind;
    const [key, dir] = state.dirPatSort.split(":");
    const mult = dir === "asc" ? 1 : -1;

    const rows = PATTERN_BASE.filter(
      (pt) =>
        (kindFilter === "all" || pt.kind === kindFilter) &&
        (!q || pt.name.toLowerCase().includes(q) || pt.desc.toLowerCase().includes(q))
    ).map((pt) => {
      let solved = 0;
      for (let i = 0; i < pt.slugs.length; i++) {
        if (getStatus(pt.slugs[i]) === "solved") solved++;
      }
      const avgRating = pt.ratingCnt ? Math.round(pt.ratingSum / pt.ratingCnt) : 0;
      const solvedPct = pt.total ? (solved / pt.total) * 100 : 0;
      return { ...pt, solved, solvedPct, avgRating };
    });

    rows.sort((a, b) => {
      if (key === "name") return a.name.localeCompare(b.name) * mult;
      if (key === "paid") return (a.paid - b.paid) * mult || b.total - a.total;
      if (key === "solved") return (a.solvedPct - b.solvedPct) * mult || b.total - a.total;
      if (key === "rating") return (a.avgRating - b.avgRating) * mult || b.total - a.total;
      return (a.total - b.total) * mult;
    });

    el.dirPatternsBody.innerHTML = rows
      .map((pt) => {
        const [e, m, h] = pt.diffs;
        const pct = (v) => (pt.total ? (v / pt.total) * 100 : 0);
        const badge =
          pt.kind === "exact"
            ? `<span class="pat-badge exact">Exact</span>`
            : `<span class="pat-badge heur">~ Heuristic</span>`;
        return `<tr data-dir-pat="${pt.pi}">
          <td><b>${esc(pt.name)}</b><div class="pat-sub">${esc(pt.desc)}</div></td>
          <td>${badge}</td>
          <td class="num">${pt.total.toLocaleString()}</td>
          <td class="num" style="color:${pt.paid ? "var(--gold)" : "var(--text-muted)"}">${pt.paid.toLocaleString()}</td>
          <td>
            <div class="dir-mix-bar" title="Easy ${e} · Medium ${m} · Hard ${h}">
              <div class="e" style="width:${pct(e)}%"></div>
              <div class="m" style="width:${pct(m)}%"></div>
              <div class="h" style="width:${pct(h)}%"></div>
            </div>
          </td>
          <td class="num">${pt.avgRating || "—"}</td>
          <td>
            <div class="dir-prog">
              <div class="dir-prog-bar"><div class="dir-prog-fill" style="width:${pt.solvedPct.toFixed(1)}%"></div></div>
              <span>${pt.solved.toLocaleString()}/${pt.total.toLocaleString()}</span>
            </div>
          </td>
        </tr>`;
      })
      .join("");
  }

  function renderTopicsDirectory() {
    const q = state.dirTopicSearch.trim().toLowerCase();
    const [key, dir] = state.dirTopicSort.split(":");
    const mult = dir === "asc" ? 1 : -1;

    const rows = TOPIC_BASE.filter((t) => !q || t.name.toLowerCase().includes(q)).map((t) => {
      let solved = 0;
      for (let i = 0; i < t.slugs.length; i++) {
        if (getStatus(t.slugs[i]) === "solved") solved++;
      }
      const avgRating = t.ratingCnt ? Math.round(t.ratingSum / t.ratingCnt) : 0;
      const solvedPct = t.total ? (solved / t.total) * 100 : 0;
      return { ...t, solved, solvedPct, avgRating };
    });

    rows.sort((a, b) => {
      if (key === "name") return a.name.localeCompare(b.name) * mult;
      if (key === "paid") return (a.paid - b.paid) * mult || b.total - a.total;
      if (key === "solved") return (a.solvedPct - b.solvedPct) * mult || b.total - a.total;
      if (key === "rating") return (a.avgRating - b.avgRating) * mult || b.total - a.total;
      return (a.total - b.total) * mult;
    });

    el.dirTopicsBody.innerHTML = rows
      .map((t) => {
        const [e, m, h] = t.diffs;
        return `<tr data-dir-topic="${t.ti}">
          <td><b>${esc(t.name)}</b></td>
          <td class="num">${t.total.toLocaleString()}</td>
          <td class="num" style="color:${t.paid ? "var(--gold)" : "var(--text-muted)"}">${t.paid.toLocaleString()}</td>
          <td>
            <div class="dir-mix-bar" title="Easy ${e} · Medium ${m} · Hard ${h}">
              <div class="e" style="width:${(e / t.total) * 100}%"></div>
              <div class="m" style="width:${(m / t.total) * 100}%"></div>
              <div class="h" style="width:${(h / t.total) * 100}%"></div>
            </div>
          </td>
          <td class="num">${t.avgRating || "—"}</td>
          <td>
            <div class="dir-prog">
              <div class="dir-prog-bar"><div class="dir-prog-fill" style="width:${t.solvedPct.toFixed(1)}%"></div></div>
              <span>${t.solved.toLocaleString()}/${t.total.toLocaleString()}</span>
            </div>
          </td>
        </tr>`;
      })
      .join("");
  }

  function renderCompaniesDirectory() {
    const q = state.dirCompSearch.trim().toLowerCase();
    const [key, dir] = state.dirCompSort.split(":");
    const mult = dir === "asc" ? 1 : -1;

    const rows = COMPANIES.map((c, ci) => {
      let solved = 0;
      const slugs = COMP_SLUGS[ci];
      for (let i = 0; i < slugs.length; i++) {
        if (getStatus(slugs[i]) === "solved") solved++;
      }
      return {
        ci,
        name: c[0],
        total: c[1],
        r30d: c[3],
        r3m: c[4],
        r6m: c[5],
        paid: c[7],
        solved,
        solvedPct: c[1] ? (solved / c[1]) * 100 : 0,
      };
    }).filter((c) => !q || c.name.toLowerCase().includes(q));

    rows.sort((a, b) => {
      if (key === "name") return a.name.localeCompare(b.name) * mult;
      if (key === "30d") return (a.r30d - b.r30d) * mult || b.total - a.total;
      if (key === "3m") return (a.r3m - b.r3m) * mult || b.total - a.total;
      if (key === "6m") return (a.r6m - b.r6m) * mult || b.total - a.total;
      if (key === "paid") return (a.paid - b.paid) * mult || b.total - a.total;
      if (key === "solved") return (a.solvedPct - b.solvedPct) * mult || b.total - a.total;
      return (a.total - b.total) * mult;
    });

    el.dirCompaniesGrid.innerHTML = rows
      .map(
        (c) => `<button type="button" class="comp-card" data-dir-comp="${c.ci}">
          <div class="comp-card-top">
            <span class="comp-card-name" title="${esc(c.name)}">${esc(c.name)}</span>
            <span class="comp-card-total">${c.total.toLocaleString()}</span>
          </div>
          <div class="comp-card-windows">
            <span>30d <b>${c.r30d.toLocaleString()}</b></span>
            <span>3m <b>${c.r3m.toLocaleString()}</b></span>
            <span>6m <b>${c.r6m.toLocaleString()}</b></span>
            ${c.paid ? `<span class="gold">★ ${c.paid.toLocaleString()}</span>` : ""}
          </div>
          <div class="dir-prog">
            <div class="dir-prog-bar" style="flex:1"><div class="dir-prog-fill" style="width:${c.solvedPct.toFixed(1)}%"></div></div>
            <span>${c.solved.toLocaleString()}/${c.total.toLocaleString()}</span>
          </div>
        </button>`
      )
      .join("");
  }

  // ── View Switching ────────────────────────────────────────────
  function setView(view) {
    state.view = view;
    el.viewTabs.querySelectorAll(".tab-btn").forEach((b) => {
      const active = b.dataset.view === view;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", String(active));
    });
    const isProbView = view === "table" || view === "cards";
    el.tableView.classList.toggle("hidden", view !== "table");
    el.cardsView.classList.toggle("hidden", view !== "cards");
    el.patternsView.classList.toggle("hidden", view !== "patterns");
    el.topicsView.classList.toggle("hidden", view !== "topics");
    el.companiesView.classList.toggle("hidden", view !== "companies");
    el.problemToolbarControls.classList.toggle("hidden", !isProbView);
    el.paginationBar.classList.toggle("hidden", !isProbView || filteredProblems.length === 0);

    if (isProbView) renderProblemViews();
    else if (view === "patterns") renderPatternsDirectory();
    else if (view === "topics") renderTopicsDirectory();
    else if (view === "companies") renderCompaniesDirectory();
    if (initialized) saveUserState();
    syncUrlHash();
  }

  // ── Problem Detail & Study Plan Slide-Over Drawer ─────────────
  let activeNotesEditor = null;
  let pendingNoteFlush = null;

  const PENCIL_ICON_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
  const CHECK_ICON_SVG =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

  function flushPendingNote() {
    if (pendingNoteFlush) {
      const fn = pendingNoteFlush;
      pendingNoteFlush = null;
      fn();
    }
  }

  function destroyNotesEditor() {
    flushPendingNote();
    if (activeNotesEditor && activeNotesEditor.destroy) {
      activeNotesEditor.destroy();
    }
    activeNotesEditor = null;
  }

  function syncDrawerEditBtn() {
    if (!el.drawerEditNoteBtn) return;
    const show = state.drawerMode === "notes";
    el.drawerEditNoteBtn.classList.toggle("hidden", !show);
    if (!show) return;
    const editing = Boolean(state.noteEditing);
    el.drawerEditNoteBtn.innerHTML = editing ? CHECK_ICON_SVG : PENCIL_ICON_SVG;
    el.drawerEditNoteBtn.classList.toggle("active", editing);
    el.drawerEditNoteBtn.setAttribute("aria-pressed", String(editing));
    const label = editing ? "Done editing (view Markdown)" : "Edit notes";
    el.drawerEditNoteBtn.title = label;
    el.drawerEditNoteBtn.setAttribute("aria-label", label);
  }

  function openDrawer(slug) {
    const p = PROBLEMS_BY_SLUG.get(slug);
    if (!p) return;
    destroyNotesEditor();
    state.drawerMode = "problem";
    state.drawerSlug = slug;
    state.noteEditing = false;
    el.drawerPrevBtn.classList.remove("hidden");
    el.drawerNextBtn.classList.remove("hidden");
    el.drawerHeaderTitle.classList.add("hidden");
    syncDrawerEditBtn();
    el.detailDrawer.setAttribute("aria-label", "Problem details");
    el.drawerBackdrop.classList.remove("hidden");
    el.detailDrawer.classList.remove("hidden");
    renderDrawer(p);
  }

  function openNotesDrawer(slug, forceEdit) {
    const p = PROBLEMS_BY_SLUG.get(slug);
    if (!p) return;
    destroyNotesEditor();
    state.drawerMode = "notes";
    state.drawerSlug = slug;
    const hasNote = Boolean(getNote(slug).trim());
    state.noteEditing = Boolean(forceEdit) || !hasNote;
    el.drawerPrevBtn.classList.remove("hidden");
    el.drawerNextBtn.classList.remove("hidden");
    el.drawerHeaderTitle.textContent = "Notes";
    el.drawerHeaderTitle.classList.remove("hidden");
    syncDrawerEditBtn();
    el.detailDrawer.setAttribute("aria-label", "Problem notes");
    el.drawerBackdrop.classList.remove("hidden");
    el.detailDrawer.classList.remove("hidden");
    renderNotesDrawer(p);
  }

  function openPlanDrawer() {
    if (filteredProblems.length === 0) {
      showToast("No matching problems to build a plan");
      return;
    }
    destroyNotesEditor();
    state.drawerMode = "plan";
    state.drawerSlug = null;
    state.noteEditing = false;
    el.drawerPrevBtn.classList.add("hidden");
    el.drawerNextBtn.classList.add("hidden");
    el.drawerHeaderTitle.textContent = "Study Plan";
    el.drawerHeaderTitle.classList.remove("hidden");
    syncDrawerEditBtn();
    el.detailDrawer.setAttribute("aria-label", "Study plan");
    el.drawerBackdrop.classList.remove("hidden");
    el.detailDrawer.classList.remove("hidden");
    renderPlanDrawer();
  }

  function closeDrawer() {
    destroyNotesEditor();
    state.drawerMode = null;
    state.drawerSlug = null;
    state.noteEditing = false;
    syncDrawerEditBtn();
    el.drawerBackdrop.classList.add("hidden");
    el.detailDrawer.classList.add("hidden");
  }

  function stepDrawer(delta) {
    if ((state.drawerMode !== "problem" && state.drawerMode !== "notes") || !state.drawerSlug || filteredProblems.length === 0) return;
    const idx = filteredProblems.findIndex((x) => x.slug === state.drawerSlug);
    if (idx === -1) return;
    const nextIdx = (idx + delta + filteredProblems.length) % filteredProblems.length;
    const nextSlug = filteredProblems[nextIdx].slug;
    if (state.drawerMode === "notes") openNotesDrawer(nextSlug);
    else openDrawer(nextSlug);
  }

  function isRecent3m(p) {
    if (state.compInclude.size === 0) return (p.peak[1] || 0) > 0 || (p.peak[2] || 0) > 0;
    for (const ci of state.compInclude) {
      const vals = p.compMap.get(ci);
      if (vals && ((vals[1] || 0) > 0 || (vals[2] || 0) > 0)) return true;
    }
    return false;
  }

  function getPlanScopeLabel() {
    const parts = [];
    if (state.compInclude.size > 0) {
      const names = [...state.compInclude].map((ci) => COMPANY_NAMES[ci]);
      const modeTag =
        state.compInclude.size >= 2
          ? state.compMode === "all"
            ? " (∩)"
            : state.compMode === "xor"
            ? " (Δ)"
            : " (∪)"
          : "";
      parts.push((names.length <= 2 ? names.join(", ") : `${names.slice(0, 2).join(", ")} +${names.length - 2}`) + modeTag);
    }
    if (state.win !== "all") parts.push(WIN_LABELS[state.win]);
    if (state.access === "paid") parts.push("Paid-Only");
    else if (state.access === "free") parts.push("Free");
    if (state.diffs.size > 0) parts.push([...state.diffs].map((d) => DIFF_LABELS[d]).join("/"));
    return parts.length ? parts.join(" · ") : "All Problems";
  }

  function buildStudyPlan() {
    const list = filteredProblems;
    const patMap = new Map();
    const topicMap = new Map();
    const nextCandidates = [];
    let eCount = 0;
    let mCount = 0;
    let hCount = 0;
    let solvedTotal = 0;
    let paidTotal = 0;

    const bump = (map, key, p, freq, recent, solved) => {
      let b = map.get(key);
      if (!b) {
        b = {
          key,
          count: 0,
          unsolved: 0,
          freqSum: 0,
          recent: 0,
          diffs: [0, 0, 0],
          starter: null,
          starterFreq: -1,
        };
        map.set(key, b);
      }
      b.count++;
      b.freqSum += freq;
      b.diffs[p.diff]++;
      if (recent) b.recent++;
      if (!solved) {
        b.unsolved++;
        if (freq > b.starterFreq) {
          b.starterFreq = freq;
          b.starter = p;
        }
      }
    };

    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      const freq = getActiveFreq(p);
      const recent = isRecent3m(p);
      const solved = getStatus(p.slug) === "solved";
      if (p.diff === 0) eCount++;
      else if (p.diff === 1) mCount++;
      else hCount++;
      if (solved) solvedTotal++;
      if (p.paid) paidTotal++;

      for (let j = 0; j < p.pats.length; j++) {
        bump(patMap, p.pats[j], p, freq, recent, solved);
      }
      for (let j = 0; j < p.tags.length; j++) {
        bump(topicMap, p.tags[j], p, freq, recent, solved);
      }
      if (!solved) {
        const roi = (0.35 + 0.65 * (freq / 100)) * (recent ? 1.35 : 1) * (0.85 + Math.min(0.4, p.compCount / 100));
        nextCandidates.push({ p, freq, recent, roi });
      }
    }

    const finalize = (map, getName, getKind) => {
      const arr = [...map.values()].map((b) => {
        const avgFreq = b.count ? b.freqSum / b.count : 0;
        const recentRatio = b.count ? b.recent / b.count : 0;
        const unsolvedRatio = b.count ? b.unsolved / b.count : 0;
        const score = b.count * (0.45 + 0.55 * (avgFreq / 100)) * (1 + 0.5 * recentRatio) * (0.5 + 0.5 * unsolvedRatio);
        return {
          ...b,
          name: getName(b.key),
          kind: getKind(b.key),
          avgFreq,
          score,
        };
      });
      arr.sort((a, b) => {
        const aDone = a.unsolved === 0 ? 1 : 0;
        const bDone = b.unsolved === 0 ? 1 : 0;
        if (aDone !== bDone) return aDone - bDone;
        return b.score - a.score || b.count - a.count;
      });
      const activeMax = arr.find((x) => x.unsolved > 0)?.score || 1;
      arr.forEach((item) => {
        if (item.unsolved === 0) {
          item.tier = "done";
          item.tierLabel = "Done";
          item.barPct = 100;
        } else {
          const rel = item.score / activeMax;
          item.barPct = Math.max(8, Math.round(rel * 100));
          if (rel >= 0.6) {
            item.tier = "p1";
            item.tierLabel = "P1";
          } else if (rel >= 0.3) {
            item.tier = "p2";
            item.tierLabel = "P2";
          } else {
            item.tier = "p3";
            item.tierLabel = "P3";
          }
        }
      });
      return arr;
    };

    const patterns = finalize(
      patMap,
      (pi) => PATTERN_NAMES[pi],
      (pi) => PATTERN_DEFS[pi].kind
    );
    const topics = finalize(
      topicMap,
      (ti) => TOPICS[ti],
      () => "exact"
    );

    nextCandidates.sort((a, b) => b.roi - a.roi || b.freq - a.freq || a.p.diff - b.p.diff);
    return {
      total: list.length,
      eCount,
      mCount,
      hCount,
      solvedTotal,
      paidTotal,
      patterns,
      topics,
      nextUp: nextCandidates.slice(0, 15),
    };
  }

  function buildPlanMarkdown(plan, scopeLabel) {
    const lines = [
      `# Study Plan — ${scopeLabel}`,
      "",
      `- **Problems:** ${plan.total} (Easy ${plan.eCount} · Med ${plan.mCount} · Hard ${plan.hCount}) · Paid-Only: ${plan.paidTotal} · Solved: ${plan.solvedTotal}/${plan.total}`,
      "- Ranked by count, active frequency, recent 3m trend momentum, and unsolved ROI.",
      "",
      "## Priority Patterns",
      "",
    ];
    plan.patterns.slice(0, 12).forEach((it, idx) => {
      const pref = it.kind === "heuristic" ? "~ " : "";
      const start = it.starter ? ` — Start: [${it.starter.title}](${it.starter.url})` : "";
      lines.push(`${idx + 1}. **[${it.tierLabel}] ${pref}${it.name}** — ${it.unsolved}/${it.count} left · avg freq ${it.avgFreq.toFixed(1)} · ${it.recent} in 3m${start}`);
    });
    lines.push("", "## Priority Topics", "");
    plan.topics.slice(0, 12).forEach((it, idx) => {
      lines.push(`${idx + 1}. **[${it.tierLabel}] ${it.name}** — ${it.unsolved}/${it.count} left · avg freq ${it.avgFreq.toFixed(1)} · ${it.recent} in 3m`);
    });
    lines.push("", "## Next Up", "");
    plan.nextUp.slice(0, 10).forEach((it, idx) => {
      const p = it.p;
      lines.push(`${idx + 1}. [${p.id ? "#" + p.id + " " : ""}${p.title}](${p.url}) (${DIFF_LABELS[p.diff]}, freq ${it.freq.toFixed(1)})`);
    });
    return lines.join("\n");
  }

  function renderPlanDrawer() {
    const plan = buildStudyPlan();
    const scopeLabel = getPlanScopeLabel();

    const renderBucketList = (items, type) => {
      if (items.length === 0) {
        return `<div class="tags-hidden-msg">No ${type} matched in the current filtered set.</div>`;
      }
      const shown = items.slice(0, 20);
      return `<div class="plan-list">
        ${shown
          .map((it, idx) => {
            const pref = type === "patterns" && it.kind === "heuristic" ? "~ " : "";
            const [e, m, h] = it.diffs;
            const pct = (v) => (it.count ? (v / it.count) * 100 : 0);
            const starterHtml = it.starter
              ? `<button type="button" class="plan-starter" data-plan-open="${esc(it.starter.slug)}">Start: ${it.starter.id ? "#" + it.starter.id + " " : ""}${esc(it.starter.title)} ↗</button>`
              : "";
            return `<div class="plan-item" data-plan-filter-type="${type}" data-plan-filter-key="${it.key}">
              <div class="plan-item-head">
                <span class="plan-rank">#${idx + 1}</span>
                <span class="plan-name" title="${esc(pref + it.name)}">${esc(pref + it.name)}</span>
                <span class="plan-tier ${it.tier}">${it.tierLabel}</span>
              </div>
              <div class="plan-bar"><div class="plan-bar-fill ${it.tier === "done" ? "done" : ""}" style="width:${it.barPct}%"></div></div>
              <div class="plan-metrics">
                <span><b>${it.unsolved}</b>/${it.count} left</span>
                <span>freq <b>${it.avgFreq.toFixed(1)}</b></span>
                ${it.recent ? `<span class="hot"><b>${it.recent}</b> in 3m</span>` : `<span>0 in 3m</span>`}
                <div class="dir-mix-bar" style="width:52px;height:5px" title="Easy ${e} · Medium ${m} · Hard ${h}">
                  <div class="e" style="width:${pct(e)}%"></div>
                  <div class="m" style="width:${pct(m)}%"></div>
                  <div class="h" style="width:${pct(h)}%"></div>
                </div>
              </div>
              ${starterHtml}
            </div>`;
          })
          .join("")}
      </div>`;
    };

    const renderNextUp = () => {
      if (plan.nextUp.length === 0) {
        return `<div class="tags-hidden-msg">Every problem in this filter is already solved!</div>`;
      }
      return `<div class="plan-list">
        ${plan.nextUp
          .map((item) => {
            const p = item.p;
            const st = getStatus(p.slug);
            const firstPat =
              !state.hideTags && p.pats.length > 0
                ? `<span class="mini-pill">${esc((PATTERN_DEFS[p.pats[0]].kind === "heuristic" ? "~ " : "") + PATTERN_NAMES[p.pats[0]])}</span>`
                : "";
            return `<div class="plan-next-row" data-plan-open="${esc(p.slug)}">
              <button type="button" class="status-btn ${st}" data-plan-toggle="${esc(p.slug)}" title="Click: solved · right-click: attempted" aria-label="Toggle solved">${statusGlyph(st)}</button>
              <div class="plan-next-body">
                <div class="plan-next-title">${p.id ? p.id + ". " : ""}${esc(p.title)}</div>
                <div class="plan-next-meta">
                  ${renderDiffPill(p.diff)}
                  ${p.paid ? lockBadgeHtml() : ""}
                  <span>freq ${item.freq.toFixed(1)}</span>
                  ${item.recent ? `<span style="color:var(--easy)">3m trend</span>` : ""}
                  ${firstPat}
                </div>
              </div>
            </div>`;
          })
          .join("")}
      </div>`;
    };

    el.drawerContent.innerHTML = `
      <div class="plan-summary">
        <div class="plan-summary-top">
          <div>
            <div class="plan-summary-title">${plan.total.toLocaleString()} Matching Problems</div>
            <div class="plan-summary-sub">${esc(scopeLabel)} · E ${plan.eCount} · M ${plan.mCount} · H ${plan.hCount} · Solved ${plan.solvedTotal}/${plan.total}</div>
          </div>
          <button type="button" class="btn btn-sm" id="copyPlanBtn">Copy Markdown</button>
        </div>
        <div class="plan-note">Prioritized live using problem count, active frequency, recent 3m momentum, and unsolved ROI. Click any pattern/topic to filter your table to it.</div>
      </div>
      <div class="plan-tabs" role="tablist" aria-label="Plan breakdown">
        <button type="button" class="plan-tab ${state.planTab === "patterns" ? "active" : ""}" data-plan-tab="patterns">Patterns (${plan.patterns.length})</button>
        <button type="button" class="plan-tab ${state.planTab === "topics" ? "active" : ""}" data-plan-tab="topics">Topics (${plan.topics.length})</button>
        <button type="button" class="plan-tab ${state.planTab === "next" ? "active" : ""}" data-plan-tab="next">Next Up (${plan.nextUp.length})</button>
      </div>
      ${
        state.planTab === "patterns"
          ? renderBucketList(plan.patterns, "patterns")
          : state.planTab === "topics"
          ? renderBucketList(plan.topics, "topics")
          : renderNextUp()
      }
    `;

    $("copyPlanBtn").onclick = async () => {
      const md = buildPlanMarkdown(plan, scopeLabel);
      try {
        await navigator.clipboard.writeText(md);
        showToast("Study plan copied as Markdown");
      } catch {
        downloadBlob(md, "problemManager-study-plan.md", "text/markdown;charset=utf-8");
        showToast("Downloaded study plan as Markdown");
      }
    };

    el.drawerContent.querySelectorAll("[data-plan-tab]").forEach((btn) => {
      btn.onclick = () => {
        state.planTab = btn.dataset.planTab;
        renderPlanDrawer();
      };
    });

    el.drawerContent.querySelectorAll("[data-plan-toggle]").forEach((btn) => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const slug = btn.dataset.planToggle;
        setStatus(slug, getStatus(slug) === "solved" ? "todo" : "solved");
        recompute(false);
        renderPlanDrawer();
      };
      btn.oncontextmenu = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const slug = btn.dataset.planToggle;
        setStatus(slug, getStatus(slug) === "attempted" ? "todo" : "attempted");
        recompute(false);
        renderPlanDrawer();
      };
    });

    el.drawerContent.querySelectorAll("[data-plan-open]").forEach((node) => {
      node.onclick = (e) => {
        if (e.target.closest("[data-plan-toggle]")) return;
        e.stopPropagation();
        openDrawer(node.dataset.planOpen);
      };
    });

    el.drawerContent.querySelectorAll("[data-plan-filter-key]").forEach((item) => {
      item.onclick = (e) => {
        if (e.target.closest("[data-plan-open]")) return;
        const type = item.dataset.planFilterType;
        const key = Number(item.dataset.planFilterKey);
        if (type === "patterns") {
          state.patExclude.delete(key);
          state.patInclude.add(key);
        } else {
          state.topicExclude.delete(key);
          state.topicInclude.add(key);
        }
        closeDrawer();
        setView("table");
        recompute(true);
      };
    });
  }

  function renderNotesDrawer(p) {
    const st = getStatus(p.slug);
    const bm = isBookmarked(p.slug);
    const initialNote = getNote(p.slug);
    const isEditing = Boolean(state.noteEditing) || !initialNote.trim();
    state.noteEditing = isEditing;
    syncDrawerEditBtn();

    const listIdx = filteredProblems.findIndex((x) => x.slug === p.slug);
    el.drawerPrevBtn.disabled = listIdx === -1 || filteredProblems.length < 2;
    el.drawerNextBtn.disabled = listIdx === -1 || filteredProblems.length < 2;

    el.drawerContent.innerHTML = `
      <div class="notes-panel">
        <div>
          <h2 class="drawer-title">
            ${p.id ? `<span class="drawer-id">#${p.id}</span>` : ""}${esc(p.title)}
          </h2>
        </div>
        <div class="drawer-badges">
          ${renderDiffPill(p.diff)}
          ${p.paid ? lockBadgeHtml() : `<span class="cat-badge">Free</span>`}
          <span class="cat-badge">${esc(p.catName)}</span>
        </div>
        <div class="notes-meta-row">
          <div class="drawer-actions">
            <a class="btn btn-primary btn-sm" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Open Problem ↗</a>
            <button type="button" class="btn btn-sm" id="notesDetailsBtn">Details</button>
            <button type="button" class="btn btn-sm" id="notesBmBtn">${bm ? "★ Saved" : "☆ Save"}</button>
            <button type="button" class="btn btn-sm" id="copyNoteBtn">Copy</button>
            <button type="button" class="btn btn-sm" id="clearNoteBtn" ${initialNote.trim() ? "" : "disabled"}>Clear</button>
          </div>
          <div class="status-seg" id="notesStatusSeg">
            <button type="button" data-st="todo" class="${st === "todo" ? "active" : ""}">Todo</button>
            <button type="button" data-st="attempted" class="s-attempted ${st === "attempted" ? "active" : ""}">Attempted</button>
            <button type="button" data-st="solved" class="s-solved ${st === "solved" ? "active" : ""}">Solved</button>
          </div>
        </div>
        <div id="notesBodyMount" class="${isEditing ? "notes-editor-wrap" : "notes-viewer-wrap"}"></div>
      </div>
    `;

    $("notesDetailsBtn").onclick = () => openDrawer(p.slug);
    const bmBtn = $("notesBmBtn");
    bmBtn.onclick = () => {
      toggleBookmark(p.slug);
      bmBtn.textContent = isBookmarked(p.slug) ? "★ Saved" : "☆ Save";
      recompute(false);
    };
    const segEl = $("notesStatusSeg");
    segEl.querySelectorAll("button").forEach((b) => {
      b.onclick = () => {
        setStatus(p.slug, b.dataset.st);
        const curSt = getStatus(p.slug);
        segEl.querySelectorAll("button").forEach((x) => {
          x.classList.toggle("active", x.dataset.st === curSt);
        });
        recompute(false);
      };
    });

    const clearBtn = $("clearNoteBtn");
    const copyBtn = $("copyNoteBtn");
    const mountEl = $("notesBodyMount");

    if (isEditing && window.NotesEditor) {
      let saveTimer = null;
      const saveNow = (text) => {
        clearTimeout(saveTimer);
        saveTimer = null;
        pendingNoteFlush = null;
        setNote(p.slug, text);
        if (activeNotesEditor) {
          activeNotesEditor.setSaveStatus(text.trim() ? "Saved" : "Auto-saved locally", false);
        }
        clearBtn.disabled = !text.trim();
        if (state.view === "table" || state.view === "cards") renderProblemViews();
      };
      const scheduleSave = (text) => {
        clearTimeout(saveTimer);
        pendingNoteFlush = () => saveNow(text);
        saveTimer = setTimeout(() => saveNow(text), 250);
      };

      activeNotesEditor = window.NotesEditor.mount(mountEl, {
        value: initialNote,
        fontSize: state.noteFontSize,
        mode: state.noteMode,
        onFontSizeChange: (sz) => {
          state.noteFontSize = sz;
          saveUserState();
        },
        onModeChange: (m) => {
          state.noteMode = m;
          saveUserState();
        },
        onChange: (text) => {
          if (activeNotesEditor) activeNotesEditor.setSaveStatus("Saving…", true);
          clearBtn.disabled = !text.trim();
          scheduleSave(text);
        },
      });
      activeNotesEditor.setSaveStatus(initialNote.trim() ? "Saved" : "Auto-saved locally", false);
    } else if (window.NotesEditor) {
      const renderViewer = () => {
        const cur = getNote(p.slug);
        mountEl.innerHTML = `<div class="md-viewer" style="--md-font-size:${state.noteFontSize}px">${window.NotesEditor.renderMarkdown(cur)}</div>`;
      };
      renderViewer();
      mountEl.onclick = (e) => {
        const checkBtn = e.target.closest("[data-md-check]");
        if (!checkBtn) return;
        e.stopPropagation();
        const cur = getNote(p.slug);
        const next = window.NotesEditor.toggleTaskAtBlock(cur, Number(checkBtn.dataset.mdCheck));
        if (next !== cur) {
          const prevScroll = el.drawerContent.scrollTop;
          setNote(p.slug, next);
          renderViewer();
          el.drawerContent.scrollTop = prevScroll;
        }
      };
    }

    copyBtn.onclick = async () => {
      const val = activeNotesEditor ? activeNotesEditor.getValue() : getNote(p.slug);
      if (!val.trim()) {
        showToast("Note is empty");
        return;
      }
      try {
        await navigator.clipboard.writeText(val);
        showToast("Copied Markdown note");
      } catch {
        showToast("Clipboard unavailable");
      }
    };

    clearBtn.onclick = () => {
      if (!confirm("Clear your notes for this problem?")) return;
      destroyNotesEditor();
      setNote(p.slug, "");
      state.noteEditing = true;
      renderNotesDrawer(p);
      if (state.view === "table" || state.view === "cards") renderProblemViews();
      showToast("Note cleared");
    };
  }

  function renderDrawer(p) {
    const st = getStatus(p.slug);
    const bm = isBookmarked(p.slug);
    const dCls = DIFF_CLASSES[p.diff];
    const wiSort =
      state.drawerCompSort === "name"
        ? -1
        : state.drawerCompSort === "win"
        ? WIN_INDEX[state.win]
        : WIN_INDEX[state.drawerCompSort] ?? 0;

    const compRows = p.companies.slice().sort((a, b) => {
      if (wiSort === -1) return COMPANY_NAMES[a[0]].localeCompare(COMPANY_NAMES[b[0]]);
      const av = a[wiSort + 1] || 0;
      const bv = b[wiSort + 1] || 0;
      if (bv !== av) return bv - av;
      return (b[1] || 0) - (a[1] || 0);
    });

    const listIdx = filteredProblems.findIndex((x) => x.slug === p.slug);
    el.drawerPrevBtn.disabled = listIdx === -1 || filteredProblems.length < 2;
    el.drawerNextBtn.disabled = listIdx === -1 || filteredProblems.length < 2;

    const fmtVal = (v) => {
      if (!v) return `<td class="zero">—</td>`;
      return `<td class="${v >= 70 ? "hot" : ""}">${Number(v).toFixed(1)}</td>`;
    };

    el.drawerContent.innerHTML = `
      <div>
        <h2 class="drawer-title">
          ${p.id ? `<span class="drawer-id">#${p.id}</span>` : ""}${esc(p.title)}
        </h2>
      </div>
      <div class="drawer-badges">
        ${renderDiffPill(p.diff)}
        ${p.paid ? lockBadgeHtml() : `<span class="cat-badge">Free</span>`}
        <span class="cat-badge">${esc(p.catName)}</span>
        <span class="cat-badge">Accept ${p.acc.toFixed(1)}%</span>
        ${p.rating ? `<span class="rating-pill ${ratingClass(p.rating)}">Elo ${p.rating}${p.contest ? " · " + esc(p.contest) : ""}</span>` : ""}
      </div>
      <div class="drawer-actions">
        <a class="btn btn-primary" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">Open Problem ↗</a>
        ${p.sol ? `<a class="btn" href="${esc(SOL_BASE + p.sol)}" target="_blank" rel="noopener noreferrer">Doocs Solution ↗</a>` : ""}
        <button type="button" class="btn" id="drawerBmBtn">${bm ? "★ Bookmarked" : "☆ Bookmark"}</button>
        <button type="button" class="btn" id="drawerOpenNotesBtn">${getNote(p.slug) ? "Notes ●" : "Notes"}</button>
      </div>
      <div>
        <div class="drawer-section-title">Progress Status</div>
        <div class="status-seg" id="drawerStatusSeg">
          <button type="button" data-st="todo" class="${st === "todo" ? "active" : ""}">Todo</button>
          <button type="button" data-st="attempted" class="s-attempted ${st === "attempted" ? "active" : ""}">Attempted</button>
          <button type="button" data-st="solved" class="s-solved ${st === "solved" ? "active" : ""}">Solved</button>
        </div>
      </div>
      <div>
        <div class="drawer-section-title"><span>Patterns (${p.pats.length})</span><span class="filter-sub">~ = heuristic</span></div>
        ${
          p.pats.length
            ? `<div class="pill-list">${p.pats
                .map((pi) => {
                  const def = PATTERN_DEFS[pi];
                  const pref = def.kind === "heuristic" ? "~ " : "";
                  return `<button type="button" class="mini-pill" data-drawer-pat="${pi}" title="${esc(def.desc)}">${esc(pref + def.name)}</button>`;
                })
                .join("")}</div>`
            : `<span class="tags-hidden-msg">No pattern matched</span>`
        }
      </div>
      <div>
        <div class="drawer-section-title"><span>Topics (${p.tags.length})</span></div>
        ${
          p.tags.length
            ? `<div class="pill-list">${p.tags
                .map((ti) => `<button type="button" class="mini-pill" data-drawer-topic="${ti}">${esc(TOPICS[ti])}</button>`)
                .join("")}</div>`
            : `<span class="tags-hidden-msg">No topic tags listed (${esc(p.catName)})</span>`
        }
      </div>
      <div>
        <div class="drawer-section-title">
          <span>Company Frequencies (${compRows.length})</span>
          <span class="filter-sub">0–100 relative score (100 = most asked) · click header to sort</span>
        </div>
        <table class="drawer-comp-table">
          <thead>
            <tr>
              <th data-cs="name">Company</th>
              <th data-cs="30d">30d</th>
              <th data-cs="3m">3m</th>
              <th data-cs="6m">6m</th>
              <th data-cs="gt6m">&gt;6m</th>
              <th data-cs="all">All</th>
            </tr>
          </thead>
          <tbody>
            ${compRows
              .map(
                (e) => `<tr>
                  <td><button type="button" class="drawer-comp-link" data-drawer-comp="${e[0]}">${esc(COMPANY_NAMES[e[0]])}</button></td>
                  ${fmtVal(e[2])}
                  ${fmtVal(e[3])}
                  ${fmtVal(e[4])}
                  ${fmtVal(e[5])}
                  ${fmtVal(e[1])}
                </tr>`
              )
              .join("")}
          </tbody>
        </table>
      </div>
    `;

    $("drawerBmBtn").onclick = () => {
      toggleBookmark(p.slug);
      renderDrawer(p);
      recompute(false);
    };
    $("drawerOpenNotesBtn").onclick = () => openNotesDrawer(p.slug);
    $("drawerStatusSeg").querySelectorAll("button").forEach((b) => {
      b.onclick = () => {
        setStatus(p.slug, b.dataset.st);
        renderDrawer(p);
        recompute(false);
      };
    });
    el.drawerContent.querySelectorAll("[data-drawer-pat]").forEach((btn) => {
      btn.onclick = () => {
        const pi = Number(btn.dataset.drawerPat);
        state.patExclude.delete(pi);
        state.patInclude.add(pi);
        closeDrawer();
        setView("table");
        recompute(true);
      };
    });
    el.drawerContent.querySelectorAll("[data-drawer-topic]").forEach((btn) => {
      btn.onclick = () => {
        state.topicInclude.add(Number(btn.dataset.drawerTopic));
        closeDrawer();
        setView("table");
        recompute(true);
      };
    });
    el.drawerContent.querySelectorAll("[data-drawer-comp]").forEach((btn) => {
      btn.onclick = () => {
        state.compInclude.clear();
        state.compInclude.add(Number(btn.dataset.drawerComp));
        state.sortBy = "freq";
        state.sortDir = "desc";
        closeDrawer();
        setView("table");
        recompute(true);
      };
    });
    el.drawerContent.querySelectorAll(".drawer-comp-table th[data-cs]").forEach((th) => {
      th.onclick = () => {
        state.drawerCompSort = th.dataset.cs;
        renderDrawer(p);
      };
    });
  }

  // ── CSV Export & Full Data Backup (Import / Export) ───────────
  function exportFilteredCsv() {
    if (filteredProblems.length === 0) {
      showToast("Nothing to export");
      return;
    }
    const q = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const header = [
      "ID",
      "Title",
      "Difficulty",
      "Paid-Only",
      "Category",
      "Status",
      "Acceptance %",
      "Contest Rating",
      `Frequency (${WIN_LABELS[state.win]})`,
      "Company Count",
      "Top Companies",
      "Patterns",
      "Topics",
      "URL",
    ];
    const lines = [header.map(q).join(",")];
    filteredProblems.forEach((p) => {
      const topComps = p.companies.slice(0, 5).map((e) => COMPANY_NAMES[e[0]]).join("; ");
      lines.push(
        [
          p.id || "",
          p.title,
          DIFF_LABELS[p.diff],
          p.paid ? "Yes" : "No",
          p.catName,
          getStatus(p.slug),
          p.acc.toFixed(1),
          p.rating || "",
          getActiveFreq(p).toFixed(1),
          p.compCount,
          topComps,
          p.patNames.join("; "),
          p.tagNames.join("; "),
          p.url,
        ]
          .map(q)
          .join(",")
      );
    });
    downloadBlob(lines.join("\n"), `problemManager-${state.access}-${state.win}.csv`, "text/csv;charset=utf-8");
    showToast(`Exported ${filteredProblems.length.toLocaleString()} problems to CSV`);
  }

  function downloadBlob(content, filename, mime) {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // ── URL Hash State Sync (name-based for update resilience) ────
  function syncUrlHash() {
    const params = new URLSearchParams();
    if (state.access !== "all") params.set("access", state.access);
    if (state.win !== "all") params.set("win", state.win);
    if (state.status !== "all") params.set("status", state.status);
    if (state.diffs.size) params.set("diff", [...state.diffs].join(","));
    if (state.cats.size) params.set("cat", [...state.cats].map((ci) => CATEGORIES[ci]).join(","));
    if (state.sheets.size) params.set("sheet", [...state.sheets].join(","));
    if (state.compInclude.size) params.set("co", [...state.compInclude].map((ci) => COMPANY_NAMES[ci]).join(","));
    if (state.compMode !== "any") params.set("cmode", state.compMode);
    if (state.patInclude.size) params.set("pat", [...state.patInclude].map((pi) => PATTERN_NAMES[pi]).join(","));
    if (state.patExclude.size) params.set("xpat", [...state.patExclude].map((pi) => PATTERN_NAMES[pi]).join(","));
    if (state.patMode === "all") params.set("pmode", "all");
    if (state.topicInclude.size) params.set("tag", [...state.topicInclude].map((ti) => TOPICS[ti]).join(","));
    if (state.topicExclude.size) params.set("xtag", [...state.topicExclude].map((ti) => TOPICS[ti]).join(","));
    if (state.topicMode === "all") params.set("tmode", "all");
    if (state.search.trim()) params.set("q", state.search.trim());
    if (state.freqMin !== null) params.set("fmin", String(state.freqMin));
    if (state.freqMax !== null) params.set("fmax", String(state.freqMax));
    if (state.accMin !== null) params.set("amin", String(state.accMin));
    if (state.accMax !== null) params.set("amax", String(state.accMax));
    if (state.minCompanies !== null) params.set("mco", String(state.minCompanies));
    if (state.ratingMin !== null) params.set("rmin", String(state.ratingMin));
    if (state.ratingMax !== null) params.set("rmax", String(state.ratingMax));
    if (state.ratedOnly) params.set("rated", "1");
    if (state.view !== "table") params.set("view", state.view);
    if (state.sortBy !== "companies" || state.sortDir !== "desc") {
      params.set("sort", `${state.sortBy}:${state.sortDir}`);
    }
    const str = params.toString();
    const target = str ? "#" + str : window.location.pathname + window.location.search;
    try {
      history.replaceState(null, "", target);
    } catch {
      /* ignore on restricted origins */
    }
  }

  function resolveNameOrIdxList(raw, map, maxLen) {
    const out = new Set();
    raw.split(",").forEach((tok) => {
      if (!tok) return;
      if (map.has(tok)) out.add(map.get(tok));
      else if (/^\d+$/.test(tok)) {
        const n = Number(tok);
        if (n >= 0 && n < maxLen) out.add(n);
      }
    });
    return out;
  }

  function restoreFromUrlHash() {
    const raw = window.location.hash.replace(/^#/, "");
    if (!raw) return false;
    const p = new URLSearchParams(raw);
    if (["all", "paid", "free"].includes(p.get("access"))) state.access = p.get("access");
    if (WIN_INDEX[p.get("win")] !== undefined) state.win = p.get("win");
    if (["all", "todo", "attempted", "solved", "bookmarked"].includes(p.get("status"))) state.status = p.get("status");
    if (p.get("diff")) {
      state.diffs = new Set(p.get("diff").split(",").map(Number).filter((x) => x >= 0 && x <= 2));
    }
    if (p.get("cat")) state.cats = resolveNameOrIdxList(p.get("cat"), CAT_TO_IDX, CATEGORIES.length);
    if (p.get("sheet")) {
      state.sheets = new Set(p.get("sheet").split(",").filter((id) => SHEET_BY_ID.has(id)));
    }
    if (p.get("co")) state.compInclude = resolveNameOrIdxList(p.get("co"), COMP_TO_IDX, COMPANIES.length);
    if (["any", "all", "xor"].includes(p.get("cmode"))) state.compMode = p.get("cmode");
    if (p.get("pat")) state.patInclude = resolveNameOrIdxList(p.get("pat"), PAT_TO_IDX, PATTERN_NAMES.length);
    if (p.get("xpat")) state.patExclude = resolveNameOrIdxList(p.get("xpat"), PAT_TO_IDX, PATTERN_NAMES.length);
    if (p.get("pmode") === "all" || p.get("pmode") === "any") state.patMode = p.get("pmode");
    if (p.get("tag")) state.topicInclude = resolveNameOrIdxList(p.get("tag"), TOPIC_TO_IDX, TOPICS.length);
    if (p.get("xtag")) state.topicExclude = resolveNameOrIdxList(p.get("xtag"), TOPIC_TO_IDX, TOPICS.length);
    if (p.get("tmode") === "all" || p.get("tmode") === "any") state.topicMode = p.get("tmode");
    if (p.has("q")) state.search = p.get("q") || "";
    if (p.has("fmin")) state.freqMin = sanitizeNullableNum(p.get("fmin"));
    if (p.has("fmax")) state.freqMax = sanitizeNullableNum(p.get("fmax"));
    if (p.has("amin")) state.accMin = sanitizeNullableNum(p.get("amin"));
    if (p.has("amax")) state.accMax = sanitizeNullableNum(p.get("amax"));
    if (p.has("mco")) state.minCompanies = sanitizeNullableNum(p.get("mco"));
    if (p.has("rmin")) state.ratingMin = sanitizeNullableNum(p.get("rmin"));
    if (p.has("rmax")) state.ratingMax = sanitizeNullableNum(p.get("rmax"));
    if (p.get("rated") === "1") state.ratedOnly = true;
    if (VALID_VIEWS.includes(p.get("view"))) state.view = p.get("view");
    if (p.get("sort") && p.get("sort").includes(":")) {
      const [sb, sd] = p.get("sort").split(":");
      if (VALID_SORTS.includes(sb)) state.sortBy = sb;
      if (sd === "asc" || sd === "desc") state.sortDir = sd;
    }
    return true;
  }

  function syncControlsFromState() {
    el.searchInput.value = state.search;
    el.accessSegment.querySelectorAll(".seg-btn").forEach((b) => {
      const a = b.dataset.access === state.access;
      b.classList.toggle("active", a);
      b.setAttribute("aria-selected", String(a));
    });
    el.statusFilter.querySelectorAll(".chip").forEach((b) => b.classList.toggle("active", b.dataset.status === state.status));
    el.windowFilter.querySelectorAll(".chip").forEach((b) => b.classList.toggle("active", b.dataset.win === state.win));
    el.companyModeSwitch.querySelectorAll("[data-mode]").forEach((b) => {
      const a = b.dataset.mode === state.compMode;
      b.classList.toggle("active", a);
      b.setAttribute("aria-pressed", String(a));
    });
    el.patternModeSwitch.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === state.patMode));
    el.patternKindFilter.querySelectorAll(".pat-kind-btn").forEach((b) => b.classList.toggle("active", b.dataset.kind === state.patKind));
    el.topicModeSwitch.querySelectorAll(".mode-btn").forEach((b) => b.classList.toggle("active", b.dataset.mode === state.topicMode));
    el.freqMin.value = state.freqMin ?? "";
    el.freqMax.value = state.freqMax ?? "";
    el.accMin.value = state.accMin ?? "";
    el.accMax.value = state.accMax ?? "";
    el.minCompanies.value = state.minCompanies ?? "";
    el.ratingMin.value = state.ratingMin ?? "";
    el.ratingMax.value = state.ratingMax ?? "";
    el.ratedOnlyCheck.checked = state.ratedOnly;
    el.hideTagsToggle.checked = state.hideTags;
    el.hideDiffToggle.checked = state.hideDiff;
    el.pageSizeSelect.value = String(state.pageSize);
    el.dirPatKind.value = state.dirPatKind;
    el.dirPatSort.value = state.dirPatSort;
    el.dirTopicSort.value = state.dirTopicSort;
    el.dirCompSort.value = state.dirCompSort;
  }

  function clearAllFilters() {
    state.access = "all";
    state.status = "all";
    state.diffs.clear();
    state.cats.clear();
    state.sheets.clear();
    state.win = "all";
    state.search = "";
    state.compInclude.clear();
    state.compMode = "any";
    state.compSearch = "";
    state.patInclude.clear();
    state.patExclude.clear();
    state.patMode = "any";
    state.patSearch = "";
    state.topicInclude.clear();
    state.topicExclude.clear();
    state.topicMode = "any";
    state.topicSearch = "";
    state.freqMin = null;
    state.freqMax = null;
    state.accMin = null;
    state.accMax = null;
    state.minCompanies = null;
    state.ratingMin = null;
    state.ratingMax = null;
    state.ratedOnly = false;
    state.sortBy = "companies";
    state.sortDir = "desc";
    el.companySearch.value = "";
    el.patternSearch.value = "";
    el.topicSearch.value = "";
    syncControlsFromState();
    recompute(true);
  }

  // ── Theme & Zen Mode ──────────────────────────────────────────
  function applyTheme(theme) {
    state.theme = theme === "light" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", state.theme);
    el.themeIconSun.classList.toggle("hidden", state.theme !== "dark");
    el.themeIconMoon.classList.toggle("hidden", state.theme === "dark");
    if (initialized) saveUserState();
  }

  function applyZenMode(enabled) {
    state.zenMode = Boolean(enabled);
    document.documentElement.classList.toggle("zen-mode", state.zenMode);
    el.zenModeBtn.classList.toggle("zen-active", state.zenMode);
    el.zenModeBtn.setAttribute("aria-pressed", String(state.zenMode));
    el.zenModeLabel.textContent = state.zenMode ? "Exit Zen" : "Zen";
    el.zenModeBtn.title = state.zenMode
      ? "Exit Zen mode (Esc or Z)"
      : "Zen mode — focus on filtered problems (Z)";
    if (state.zenMode) {
      el.backupMenu.classList.add("hidden");
      el.sidebar.classList.remove("open");
      el.sidebarBackdrop.classList.add("hidden");
      if (state.view !== "table" && state.view !== "cards") {
        setView("table");
      }
    }
    if (initialized) saveUserState();
  }

  function applySidebarCollapsed(collapsed) {
    state.sidebarCollapsed = Boolean(collapsed);
    document.documentElement.classList.toggle("sidebar-collapsed", state.sidebarCollapsed);
    if (initialized) saveUserState();
  }

  // ── Wire Events ───────────────────────────────────────────────
  function bindEvents() {
    // Theme
    el.themeToggle.onclick = () => {
      applyTheme(state.theme === "dark" ? "light" : "dark");
    };

    // Mobile sidebar drawer
    el.mobileFilterBtn.onclick = () => {
      el.sidebar.classList.add("open");
      el.sidebarBackdrop.classList.remove("hidden");
    };
    const closeSidebar = () => {
      el.sidebar.classList.remove("open");
      el.sidebarBackdrop.classList.add("hidden");
    };
    el.closeSidebarBtn.onclick = closeSidebar;
    el.sidebarBackdrop.onclick = closeSidebar;
    el.collapseSidebarBtn.onclick = () => applySidebarCollapsed(true);
    el.expandSidebarBtn.onclick = () => applySidebarCollapsed(false);

    // Access segmented switch
    el.accessSegment.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-access]");
      if (!btn) return;
      state.access = btn.dataset.access;
      syncControlsFromState();
      recompute(true);
    });

    // KPI Paid card quick toggle
    el.kpiPaidCard.onclick = () => {
      state.access = state.access === "paid" ? "all" : "paid";
      syncControlsFromState();
      recompute(true);
    };

    // KPI diff bar quick toggle
    el.kpiDiffBar.addEventListener("click", (e) => {
      const seg = e.target.closest("[data-diff]");
      if (!seg) return;
      const d = Number(seg.dataset.diff);
      if (state.diffs.has(d)) state.diffs.delete(d);
      else state.diffs.add(d);
      recompute(true);
    });

    // Search
    el.searchInput.addEventListener(
      "input",
      debounce(() => {
        state.search = el.searchInput.value;
        recompute(true);
      }, 120)
    );

    // Status
    el.statusFilter.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-status]");
      if (!btn) return;
      state.status = btn.dataset.status;
      syncControlsFromState();
      recompute(true);
    });

    // Difficulty
    el.diffFilter.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-diff]");
      if (!btn) return;
      const d = Number(btn.dataset.diff);
      if (state.diffs.has(d)) state.diffs.delete(d);
      else state.diffs.add(d);
      recompute(true);
    });

    // Time window
    el.windowFilter.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-win]");
      if (!btn) return;
      state.win = btn.dataset.win;
      syncControlsFromState();
      recompute(true);
    });

    // Category
    el.categoryFilter.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      const ci = Number(btn.dataset.cat);
      if (state.cats.has(ci)) state.cats.delete(ci);
      else state.cats.add(ci);
      recompute(true);
    });

    // SDE Sheets
    if (el.sheetFilter) {
      el.sheetFilter.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-sheet]");
        if (!btn) return;
        const sid = btn.dataset.sheet;
        if (state.sheets.has(sid)) state.sheets.delete(sid);
        else state.sheets.add(sid);
        recompute(true);
      });
    }

    // Companies facet
    el.companyModeSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mode]");
      if (!btn) return;
      const mode = btn.dataset.mode;
      // Clicking the active button toggles back to default Union ("any")
      state.compMode = state.compMode === mode ? "any" : mode;
      syncControlsFromState();
      recompute(true);
    });
    el.companySearch.addEventListener("input", () => {
      state.compSearch = el.companySearch.value;
      renderCompanyFacet();
    });
    el.companyList.addEventListener("click", (e) => {
      const row = e.target.closest("[data-ci]");
      if (!row) return;
      const ci = Number(row.dataset.ci);
      if (state.compInclude.has(ci)) {
        state.compInclude.delete(ci);
      } else {
        state.compInclude.add(ci);
        if (state.compInclude.size === 1) {
          state.sortBy = "freq";
          state.sortDir = "desc";
        }
      }
      recompute(true);
    });

    // Patterns facet
    el.patternModeSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mode]");
      if (!btn) return;
      state.patMode = btn.dataset.mode;
      syncControlsFromState();
      recompute(true);
    });
    el.patternKindFilter.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-kind]");
      if (!btn) return;
      state.patKind = btn.dataset.kind;
      syncControlsFromState();
      renderPatternFacet();
      saveUserState();
    });
    el.patternSearch.addEventListener("input", () => {
      state.patSearch = el.patternSearch.value;
      renderPatternFacet();
    });
    el.patternList.addEventListener("click", (e) => {
      const exclBtn = e.target.closest("[data-excl-pi]");
      if (exclBtn) {
        e.stopPropagation();
        const pi = Number(exclBtn.dataset.exclPi);
        state.patInclude.delete(pi);
        if (state.patExclude.has(pi)) state.patExclude.delete(pi);
        else state.patExclude.add(pi);
        recompute(true);
        return;
      }
      const row = e.target.closest("[data-pi]");
      if (!row) return;
      const pi = Number(row.dataset.pi);
      state.patExclude.delete(pi);
      if (state.patInclude.has(pi)) state.patInclude.delete(pi);
      else state.patInclude.add(pi);
      recompute(true);
    });

    // Topics facet
    el.topicModeSwitch.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-mode]");
      if (!btn) return;
      state.topicMode = btn.dataset.mode;
      syncControlsFromState();
      recompute(true);
    });
    el.topicSearch.addEventListener("input", () => {
      state.topicSearch = el.topicSearch.value;
      renderTopicFacet();
    });
    el.topicList.addEventListener("click", (e) => {
      const exclBtn = e.target.closest("[data-excl-ti]");
      if (exclBtn) {
        e.stopPropagation();
        const ti = Number(exclBtn.dataset.exclTi);
        state.topicInclude.delete(ti);
        if (state.topicExclude.has(ti)) state.topicExclude.delete(ti);
        else state.topicExclude.add(ti);
        recompute(true);
        return;
      }
      const row = e.target.closest("[data-ti]");
      if (!row) return;
      const ti = Number(row.dataset.ti);
      state.topicExclude.delete(ti);
      if (state.topicInclude.has(ti)) state.topicInclude.delete(ti);
      else state.topicInclude.add(ti);
      recompute(true);
    });

    // Ranges
    const bindRange = (input, key) => {
      input.addEventListener(
        "input",
        debounce(() => {
          state[key] = parseNum(input);
          recompute(true);
        }, 160)
      );
    };
    bindRange(el.freqMin, "freqMin");
    bindRange(el.freqMax, "freqMax");
    bindRange(el.accMin, "accMin");
    bindRange(el.accMax, "accMax");
    bindRange(el.minCompanies, "minCompanies");
    bindRange(el.ratingMin, "ratingMin");
    bindRange(el.ratingMax, "ratingMax");
    el.ratedOnlyCheck.onchange = () => {
      state.ratedOnly = el.ratedOnlyCheck.checked;
      recompute(true);
    };

    // Active filter pill removal
    el.activePills.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-rm]");
      if (!btn) return;
      const key = btn.dataset.rm;
      if (key === "ALL") {
        clearAllFilters();
        return;
      }
      if (key === "access") state.access = "all";
      else if (key === "status") state.status = "all";
      else if (key === "win") state.win = "all";
      else if (key === "search") state.search = "";
      else if (key === "freq") { state.freqMin = null; state.freqMax = null; }
      else if (key === "acc") { state.accMin = null; state.accMax = null; }
      else if (key === "mincomp") state.minCompanies = null;
      else if (key === "rating") { state.ratingMin = null; state.ratingMax = null; state.ratedOnly = false; }
      else if (key.startsWith("diff:")) state.diffs.delete(Number(key.slice(5)));
      else if (key.startsWith("cat:")) state.cats.delete(Number(key.slice(4)));
      else if (key.startsWith("sheet:")) state.sheets.delete(key.slice(6));
      else if (key.startsWith("comp:")) state.compInclude.delete(Number(key.slice(5)));
      else if (key === "cmode") state.compMode = "any";
      else if (key.startsWith("pat:")) state.patInclude.delete(Number(key.slice(4)));
      else if (key.startsWith("xpat:")) state.patExclude.delete(Number(key.slice(5)));
      else if (key.startsWith("topic:")) state.topicInclude.delete(Number(key.slice(6)));
      else if (key.startsWith("xtopic:")) state.topicExclude.delete(Number(key.slice(7)));
      syncControlsFromState();
      recompute(true);
    });

    el.clearFiltersBtn.onclick = clearAllFilters;
    if (el.zenClearBtn) el.zenClearBtn.onclick = clearAllFilters;
    el.emptyResetBtn.onclick = clearAllFilters;
    el.resetFiltersMenuBtn.onclick = () => {
      clearAllFilters();
      showToast("Sticky filters cleared");
    };

    // View tabs
    el.viewTabs.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-view]");
      if (!btn) return;
      setView(btn.dataset.view);
    });

    // Hide tags & difficulty
    el.hideTagsToggle.onchange = () => {
      state.hideTags = el.hideTagsToggle.checked;
      saveUserState();
      renderProblemViews();
    };
    el.hideDiffToggle.onchange = () => {
      state.hideDiff = el.hideDiffToggle.checked;
      saveUserState();
      renderProblemViews();
      if (state.drawerSlug) {
        const cur = PROBLEMS_BY_SLUG.get(state.drawerSlug);
        if (cur) renderDrawer(cur);
      }
    };

    // Sort select & reset
    el.sortSelect.onchange = () => {
      const [sb, sd] = el.sortSelect.value.split(":");
      state.sortBy = sb;
      state.sortDir = sd;
      recompute(true);
    };
    if (el.clearSortBtn) {
      el.clearSortBtn.onclick = () => {
        state.sortBy = "companies";
        state.sortDir = "desc";
        recompute(true);
      };
    }

    // Sortable table column headers
    document.querySelectorAll(".data-table thead th.sortable").forEach((th) => {
      th.addEventListener("click", () => {
        const s = th.dataset.sort;
        if (state.sortBy === s) {
          state.sortDir = state.sortDir === "desc" ? "asc" : "desc";
        } else {
          state.sortBy = s;
          state.sortDir = s === "title" || s === "id" || s === "diff" ? "asc" : "desc";
        }
        recompute(true);
      });
    });

    // Delegated clicks inside table & cards
    const handleProblemListClick = (e) => {
      const stBtn = e.target.closest("[data-toggle-status]");
      if (stBtn) {
        const slug = stBtn.dataset.toggleStatus;
        setStatus(slug, getStatus(slug) === "solved" ? "todo" : "solved");
        recompute(false);
        return;
      }
      const bmBtn = e.target.closest("[data-toggle-bm]");
      if (bmBtn) {
        toggleBookmark(bmBtn.dataset.toggleBm);
        recompute(false);
        return;
      }
      const qComp = e.target.closest("[data-qcomp]");
      if (qComp) {
        const ci = Number(qComp.dataset.qcomp);
        if (!state.compInclude.has(ci)) {
          state.compInclude.add(ci);
          if (state.compInclude.size === 1) {
            state.sortBy = "freq";
            state.sortDir = "desc";
          }
          recompute(true);
        }
        return;
      }
      const qTopic = e.target.closest("[data-qtopic]");
      if (qTopic) {
        const ti = Number(qTopic.dataset.qtopic);
        state.topicExclude.delete(ti);
        state.topicInclude.add(ti);
        recompute(true);
        return;
      }
      const openNotesBtn = e.target.closest("[data-open-notes]");
      if (openNotesBtn) {
        openNotesDrawer(openNotesBtn.dataset.openNotes);
        return;
      }
      const openBtn = e.target.closest("[data-open]");
      if (openBtn) {
        openDrawer(openBtn.dataset.open);
        return;
      }
      if (e.target.closest("a, button, input, select, textarea")) return;
      if (window.getSelection && window.getSelection().toString()) return;
      const row = e.target.closest("[data-row-slug]");
      if (row) {
        openDrawer(row.dataset.rowSlug);
      }
    };
    const handleProblemListContextMenu = (e) => {
      const stBtn = e.target.closest("[data-toggle-status]");
      if (!stBtn) return;
      e.preventDefault();
      const slug = stBtn.dataset.toggleStatus;
      setStatus(slug, getStatus(slug) === "attempted" ? "todo" : "attempted");
      recompute(false);
    };
    el.tableBody.addEventListener("click", handleProblemListClick);
    el.cardsGrid.addEventListener("click", handleProblemListClick);
    el.tableBody.addEventListener("contextmenu", handleProblemListContextMenu);
    el.cardsGrid.addEventListener("contextmenu", handleProblemListContextMenu);

    // Pagination
    el.pageSizeSelect.onchange = () => {
      state.pageSize = Number(el.pageSizeSelect.value);
      state.page = 1;
      saveUserState();
      renderProblemViews();
    };
    el.prevPageBtn.onclick = () => {
      if (state.page > 1) {
        state.page--;
        renderProblemViews();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    };
    el.nextPageBtn.onclick = () => {
      state.page++;
      renderProblemViews();
      window.scrollTo({ top: 0, behavior: "smooth" });
    };

    // Directory controls
    el.dirPatSearch.addEventListener("input", debounce(() => {
      state.dirPatSearch = el.dirPatSearch.value;
      renderPatternsDirectory();
    }, 100));
    el.dirPatKind.onchange = () => {
      state.dirPatKind = el.dirPatKind.value;
      saveUserState();
      renderPatternsDirectory();
    };
    el.dirPatSort.onchange = () => {
      state.dirPatSort = el.dirPatSort.value;
      saveUserState();
      renderPatternsDirectory();
    };
    el.dirPatternsBody.addEventListener("click", (e) => {
      const tr = e.target.closest("[data-dir-pat]");
      if (!tr) return;
      state.patInclude.clear();
      state.patExclude.clear();
      state.patInclude.add(Number(tr.dataset.dirPat));
      setView("table");
      recompute(true);
    });

    el.dirTopicSearch.addEventListener("input", debounce(() => {
      state.dirTopicSearch = el.dirTopicSearch.value;
      renderTopicsDirectory();
    }, 100));
    el.dirTopicSort.onchange = () => {
      state.dirTopicSort = el.dirTopicSort.value;
      saveUserState();
      renderTopicsDirectory();
    };
    el.dirTopicsBody.addEventListener("click", (e) => {
      const tr = e.target.closest("[data-dir-topic]");
      if (!tr) return;
      state.topicInclude.clear();
      state.topicExclude.clear();
      state.topicInclude.add(Number(tr.dataset.dirTopic));
      setView("table");
      recompute(true);
    });

    el.dirCompSearch.addEventListener("input", debounce(() => {
      state.dirCompSearch = el.dirCompSearch.value;
      renderCompaniesDirectory();
    }, 100));
    el.dirCompSort.onchange = () => {
      state.dirCompSort = el.dirCompSort.value;
      saveUserState();
      renderCompaniesDirectory();
    };
    el.dirCompaniesGrid.addEventListener("click", (e) => {
      const card = e.target.closest("[data-dir-comp]");
      if (!card) return;
      state.compInclude.clear();
      state.compInclude.add(Number(card.dataset.dirComp));
      state.sortBy = "freq";
      state.sortDir = "desc";
      setView("table");
      recompute(true);
    });

    // Random unsolved picker
    el.randomBtn.onclick = () => {
      const unsolved = filteredProblems.filter((p) => getStatus(p.slug) !== "solved");
      const pool = unsolved.length ? unsolved : filteredProblems;
      if (pool.length === 0) {
        showToast("No problems in current filter");
        return;
      }
      const pick = pool[Math.floor(Math.random() * pool.length)];
      openDrawer(pick.slug);
    };

    // Export CSV & Zen Mode
    el.exportCsvBtn.onclick = exportFilteredCsv;
    el.zenModeBtn.onclick = () => {
      applyZenMode(!state.zenMode);
    };

    // Backup menu (Export / Import selections, notes & sticky filters)
    el.backupMenuBtn.onclick = (e) => {
      e.stopPropagation();
      el.backupMenu.classList.toggle("hidden");
    };
    document.addEventListener("click", () => el.backupMenu.classList.add("hidden"));
    el.exportProgressBtn.onclick = () => {
      const payload = {
        app: "problemManager",
        version: 2,
        exportedAt: new Date().toISOString(),
        status: userState.status,
        bookmarks: userState.bookmarks,
        notes: userState.notes,
        prefs: buildPrefsSnapshot(),
      };
      downloadBlob(
        JSON.stringify(payload, null, 2),
        `problemManager-backup-${new Date().toISOString().slice(0, 10)}.json`,
        "application/json"
      );
      showToast("Exported progress, notes & filters");
    };
    el.importProgressBtn.onclick = () => el.importFileInput.click();
    el.importFileInput.onchange = async () => {
      const file = el.importFileInput.files[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!parsed || typeof parsed !== "object") throw new Error("Invalid format");
        let stCount = 0;
        let bmCount = 0;
        let noteCount = 0;
        if (parsed.status && typeof parsed.status === "object") {
          Object.entries(parsed.status).forEach(([slug, val]) => {
            if (val === "solved" || val === "attempted") {
              userState.status[slug] = val;
              stCount++;
            }
          });
        }
        if (parsed.bookmarks && typeof parsed.bookmarks === "object") {
          Object.entries(parsed.bookmarks).forEach(([slug, val]) => {
            if (val) {
              userState.bookmarks[slug] = 1;
              bmCount++;
            }
          });
        }
        if (parsed.notes && typeof parsed.notes === "object") {
          Object.entries(parsed.notes).forEach(([slug, val]) => {
            if (typeof val === "string" && val.trim()) {
              userState.notes[slug] = val;
              noteCount++;
            }
          });
        }
        const hadPrefs = Boolean(parsed.prefs && typeof parsed.prefs === "object");
        if (hadPrefs) {
          applyPrefsObject(parsed.prefs);
          applyTheme(state.theme);
          applyZenMode(state.zenMode);
          applySidebarCollapsed(state.sidebarCollapsed);
          syncControlsFromState();
        }
        saveUserState();
        setView(state.view);
        recompute(true);
        showToast(
          `Imported ${stCount} statuses, ${bmCount} saved, ${noteCount} notes${hadPrefs ? " & filters" : ""}`
        );
      } catch {
        showToast("Invalid JSON backup file");
      }
      el.importFileInput.value = "";
    };
    el.resetProgressBtn.onclick = () => {
      if (!confirm("Reset all saved statuses, bookmarks, notes, and sticky filters in this browser?")) return;
      userState.status = {};
      userState.bookmarks = {};
      userState.notes = {};
      userState.prefs = null;
      try {
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      } catch {
        /* ignore */
      }
      state.hideTags = false;
      state.hideDiff = false;
      state.pageSize = 50;
      state.view = "table";
      state.dirPatKind = "all";
      state.dirPatSort = "total:desc";
      state.dirTopicSort = "total:desc";
      state.dirCompSort = "total:desc";
      applyTheme("dark");
      applyZenMode(false);
      applySidebarCollapsed(false);
      clearAllFilters();
      setView("table");
      showToast("All saved data cleared");
    };

    // Study Plan button on Matching Problems KPI card
    if (el.planBtn) {
      el.planBtn.onclick = openPlanDrawer;
    }

    // Drawer controls
    el.drawerCloseBtn.onclick = closeDrawer;
    el.drawerBackdrop.onclick = closeDrawer;
    el.drawerPrevBtn.onclick = () => stepDrawer(-1);
    el.drawerNextBtn.onclick = () => stepDrawer(1);
    if (el.drawerEditNoteBtn) {
      el.drawerEditNoteBtn.onclick = () => {
        if (state.drawerMode !== "notes" || !state.drawerSlug) return;
        const p = PROBLEMS_BY_SLUG.get(state.drawerSlug);
        if (!p) return;
        if (state.noteEditing) {
          const cur = activeNotesEditor ? activeNotesEditor.getValue() : getNote(p.slug);
          destroyNotesEditor();
          setNote(p.slug, cur);
          if (!cur.trim()) {
            state.noteEditing = true;
            renderNotesDrawer(p);
            if (activeNotesEditor) activeNotesEditor.focus();
            showToast("Add some notes to view rendered Markdown");
            return;
          }
          state.noteEditing = false;
          renderNotesDrawer(p);
          if (state.view === "table" || state.view === "cards") renderProblemViews();
        } else {
          state.noteEditing = true;
          renderNotesDrawer(p);
          if (activeNotesEditor) activeNotesEditor.focus();
        }
      };
    }

    // Keyboard shortcuts
    document.addEventListener("keydown", (e) => {
      const ae = document.activeElement;
      const tag = ae ? ae.tagName : "";
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(ae && ae.isContentEditable);
      if (e.key === "Escape") {
        if (state.drawerMode) closeDrawer();
        else if (el.sidebar.classList.contains("open")) closeSidebar();
        else if (!el.backupMenu.classList.contains("hidden")) el.backupMenu.classList.add("hidden");
        else if (state.zenMode) applyZenMode(false);
      } else if ((e.key === "z" || e.key === "Z") && !typing && !e.metaKey && !e.ctrlKey && !e.altKey) {
        applyZenMode(!state.zenMode);
      } else if (e.key === "/" && !typing && !state.zenMode) {
        e.preventDefault();
        el.searchInput.focus();
        el.searchInput.select();
      } else if ((state.drawerMode === "problem" || state.drawerMode === "notes") && state.drawerSlug && !typing) {
        if (e.key === "ArrowLeft") stepDrawer(-1);
        else if (e.key === "ArrowRight") stepDrawer(1);
      }
    });
  }

  // ── Init ──────────────────────────────────────────────────────
  function init() {
    if (el.brandLogo) {
      el.brandLogo.textContent = BRAND_EMOJIS[Math.floor(Math.random() * BRAND_EMOJIS.length)];
    }
    const hasHash = Boolean(window.location.hash.replace(/^#/, ""));
    if (userState.prefs) {
      if (hasHash) {
        // Keep personal display prefs while letting shared URL hash dictate filters/sort/view
        if (userState.prefs.theme === "dark" || userState.prefs.theme === "light") state.theme = userState.prefs.theme;
        if (typeof userState.prefs.hideTags === "boolean") state.hideTags = userState.prefs.hideTags;
        if (typeof userState.prefs.hideDiff === "boolean") state.hideDiff = userState.prefs.hideDiff;
        if (typeof userState.prefs.zenMode === "boolean") state.zenMode = userState.prefs.zenMode;
        if (typeof userState.prefs.sidebarCollapsed === "boolean") {
          state.sidebarCollapsed = userState.prefs.sidebarCollapsed;
        }
        if (VALID_PAGE_SIZES.includes(Number(userState.prefs.pageSize))) {
          state.pageSize = Number(userState.prefs.pageSize);
        }
        if (["all", "exact", "heuristic"].includes(userState.prefs.dirPatKind)) {
          state.dirPatKind = userState.prefs.dirPatKind;
        }
        if (typeof userState.prefs.dirPatSort === "string" && userState.prefs.dirPatSort.includes(":")) {
          state.dirPatSort = userState.prefs.dirPatSort;
        }
        if (typeof userState.prefs.dirTopicSort === "string" && userState.prefs.dirTopicSort.includes(":")) {
          state.dirTopicSort = userState.prefs.dirTopicSort;
        }
        if (typeof userState.prefs.dirCompSort === "string" && userState.prefs.dirCompSort.includes(":")) {
          state.dirCompSort = userState.prefs.dirCompSort;
        }
      } else {
        applyPrefsObject(userState.prefs);
      }
    }
    if (hasHash) {
      restoreFromUrlHash();
    }
    applyTheme(state.theme);
    applyZenMode(state.zenMode);
    applySidebarCollapsed(state.sidebarCollapsed);

    el.segCountAll.textContent = DATA.meta.totalProblems.toLocaleString();
    el.segCountPaid.textContent = DATA.meta.paidOnlyCount.toLocaleString();
    el.segCountFree.textContent = DATA.meta.freeCount.toLocaleString();
    const updatedTxt = DATA.meta.updated ? `Updated ${DATA.meta.updated}` : "problemManager";
    el.datasetMeta.textContent = `${updatedTxt} · ${DATA.meta.totalCompanies} companies · ${DATA.meta.totalTopics} topics`;

    syncControlsFromState();
    bindEvents();
    initialized = true;
    recompute(true);
    setView(state.view);
  }

  init();
})();
