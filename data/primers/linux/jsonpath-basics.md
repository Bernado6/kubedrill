# jsonpath reads one field straight out of the object
`-o jsonpath='{.spec.ports[0].nodePort}'` prints the value and nothing else. It is the tool for "the number only", where awk on a printed table is the tool for "the column as shown".

## In plain words
Every object kubectl shows you is a tree. jsonpath is a path through that tree, written inside braces: `.spec` then `.ports`, which is a list, so `[0]` for the first entry, then `.nodePort`. kubectl prints what it finds there, with no header, no newline, no formatting. Add `{"\n"}` at the end to get the newline a file wants.

The flag is `-o jsonpath=…`, one flag, one value. `-o yaml jsonpath=…` is two values to a flag that takes one, so kubectl reads the second as a resource name and complains it was not found.

To discover the path, print the object as YAML once and follow the nesting with your eyes, or ask `k explain svc.spec.ports`.

## See it on your cluster
```bash
k get svc api-np -o yaml | yq .spec.ports
k get svc api-np -o jsonpath='{.spec.ports[0].nodePort}{"\n"}'
k get nodes -o jsonpath='{.items[0].status.addresses[?(@.type=="InternalIP")].address}{"\n"}'
k get pods -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.podIP}{"\n"}{end}'
```
Line two is the exam staple. Line three shows a filter: among the address entries, the one whose type is InternalIP. Line four shows `range`, one line per item, which is how the check blocks print lists.

## Where it bites
Spelling: `jsonpath`, not `jasonpath`. Lists need an index or a `*`; `.spec.ports.nodePort` with no `[0]` fails because `ports` is a list, in jsonpath and in yq alike. The single quotes around the braces are not optional: without them bash tries to treat `{…}` as its own syntax. And when `k get` prints several objects, the root is `.items[*]`, not the object itself.
