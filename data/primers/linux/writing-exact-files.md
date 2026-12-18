# Writing a file with exactly the lines asked for
Three tools, from fastest to safest: `printf` with a quoted format, two `echo` lines with `>` then `>>`, or vim. Then `cat -A` to prove the result.

## In plain words
Tasks that say "write exactly two lines, nothing else" are graded byte for byte. The file must have the right text, a newline after each line, and no header, prompt or stray space. Which tool you use does not matter to the grader; which tool you can get right first time under the clock does.

`printf 'line one\nline two\n' > file` is one line and ideal when the quotes are right. The entire format goes in single quotes so bash leaves the `\n` alone, and printf turns each `\n` into a newline. A `$` inside would be literal too, which is what you want.

`echo "line one" > file; echo "line two" >> file` has nothing to remember: `>` creates, `>>` appends, echo adds the newline itself.

`vim file`, type the lines, `:wq`. Slowest, but it always works and you can see what you wrote.

`cat -A file` shows every line ending as `$`, tabs as `^I`, and odd bytes as `M-`. Two lines, two `$`, nothing else: done.

## See it on your cluster
```bash
printf 'shop: REACHED\ncrawler: BLOCKED\n' > /tmp/r.txt; cat -A /tmp/r.txt
echo "shop: REACHED" > /tmp/r.txt; echo "crawler: BLOCKED" >> /tmp/r.txt; cat -A /tmp/r.txt
```
Run both until each produces the same `cat -A` output first time. Pick the one your fingers prefer and keep it.

## Where it bites
Four failed printf attempts and then running the checks with no file at all. The knowledge was complete; the marks went to a formatting command. The rule: a one-liner that fails twice is a signal to change tool, not to try a third time. Thirty seconds in vim or two echoes beats another guess.

And `>` creates the file before the command runs, so a half-finished line can leave an empty or wrong file behind. Always `cat -A` the file you were asked for before you say done.
