# vim, the eight things you need for YAML
Insert with `i`, leave insert with Esc, save and quit with `:wq`. Indentation is the whole game in YAML, so set spaces once and paste in paste mode.

## In plain words
vim has two moods. In normal mode keys are commands; in insert mode keys are text. You start in normal mode. `i` enters insert mode at the cursor, Esc returns. Every `:` command, like `:wq`, is typed in normal mode, so if `wq!` appears in your file you forgot the colon or you were still inserting. Esc first, then `:wq`.

The commands that pay for themselves:
- `:wq` save and quit, `:q!` quit without saving, `u` undo.
- `dd` delete a line, `yy` copy a line, `p` paste below. `5dd` deletes five.
- `/word` then Enter finds word; `n` finds the next.
- `>>` and `<<` indent and outdent the current line by one shift width; `V` then arrows then `>` indents a block.
- `:set paste` before pasting YAML from the browser, so vim does not re-indent every line into a staircase. `:set nopaste` after.
- `:%s/webfrontend/web-frontend/g` replaces everywhere in the file.

The one-time setup that makes Tab behave: `printf 'set ts=2 sw=2 et\n' > ~/.vimrc`. Two-space tabs, expanded to spaces, which is what Kubernetes YAML wants.

## See it on your cluster
```bash
k expose deploy api --name api-np --port 8080 --target-port 80 --type NodePort $do > /opt/course/2/svc.yaml
vim /opt/course/2/svc.yaml
```
Open the generated file, find `targetPort`, press `o` to open a line below it, type `nodePort: 30080` aligned with the line above, Esc, `:wq`. Then `k apply -f`.

## Where it bites
`k edit` opens the live object in vim and applies it on `:wq`. If the YAML is invalid it reopens with the error at the top; read it, fix the indentation, save again. If you `:q!` out of `k edit`, nothing changes, which is the safe way to abandon an edit you no longer trust. A YAML list item is a dash and a space; a child key is two spaces deeper than its parent. When a policy "does not work" and the selectors look right, count the spaces.
