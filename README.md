# jano-plugin-shell

Shell/Bash syntax highlighting and validation plugin for [jano editor](https://janoeditor.dev).

## Features

- Syntax highlighting (keywords, builtins, variables, strings, comments)
- Variable expansion (`$VAR`, `${VAR}`, `$1`, `$@` etc.)
- Function definitions highlighted
- Constants (UPPER_CASE) highlighted
- Auto-indent after `then`, `do`, `else`, `{`, `(`
- Auto-indent for line continuations (`\`)
- Validation via `bash -n` syntax check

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
