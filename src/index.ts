import type { LanguagePlugin, PluginContext, Diagnostic } from "@jano-editor/plugin-types";

const keywords = [
  "if", "then", "else", "elif", "fi",
  "for", "while", "until", "do", "done",
  "case", "esac", "in",
  "function", "return", "exit",
  "local", "export", "readonly", "declare", "typeset", "unset",
  "source", "eval", "exec", "set", "shift",
  "break", "continue",
  "trap", "wait",
  "true", "false",
];

const builtins = [
  "echo", "printf", "read", "cd", "pwd", "pushd", "popd",
  "test", "kill", "jobs", "bg", "fg",
  "alias", "unalias", "type", "which", "command",
  "getopts", "hash", "ulimit", "umask",
  "mkdir", "rm", "cp", "mv", "ls", "cat", "grep", "sed", "awk",
  "chmod", "chown", "find", "xargs", "sort", "uniq", "wc",
  "head", "tail", "tee", "cut", "tr", "dirname", "basename",
  "curl", "wget",
];

const plugin: LanguagePlugin = {
  name: "Shell",
  extensions: [".sh", ".bash", ".zsh"],

  highlight: {
    keywords,
    patterns: {
      comment: /#.*$/gm,
      string: /(?<![\\])"(?:[^"\\]|\\.)*"|'[^']*'/g,
      number: /\b\d+\b/g,
      variable: /\$\{[^}]*\}|\$[A-Za-z_]\w*|\$[0-9@#?!$*-]/g,
      operator: /[|&]{1,2}|;;?|>>?|<<?|[!=]=?/g,
      function: /\b[A-Za-z_]\w*(?=\s*\(\))/g,
      builtin: new RegExp(`\\b(?:${builtins.join("|")})\\b`, "g"),
      constant: /\b[A-Z_][A-Z0-9_]{2,}\b/g,
    },
  },

  onCursorAction(ctx: PluginContext) {
    if (!ctx.action || ctx.action.type !== "newline") return null;

    const cursor = ctx.action.cursor;
    const curLine = cursor.position.line;
    const prevLine = curLine > 0 ? ctx.lines[curLine - 1] : "";
    const match = prevLine.match(/^(\s*)/);
    let indent = match ? match[1] : "";

    const trimmed = prevLine.trimEnd();

    // increase indent after then, do, else, elif, {, (
    if (/\b(then|do|else|elif)\s*$/.test(trimmed) || /[{(]\s*$/.test(trimmed)) {
      indent += " ".repeat(ctx.settings.tabSize);
    }
    // increase indent after function name()
    else if (/\bfunction\s+\w+/.test(trimmed) && /\{\s*$/.test(trimmed)) {
      indent += " ".repeat(ctx.settings.tabSize);
    }
    // line continuation with backslash
    else if (trimmed.endsWith("\\")) {
      indent += " ".repeat(ctx.settings.tabSize);
    }

    if (indent.length === 0) return null;

    return {
      edits: [
        {
          range: { start: { line: curLine, col: 0 }, end: { line: curLine, col: 0 } },
          text: indent,
        },
      ],
      cursors: [{ position: { line: curLine, col: indent.length }, anchor: null }],
    };
  },

  onValidate(lines: readonly string[]): Diagnostic[] {
    // use bash -n for syntax checking
    try {
      const { execSync } = require("node:child_process");
      const src = lines.join("\n");
      execSync("bash -n", { input: src, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
      return [];
    } catch (err: any) {
      const stderr = err.stderr || "";
      const diagnostics: Diagnostic[] = [];
      // parse "bash: line N: message" format
      const re = /line (\d+): (.+)/g;
      let m;
      while ((m = re.exec(stderr)) !== null) {
        diagnostics.push({
          line: Math.max(0, parseInt(m[1], 10) - 1),
          col: 0,
          severity: "error",
          message: m[2].trim(),
        });
      }
      // if we couldn't parse but there's stderr, show first line
      if (diagnostics.length === 0 && stderr.trim()) {
        diagnostics.push({
          line: 0,
          col: 0,
          severity: "error",
          message: stderr.trim().split("\n")[0],
        });
      }
      return diagnostics;
    }
  },
};

export default plugin;
