import type {
  LanguagePlugin,
  PluginContext,
  KeyInfo,
  EditResult,
  CompletionItem,
  Diagnostic,
} from "@jano-editor/plugin-types";

// ----- Keywords & Builtins -----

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
  "select",
];

const builtins = [
  // shell builtins
  "echo", "printf", "read", "cd", "pwd", "pushd", "popd",
  "test", "kill", "jobs", "bg", "fg",
  "alias", "unalias", "type", "which", "command",
  "getopts", "hash", "ulimit", "umask",
  // file ops
  "mkdir", "rmdir", "rm", "cp", "mv", "ln", "ls", "touch", "stat",
  "cat", "less", "more", "head", "tail", "tee",
  "chmod", "chown", "chgrp",
  "find", "xargs", "locate",
  // text processing
  "grep", "egrep", "fgrep", "sed", "awk", "cut", "tr", "sort", "uniq", "wc",
  "diff", "patch", "comm",
  "basename", "dirname", "realpath", "readlink",
  // network
  "curl", "wget", "ssh", "scp", "rsync", "ping", "nc", "nslookup", "dig",
  // archives
  "tar", "gzip", "gunzip", "zip", "unzip", "bzip2",
  // process
  "ps", "top", "htop", "kill", "killall", "pkill", "pgrep", "nohup",
  "nice", "renice", "timeout",
  // system
  "systemctl", "journalctl", "service",
  "mount", "umount", "df", "du", "free", "lsblk", "fdisk",
  "uname", "hostname", "uptime", "whoami", "id", "groups",
  "date", "cal", "sleep",
  // package managers
  "apt", "apt-get", "dpkg", "yum", "dnf", "pacman", "snap", "brew",
  "pip", "pip3", "npm", "npx", "pnpm", "yarn", "bun",
  // containers
  "docker", "docker-compose", "podman", "kubectl", "helm",
  // git
  "git",
  // editors / pagers
  "vi", "vim", "nano", "jano", "less", "more",
  // misc
  "sudo", "su", "env", "printenv", "xargs", "watch", "cron", "crontab",
  "make", "gcc", "python", "python3", "node", "ruby", "perl",
  "jq", "yq",
];

// common environment variables
const envVars = [
  "HOME", "USER", "PATH", "PWD", "SHELL", "TERM", "LANG", "LC_ALL",
  "EDITOR", "VISUAL", "PAGER", "DISPLAY", "XDG_CONFIG_HOME", "XDG_DATA_HOME",
  "SSH_AUTH_SOCK", "SSH_AGENT_PID", "GPG_TTY",
  "HOSTNAME", "LOGNAME", "OLDPWD", "TMPDIR", "TZ",
  "HTTP_PROXY", "HTTPS_PROXY", "NO_PROXY",
  "DOCKER_HOST", "KUBECONFIG",
  "NODE_ENV", "CI", "GITHUB_TOKEN",
];

// closing keywords that should dedent
const closingKeywords = new Set(["fi", "done", "esac"]);

// ----- Completion items -----

const keywordCompletions: CompletionItem[] = keywords.map((k) => ({
  label: k, kind: "keyword",
}));

const builtinCompletions: CompletionItem[] = builtins.map((b) => ({
  label: b, kind: "function", detail: "cmd",
}));

const envCompletions: CompletionItem[] = envVars.map((v) => ({
  label: v, kind: "variable", detail: "env",
}));

const snippetCompletions: CompletionItem[] = [
  { label: "#!/bin/bash", kind: "snippet", detail: "shebang" },
  { label: "#!/usr/bin/env bash", kind: "snippet", detail: "shebang" },
  { label: "if [ ]; then\n\nfi", insertText: "if [ ]; then\n  \nfi", kind: "snippet", detail: "if" },
  { label: "if [[ ]]; then\n\nfi", insertText: "if [[ ]]; then\n  \nfi", kind: "snippet", detail: "if" },
  { label: "for in; do\n\ndone", insertText: "for i in ; do\n  \ndone", kind: "snippet", detail: "for" },
  { label: "while; do\n\ndone", insertText: "while ; do\n  \ndone", kind: "snippet", detail: "while" },
  { label: "case in\n\nesac", insertText: "case $1 in\n  *)\n    ;;\nesac", kind: "snippet", detail: "case" },
  { label: "function() {}", insertText: "name() {\n  \n}", kind: "snippet", detail: "func" },
  { label: "<<EOF heredoc", insertText: "<<EOF\n\nEOF", kind: "snippet", detail: "heredoc" },
  { label: "set -euo pipefail", kind: "snippet", detail: "strict" },
];

// ----- Plugin -----

const plugin: LanguagePlugin = {
  name: "Shell",
  extensions: [".sh", ".bash", ".zsh"],

  highlight: {
    keywords,
    patterns: {
      comment: /#.*$/gm,
      string: /(?<![\\])"(?:[^"\\]|\\.)*"|'[^']*'/g,
      number: /\b\d+\b/g,
      variable: /\$\{[^}]*\}|\$\([^)]*\)|\$[A-Za-z_]\w*|\$[0-9@#?!$*-]/g,
      operator: /[|&]{1,2}|;;?|>>?|<<?|[!=]=?/g,
      function: /\b[A-Za-z_]\w*(?=\s*\(\))/g,
      builtin: new RegExp(`\\b(?:${builtins.map((b) => b.replace(/[+.*?^${}()|[\]\\]/g, "\\$&")).join("|")})\\b`, "g"),
      constant: /\b[A-Z_][A-Z0-9_]{2,}\b/g,
    },
  },

  onKeyDown(key: KeyInfo, ctx: PluginContext) {
    // Ctrl+/ → toggle comment
    if (key.ctrl && key.name === "/") {
      const lines = [...ctx.lines];
      const affectedLines = new Set<number>();
      for (const c of ctx.cursors) {
        if (c.anchor) {
          const startY = Math.min(c.position.line, c.anchor.line);
          const endY = Math.max(c.position.line, c.anchor.line);
          for (let l = startY; l <= endY; l++) affectedLines.add(l);
        } else {
          affectedLines.add(c.position.line);
        }
      }
      const sorted = [...affectedLines].sort((a, b) => a - b);
      const allCommented = sorted.every((l) => lines[l].trimStart().startsWith("#"));

      for (const l of sorted) {
        if (allCommented) {
          const idx = lines[l].indexOf("#");
          const end = lines[l][idx + 1] === " " ? idx + 2 : idx + 1;
          lines[l] = lines[l].substring(0, idx) + lines[l].substring(end);
        } else {
          const m = lines[l].match(/^(\s*)/);
          const indent = m ? m[1].length : 0;
          lines[l] = lines[l].substring(0, indent) + "# " + lines[l].substring(indent);
        }
      }
      return {
        handled: true,
        edit: { replaceAll: lines, cursors: ctx.cursors.map((c) => ({ ...c })) },
      };
    }
    return null;
  },

  onCursorAction(ctx: PluginContext): EditResult | null {
    if (!ctx.action) return null;

    const cursor = ctx.action.cursor;
    const curLine = cursor.position.line;
    const tabSize = ctx.settings.tabSize;

    // auto-dedent when typing closing keywords (fi, done, esac) or }
    if (ctx.action.type === "char") {
      const line = ctx.lines[curLine];
      const trimmed = line.trim();

      // closing bracket }
      if (ctx.action.char === "}" && /^\s+\}$/.test(line)) {
        for (let i = curLine - 1; i >= 0; i--) {
          if (ctx.lines[i].trimEnd().endsWith("{")) {
            const openMatch = ctx.lines[i].match(/^(\s*)/);
            const openIndent = openMatch ? openMatch[1] : "";
            return {
              edits: [{
                range: { start: { line: curLine, col: 0 }, end: { line: curLine, col: line.length } },
                text: openIndent + "}",
              }],
              cursors: [{ position: { line: curLine, col: openIndent.length + 1 }, anchor: null }],
            };
          }
        }
      }

      // closing keywords: fi, done, esac
      if (closingKeywords.has(trimmed) && /^\s+/.test(line)) {
        // find the matching opening keyword
        const closeToOpen: Record<string, string[]> = {
          fi: ["if"],
          done: ["for", "while", "until", "select"],
          esac: ["case"],
        };
        const openers = closeToOpen[trimmed];
        if (openers) {
          let depth = 1;
          for (let i = curLine - 1; i >= 0; i--) {
            const t = ctx.lines[i].trim();
            if (t === trimmed) depth++;
            for (const op of openers) {
              if (t.startsWith(op + " ") || t === op) depth--;
            }
            if (depth === 0) {
              const openMatch = ctx.lines[i].match(/^(\s*)/);
              const openIndent = openMatch ? openMatch[1] : "";
              if (line !== openIndent + trimmed) {
                return {
                  edits: [{
                    range: { start: { line: curLine, col: 0 }, end: { line: curLine, col: line.length } },
                    text: openIndent + trimmed,
                  }],
                  cursors: [{ position: { line: curLine, col: openIndent.length + trimmed.length }, anchor: null }],
                };
              }
              break;
            }
          }
        }
      }

      return null;
    }

    // auto-indent on newline
    if (ctx.action.type !== "newline") return null;

    const prevLine = curLine > 0 ? ctx.lines[curLine - 1] : "";
    const match = prevLine.match(/^(\s*)/);
    let indent = match ? match[1] : "";
    const trimmed = prevLine.trimEnd();

    // increase indent after then, do, else, elif, {, (
    if (/\b(then|do|else|elif)\s*$/.test(trimmed) || /[{(]\s*$/.test(trimmed)) {
      indent += " ".repeat(tabSize);
    }
    // function with brace on same line
    else if (/\bfunction\s+\w+/.test(trimmed) && /\{\s*$/.test(trimmed)) {
      indent += " ".repeat(tabSize);
    }
    // line continuation
    else if (trimmed.endsWith("\\")) {
      indent += " ".repeat(tabSize);
    }
    // pipe continuation: line ends with |
    else if (trimmed.endsWith("|")) {
      indent += " ".repeat(tabSize);
    }

    if (indent.length === 0) return null;

    return {
      edits: [{
        range: { start: { line: curLine, col: 0 }, end: { line: curLine, col: 0 } },
        text: indent,
      }],
      cursors: [{ position: { line: curLine, col: indent.length }, anchor: null }],
    };
  },

  onComplete(ctx: PluginContext): CompletionItem[] | null {
    const cursor = ctx.cursors[0];
    if (!cursor) return null;

    const line = ctx.lines[cursor.position.line] ?? "";
    const col = cursor.position.col;

    // after $ → suggest env vars
    if (col > 0 && line[col - 1] === "$") {
      return envCompletions;
    }

    // after ${ → suggest env vars
    if (col > 1 && line.substring(col - 2, col) === "${") {
      return envCompletions;
    }

    // first line, empty or starts with #! → shebang
    if (cursor.position.line === 0 && (line === "" || line.startsWith("#!"))) {
      return snippetCompletions.filter((s) => s.detail === "shebang");
    }

    // general: all completions, let the editor filter
    const items: CompletionItem[] = [
      ...snippetCompletions,
      ...keywordCompletions,
      ...builtinCompletions,
    ];

    // add env vars prefixed with $ for general completion too
    for (const v of envVars) {
      items.push({ label: "$" + v, insertText: "$" + v, kind: "variable", detail: "env" });
    }

    return items;
  },

  onValidate(lines: readonly string[]): Diagnostic[] {
    try {
      const { execSync } = require("node:child_process");
      const src = lines.join("\n");
      execSync("bash -n", { input: src, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] });
      return [];
    } catch (err: any) {
      const stderr = err.stderr || "";
      const diagnostics: Diagnostic[] = [];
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
