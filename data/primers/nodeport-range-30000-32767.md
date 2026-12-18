# Node ports live in 30000 to 32767
A NodePort Service opens the same port on every node. Kubernetes picks it from a fixed range unless you choose one inside that range yourself.

## In plain words
The range exists so node ports never collide with ports the node itself is using, like 22 for ssh or 6443 for the API server. Ask for 8080 as a node port and the API server refuses with "provided port is not in the valid range". Ask for 30080 and you get it, provided no other Service already holds it.

## See it on your cluster
```bash
k get svc api-np -o jsonpath='{.spec.ports[0].nodePort}{"\n"}'
k get svc -A -o jsonpath='{range .items[*]}{.metadata.namespace}/{.metadata.name} {.spec.ports[*].nodePort}{"\n"}{end}' | grep -v ' $'
```
The first prints the one number a task usually asks you to record. The second lists every node port in use across the cluster, which tells you why a chosen port was refused as "already allocated".

## Where it bites
A task that says "the node port must be exactly 30080" is testing two things: that you know `expose` cannot set it, and that you know where it goes in the YAML, `spec.ports[].nodePort`, next to `port` and `targetPort`. The number itself is in range by design; the trap is forgetting to set it and leaving the random one Kubernetes chose.
