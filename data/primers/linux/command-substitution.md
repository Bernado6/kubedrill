# $(…) pastes a command's output into the line
Bash runs whatever is inside `$( )` first, replaces the whole `$( )` with its output, and only then runs the outer command. The parentheses are the edges of the paste.

## In plain words
`curl http://$(cat node-ip.txt):30080` is two steps. Step one, bash runs `cat node-ip.txt` and gets `192.168.100.22`. Step two, bash substitutes that in and runs `curl http://192.168.100.22:30080`. The `:30080` sits outside the parentheses because it is not part of what cat should do.

Write `$(cat node-ip.txt:30080)` and you have moved the port inside the paste. Now step one is `cat node-ip.txt:30080`, a file that does not exist, so cat fails, the substitution is empty, and curl is asked for `http://`. The error message names the file with the port glued on, which is the clue.

Wrap the whole URL in double quotes when the file might contain spaces, and never single quotes, which would stop the substitution running at all.

## See it on your cluster
```bash
cat /opt/course/2/node-ip.txt
echo "http://$(cat /opt/course/2/node-ip.txt):30080"
curl -s "http://$(cat /opt/course/2/node-ip.txt):30080" > /opt/course/2/response.html && head -3 /opt/course/2/response.html
```
The `echo` line is the free rehearsal: it prints the URL bash will build, so you see the paste before curl spends time on it. If the echo looks right, replace `echo` with `curl -s` and add the redirect.

## Where it bites
Besides the port-inside-the-parentheses slip, two more. A file with a trailing newline is fine, bash strips it; a file with a header line is not, because the paste becomes two words. And on the exam, `$(…)` is also how you reuse something you just looked up: `k exec $(k get pod -l app=api -o name) -- …` saves retyping a generated Pod name.
