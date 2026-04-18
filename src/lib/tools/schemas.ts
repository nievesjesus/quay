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
      "List interactive elements (links, buttons, inputs) on the active tab with stable indexes that can be used with click_element or type_text.",
    parameters: {
      type: "object",
      properties: {
        tabId: { type: "number" },
        limit: { type: "number", description: "Max elements. Default 80." },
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
      "Open a URL in a new tab inside the current Quay session tab group. Returns the new tabId.",
    parameters: {
      type: "object",
      properties: {
        url: { type: "string" },
        active: { type: "boolean", description: "Focus the new tab. Default true." },
      },
      required: ["url"],
    },
  },
  {
    name: "switch_tab",
    description: "Make a session tab the active tab.",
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
      "Extract structured data from the current page using CSS selectors. Faster than read_page for known page layouts. Each field pulls either textContent (default), an attribute, or innerHTML.",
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
                  "Either 'text' (default), 'html', or the attribute name (e.g. 'href', 'src').",
              },
              multi: {
                type: "boolean",
                description: "If true, return an array from all matching elements.",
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
]);
