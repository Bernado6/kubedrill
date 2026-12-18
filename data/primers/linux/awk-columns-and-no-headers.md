# Taking one column: --no-headers then awk
`kubectl get` prints a table. `--no-headers` drops the title row, awk picks a column by number. Together they copy exactly what a task calls "the column as shown".

## In plain words
awk reads each line, splits it on whitespace, and numbers the pieces `$1`, `$2`, `$3`. `awk '{print $2}'` prints the second piece of every line. The single quotes matter: without them bash eats the braces and tries to expand `$2` itself.

Without `--no-headers`, the title row is a line too, so awk prints `ENDPOINTS` above the value and the file has two lines. The grader compares the file against the one value. Put the flag on the kubectl side, before the pipe, where it belongs.

Column numbers depend on the table. `k get ep` has NAME ENDPOINTS AGE, so endpoints are `$2`. `k get nodes -o wide` has the INTERNAL-IP in `$6`. Count once with the header visible, then add `--no-headers` and the awk.

## See it on your cluster
```bash
k get ep web-svc
k get ep web-svc --no-headers | awk '{print $2}'
k get nodes -o wide --no-headers | awk '{print $6}' > /opt/course/2/node-ip.txt
cat -A /opt/course/2/node-ip.txt
```
First look with the header to count the column. Then the one-liner. Then prove the file with `cat -A`: one line, one `$` at the end.

## Where it bites
Running the pipe once without `--no-headers`, seeing the header, then running it again: two commands for one line, every time. Make the pair a single phrase you type without thinking. The other trap is the name: `k get ep` without a Service name lists every Service in the namespace, and awk happily takes column two from the wrong row. Name the object.

When the task says "the number only", awk is the wrong tool; that is a job for jsonpath, which reads the field itself rather than a printed table.
