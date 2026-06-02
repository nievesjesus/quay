import type { ToolSchema } from "@/types";

export const TOOL_SCHEMAS: ToolSchema[] = [
  {
    name: "read_page",
    description:
      "Read the main text content of the active tab. Returns a cleaned representation of visible text plus the URL and title.",
    parameters: {
      type: "object",
      properties: {
        tabId: { type: "number", description: "Optional tab id. Defaults to active session tab." },
        includeLinks: { type: "boolean", description: "Include href for anchors. Default false." },
      },
    },
  },
  {
    name: "list_clickables",
    description:
      "List interactive elements (links, buttons, inputs) on the active tab with stable indexes for click_element / type_text. Results are ranked by relevance — in-viewport and real controls first — so the most useful targets survive the limit. Each item includes `vp` (true if currently in the viewport). Pass `query` to keep only elements whose text/name/placeholder contains it (great for finding a specific button), or `viewportOnly:true` to ignore off-screen elements.",
    parameters: {
      type: "object",
      properties: {
        tabId: { type: "number" },
        limit: { type: "number", description: "Max elements. Default 80." },
        query: {
          type: "string",
          description: "Only return elements whose text/name/placeholder contains this (case-insensitive).",
        },
        viewportOnly: {
          type: "boolean",
          description: "Only return elements currently visible in the viewport. Default false.",
        },
      },
    },
  },
  {
    name: "click_element",
    description:
      "Click an element. Use the index from list_clickables, OR a CSS selector (for recipe replay).",
    parameters: {
      type: "object",
      properties: {
        index: { type: "number" },
        selector: { type: "string", description: "CSS selector (alternative to index)." },
        tabId: { type: "number" },
      },
    },
  },
  {
    name: "type_text",
    description:
      "Type text into an input, textarea, contenteditable, or <select>. Use the index from list_clickables, OR a CSS selector. For <select>, pass the option text or value.",
    parameters: {
      type: "object",
      properties: {
        index: { type: "number" },
        selector: { type: "string" },
        text: { type: "string" },
        submit: { type: "boolean", description: "Press Enter after typing. Default false." },
        tabId: { type: "number" },
      },
      required: ["text"],
    },
  },
  {
    name: "scroll",
    description: "Scroll the active tab by a number of pixels (positive = down).",
    parameters: {
      type: "object",
      properties: {
        dy: { type: "number" },
        tabId: { type: "number" },
      },
      required: ["dy"],
    },
  },
  {
    name: "screenshot",
    description:
      "Capture a screenshot of the active tab for the end user to review. The image itself is NOT returned to you — only metadata. Use read_page or list_clickables to inspect page content.",
    parameters: {
      type: "object",
      properties: {
        tabId: { type: "number" },
      },
    },
  },
  {
    name: "open_tab",
    description:
      "Open a URL in a new tab inside the current Quay session tab group. Opens in the background by default so the user's view stays on the main tab; pass active:true ONLY when the user explicitly asked to switch to the new tab. You can still read_page / list_clickables / etc. on a background tab without focusing it. Returns the new tabId.",
    parameters: {
      type: "object",
      properties: {
        url: { type: "string" },
        active: {
          type: "boolean",
          description:
            "Focus the new tab. Default false — keep the user on the main tab unless they explicitly asked to switch.",
        },
      },
      required: ["url"],
    },
  },
  {
    name: "switch_tab",
    description:
      "Make a session tab the active (visually focused) tab. Only call when the user explicitly asked to switch, or a tool genuinely needs the tab to be in the foreground — otherwise read/interact with tabs in the background instead.",
    parameters: {
      type: "object",
      properties: { tabId: { type: "number" } },
      required: ["tabId"],
    },
  },
  {
    name: "close_tab",
    description: "Close a tab by id.",
    parameters: {
      type: "object",
      properties: { tabId: { type: "number" } },
      required: ["tabId"],
    },
  },
  {
    name: "list_session_tabs",
    description: "List the tabs that belong to the current Quay session tab group.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "remember",
    description:
      "Save a fact, note, or preference into this session's persistent memory. MUST be called whenever the user asks you to remember, save, note, record, or 'guardar en memoria' something. Also call it proactively when you discover information the user will likely need in future turns (preferences, profile facts, important URLs, names, decisions). Each call stores one (key, value) pair; call it multiple times for multiple facts.",
    parameters: {
      type: "object",
      properties: {
        key: {
          type: "string",
          description: "Short identifier for the fact, e.g. 'user.role' or 'project.deadline'.",
        },
        value: {
          type: "string",
          description: "The fact itself, in natural language.",
        },
      },
      required: ["key", "value"],
    },
  },
  {
    name: "forget",
    description: "Delete a memory entry by key from this session's memory.",
    parameters: {
      type: "object",
      properties: { key: { type: "string" } },
      required: ["key"],
    },
  },
  {
    name: "list_memory",
    description: "List all memory entries for this session.",
    parameters: { type: "object", properties: {} },
  },
  {
    name: "wait",
    description: "Sleep for a short duration (ms), useful after navigating/clicking.",
    parameters: {
      type: "object",
      properties: { ms: { type: "number" } },
      required: ["ms"],
    },
  },
  {
    name: "wait_for",
    description:
      "Wait until a condition holds on the page, then return — far better than a fixed `wait` for SPAs and async content. Provide a CSS `selector` and/or `textContains` (substring match, case-insensitive). Set `gone:true` to wait for it to DISAPPEAR (e.g. a loading spinner). Optional `stableMs` requires the condition to hold continuously for that long (settles flicker). Returns `{ matched, waitedMs }`, or `{ matched:false, timedOut:true }` if it never happened within `timeoutMs`. Read-only.",
    parameters: {
      type: "object",
      properties: {
        selector: { type: "string", description: "CSS selector to wait for." },
        textContains: {
          type: "string",
          description:
            "Substring to wait for (in the selector's text if given, else anywhere on the page).",
        },
        gone: {
          type: "boolean",
          description: "Wait for the selector/text to be ABSENT instead of present.",
        },
        stableMs: {
          type: "number",
          description: "Require the condition to hold continuously for this many ms.",
        },
        timeoutMs: {
          type: "number",
          description: "Give up after this many ms (default 8000, max 30000).",
        },
        tabId: { type: "number" },
      },
    },
  },
  {
    name: "get_console_logs",
    description:
      "Read recent console output and uncaught errors from the active tab (log/info/warn/error/debug), captured since the session started on that tab. Useful to debug the page, detect silent failures, or verify that a script ran.",
    parameters: {
      type: "object",
      properties: {
        tabId: { type: "number" },
        levels: {
          type: "array",
          items: { type: "string", enum: ["log", "info", "warn", "error", "debug"] },
          description: "Filter by levels. Omit to include all.",
        },
        limit: { type: "number", description: "Max entries. Default 50." },
        includeDialogs: {
          type: "boolean",
          description: "Also return any intercepted native dialogs (alert/confirm/prompt).",
        },
      },
    },
  },
  {
    name: "press_key",
    description:
      "Send a keyboard key to the active tab (e.g. Enter, Tab, Escape, ArrowDown, 'a'). Targets the element at the given index from list_clickables, or document.activeElement if omitted.",
    parameters: {
      type: "object",
      properties: {
        key: { type: "string", description: "Key value, e.g. 'Enter', 'Escape', 'Tab', 'a'." },
        index: {
          type: "number",
          description: "Target element index from list_clickables. Omit to use the focused element.",
        },
        ctrl: { type: "boolean" },
        shift: { type: "boolean" },
        alt: { type: "boolean" },
        meta: { type: "boolean" },
        tabId: { type: "number" },
      },
      required: ["key"],
    },
  },
  {
    name: "hover",
    description:
      "Hover the mouse over an element (fires mouseover/enter/move). Needed for menus or tooltips that only appear on hover.",
    parameters: {
      type: "object",
      properties: {
        index: { type: "number" },
        selector: { type: "string" },
        tabId: { type: "number" },
      },
    },
  },
  {
    name: "do_sequence",
    description:
      "Run several interaction steps in ONE call — use it for a known, linear flow (e.g. click a field → type → click submit) to cut round-trips. Steps run in order and STOP at the first failure (the response reports failedAt + per-step results). Each step still resolves elements live, so call list_clickables first and reference indexes, or use stable selectors. Requires one approval for the whole batch. Do NOT use it to explore — only when you already know the steps.",
    parameters: {
      type: "object",
      properties: {
        actions: {
          type: "array",
          description: "Ordered steps to execute.",
          items: {
            type: "object",
            properties: {
              type: {
                type: "string",
                enum: ["click", "type", "hover", "press_key", "scroll", "wait", "wait_for"],
              },
              index: { type: "number", description: "Element index (click/type/hover/press_key)." },
              selector: { type: "string", description: "CSS selector alternative to index." },
              text: { type: "string", description: "Text to type (type)." },
              submit: { type: "boolean", description: "Press Enter after typing (type)." },
              key: { type: "string", description: "Key to press (press_key)." },
              dy: { type: "number", description: "Pixels to scroll (scroll)." },
              ms: { type: "number", description: "Milliseconds to wait (wait)." },
              textContains: { type: "string", description: "(wait_for) text to wait for." },
              gone: { type: "boolean", description: "(wait_for) wait for selector/text to disappear." },
            },
            required: ["type"],
          },
        },
        tabId: { type: "number" },
      },
      required: ["actions"],
    },
  },
  {
    name: "fill_form",
    description:
      "Fill multiple form fields in one call. Match each field by CSS `selector` or by `label` (matches a visible <label>, placeholder, name, or aria-label, case-insensitive). Set `value` directly, or `fromMemory` to pull a saved memory entry by key (e.g. 'profile.email'). REFUSES password fields — never use this to log in. Optionally `submit:true` to submit the form afterward. Returns per-field results.",
    parameters: {
      type: "object",
      properties: {
        fields: {
          type: "array",
          items: {
            type: "object",
            properties: {
              selector: { type: "string", description: "CSS selector for the field." },
              label: {
                type: "string",
                description: "Field label / placeholder / name to match (if no selector).",
              },
              value: { type: "string", description: "Value to enter." },
              fromMemory: {
                type: "string",
                description: "Memory key whose value to use instead of `value`.",
              },
            },
          },
        },
        submit: { type: "boolean", description: "Submit the form after filling. Default false." },
        tabId: { type: "number" },
      },
      required: ["fields"],
    },
  },
  {
    name: "exec_js",
    description:
      "Execute arbitrary JavaScript in the page (MAIN world) and return the JSON-serialized result of the last expression. Prefer this over building many small tools when you need to extract or transform custom data. The code runs as an async function body, so you can use await.",
    parameters: {
      type: "object",
      properties: {
        code: {
          type: "string",
          description:
            "JS source. The last expression's value is returned. Example: `return document.querySelectorAll('article').length;`",
        },
        tabId: { type: "number" },
      },
      required: ["code"],
    },
  },
  {
    name: "web_search",
    description:
      "Search the web and return results (title, URL, extracted content snippet). Use when the user's question needs current information or facts not on the current page or in your knowledge. Prefer a single focused query; re-query only if the first result set is clearly off-topic.",
    parameters: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search query." },
        max_results: {
          type: "number",
          description: "How many results to return. Default 5, max 10.",
        },
      },
      required: ["query"],
    },
  },
  {
    name: "extract_structured",
    description:
      "Pull structured data from a page whose DOM structure you ALREADY KNOW from this conversation — a prior read_page/list_clickables call on this tab, a recorded recipe, or a layout you examined earlier. DO NOT use this as the first call on an unseen page: guessing CSS selectors blindly fails almost every time and costs more tokens than just calling read_page. If you have not read this page yet, call read_page (or list_clickables for link grids) first. Each field returns `{ value, matches, hint? }`: `value` is the extracted text/attribute (string, array if multi, or null), `matches` is how many elements the selector hit (0 = selector wrong or content not yet rendered), and `hint` suggests alternative selectors that DO exist on the page. If every field returns matches=0 the response also includes a `pageText` fallback so you can recover without a second round-trip. For lists of records (products, rows, cards), set `multi: true` on the container selector and use nested `fields` (scoped to each match) to pull multiple attrs per row in ONE call instead of parallel arrays.",
    parameters: {
      type: "object",
      properties: {
        fields: {
          type: "array",
          items: {
            type: "object",
            properties: {
              name: { type: "string", description: "Output key." },
              selector: { type: "string", description: "CSS selector." },
              attribute: {
                type: "string",
                description:
                  "'text' (default — normalized textContent, works on off-screen elements), 'innerText' (visible text only), 'html' (innerHTML), 'outerHTML', or an attribute name ('href', 'src', 'data-id', …).",
              },
              multi: {
                type: "boolean",
                description:
                  "If true, selector matches many elements and value is an array.",
              },
              fields: {
                type: "array",
                description:
                  "Only with multi:true. Sub-fields extracted relative to each matched element (CSS selectors scoped to the row). Use this to get tabular records like [{title, href, price}, …] in one call.",
                items: {
                  type: "object",
                  properties: {
                    name: { type: "string" },
                    selector: { type: "string" },
                    attribute: { type: "string" },
                  },
                  required: ["name", "selector"],
                },
              },
            },
            required: ["name", "selector"],
          },
        },
        tabId: { type: "number" },
      },
      required: ["fields"],
    },
  },
];

export const WRITING_TOOLS = new Set<string>([
  "click_element",
  "type_text",
  "open_tab",
  "close_tab",
  "switch_tab",
  "scroll",
  "press_key",
  "hover",
  "exec_js",
  "do_sequence",
  "fill_form",
]);
