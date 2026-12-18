# Service names only resolve inside Pods
`web-svc` is a name in the cluster's private phone book. Pods are given that phone book. The node is not.

## In plain words
Every Pod starts with a `/etc/resolv.conf` that points at CoreDNS, the cluster's DNS server. Ask it for `web-svc` and it answers with the Service's ClusterIP. Ask it for `web-svc.mercury.svc.cluster.local` and it answers the same. Your node's shell uses the ordinary system resolver, which has never heard of `web-svc`, so `curl web-svc` on the node fails with "could not resolve host".

The ClusterIP itself is also a cluster-internal address. It exists only as iptables rules on the nodes, so curling `10.43.x.x` from the node usually works, but relying on that in the exam is fragile. The safe rule is simpler: anything addressed by Service name or ClusterIP is tested from inside a Pod.

## See it on your cluster
```bash
k run tmp --image=nginx:1.27-alpine
k exec tmp -- cat /etc/resolv.conf
k exec tmp -- curl -s web-svc:80 > /opt/course/1/response.html
k delete pod tmp $now
```
`k exec` runs the command inside the Pod, where the name resolves. The `>` is read by your node's shell, so the response still lands in a file on the node. Both halves of the line run in different places, and that is exactly what the task wants.

## Where it bites
Running `curl web-svc` on the node, seeing it fail, and concluding the Service is broken. The Service may be perfect; you asked the wrong phone book. The reverse trap is a NodePort: `nodeIP:30080` is reachable from the node's shell, because a node port is a real port opened on the node itself. Decide where curl runs from the kind of address you hold: name or ClusterIP, inside a Pod; node IP and node port, on the node.
