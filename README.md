# jano-plugin-shell

Shell/Bash syntax highlighting and validation plugin for [jano editor](https://janoeditor.dev).

## Features

- Syntax highlighting (keywords, builtins, variables, strings, comments, constants)
- 70+ builtin commands highlighted (docker, kubectl, git, systemctl, apt, npm, curl, jq...)
- Variable expansion (`$VAR`, `${VAR}`, `$()`, `$1`, `$@` etc.)
- Auto-indent after `then`, `do`, `else`, `{`, `(`, pipe `|` and line continuation `\`
- Auto-dedent when typing `fi`, `done`, `esac`, `}`
- Toggle comment (Ctrl+/)
- Autocomplete: keywords, builtins, env vars (after `$`), snippets (if/for/while/case/function/heredoc)
- Validation via `bash -n` syntax check (respects editor tabSize setting)

## Install

```bash
jano plugin install shell
```

## Supported Files

- `.sh`
- `.bash`
- `.zsh`

## License

MIT
