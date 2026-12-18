# Redirection, pipes and the exit code
`>` writes a command's output to a file, `>>` appends, `|` feeds it to the next command. Every command also leaves a hidden verdict, the exit code, and `&&` and `||` act on it.

## In plain words
A command has two output streams: normal output (stdout, stream 1) and errors (stderr, stream 2). `>` captures only stream 1. That is why the Endpoints deprecation warning never lands in your file: it goes to stream 2, which `>` ignores. `2>&1` redirects stream 2 into stream 1 so both go the same way, and `>/dev/null 2>&1` throws both away.

When a command finishes it reports success (exit code 0) or failure (anything else). `a && b` runs b only if a succeeded. `a || b` runs b only if a failed. Chain them and you get a one-word test: `wget … >/dev/null 2>&1 && echo REACHED || echo BLOCKED`. Output discarded, verdict printed.

One trap: `>` creates the file the instant the line starts, before the command has produced anything. A curl that hangs and gets Ctrl-C leaves a zero-byte file behind. That is why you check the file after writing it.

## See it on your cluster
```bash
k get ep web-svc --no-headers | awk '{print $2}' > /opt/course/1/endpoints.txt
cat /opt/course/1/endpoints.txt
k exec tmp -- curl -s web-svc:80 > /opt/course/1/response.html && head -3 /opt/course/1/response.html
echo "shop: REACHED" > r.txt; echo "crawler: BLOCKED" >> r.txt; cat -A r.txt
```
The first writes one column to a file; the warning goes to your screen, not the file. The third writes, then shows the first three lines only if curl succeeded. The fourth builds a two-line file with no escapes to remember: `>` for the first line, `>>` for the second.

## Where it bites
`head -3` with no filename reads from the keyboard and appears to hang; give it the file. `>` on the wrong side of a pipe, or a `;` where you meant `&&`, runs the second command regardless of the first. And `k exec pod -- cmd > file` puts the file on the node, not in the Pod, because the `>` is read by your shell before `k exec` ever runs.
