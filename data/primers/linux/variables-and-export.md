# $do and $now: shell variables as typing shortcuts
`export do="--dry-run=client -o yaml"` stores a string under the name `do`. Typing `$do` later pastes it back. No space on either side of the equals sign, and the value in quotes because it contains spaces.

## In plain words
A shell variable is a named clipboard. Assignment is `name=value` with the three parts touching. `do= "…"` with a space is read as "run the command `do` with the environment variable set to nothing and `…` as its argument", which fails or, worse, silently leaves `$do` empty so your next `k run … $do` creates the object instead of printing YAML.

`export` makes the variable visible to programs the shell starts; plain `do=…` would be enough for your own command lines, but export is the habit and it is harmless.

Variables are per shell. A new ssh session, a new terminal, or the next exam host does not have them. Set them again after every `ssh`, then `echo $do; echo $now` to prove they are there.

## See it on your cluster
```bash
export do="--dry-run=client -o yaml" now="--force --grace-period=0"
echo $do; echo $now
k run tmp --image=nginx:1.27-alpine $do
k delete pod tmp $now
```
The first line sets both in one command. The echo prints the two strings. The third prints a Pod manifest without creating anything. The fourth deletes a Pod without the thirty-second grace wait.

## Where it bites
A bare `$WORD` anywhere in a command is a variable, whether you meant it or not: `printf shop:$REACHED` prints `shop:` because `$REACHED` was never set. If you want a literal dollar sign, single quotes or a backslash. Also, an empty variable disappears entirely, so `k run tmp --image=x $do` with `$do` unset simply runs `k run tmp --image=x` and creates the Pod, which is why you echo it first.
