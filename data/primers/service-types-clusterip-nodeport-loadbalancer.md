# ClusterIP, NodePort and LoadBalancer are layers, not alternatives
Every Service is a ClusterIP. NodePort adds a port on every node on top. LoadBalancer adds an external address on top of that.

## In plain words
A ClusterIP Service is an internal extension number: reachable from any Pod, invisible from outside. A NodePort Service keeps that extension and also opens a door on every node, numbered somewhere between 30000 and 32767, so anyone who can reach a node can walk in through that door. A LoadBalancer Service keeps both and asks the cloud (or on k3s, the bundled servicelb) for a public address that forwards to the node doors.

Because they stack, a NodePort Service still has a ClusterIP and still works for in-cluster callers. The `PORT(S)` column shows the stack: `8080:30080/TCP` means Service port 8080 inside, node port 30080 outside.

## See it on your cluster
```bash
k expose deploy api --name api-np --port 8080 --target-port 80 --type NodePort
k edit svc api-np
k get svc api-np
k get nodes -o wide
curl -s http://$(cat /opt/course/2/node-ip.txt):30080
```
`expose` cannot choose the node port, so `k edit` sets `nodePort: 30080` under the ports entry. `get nodes -o wide` shows the node's INTERNAL-IP, which is the address the door sits on. The curl runs on the node and works, because a node port is a real listening port on the node.

## Where it bites
Taking the Service's CLUSTER-IP column as the node IP. A ClusterIP starts with 10.43 on this homelab and lives only inside the cluster; a curl to it from the node hangs. The node's own address is in `get nodes -o wide`, column INTERNAL-IP, 192.168 on this homelab. Three address families, three places: 10.42 is a Pod, 10.43 is a Service, 192.168 is a node.
