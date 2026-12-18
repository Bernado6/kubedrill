# NetworkPolicy ports are Pod ports, never Service ports
A policy is checked after the Service has already forwarded the packet, so the port it sees is the container's, not the Service's.

## In plain words
The Service is the switchboard that turns "catalog port 80" into "Pod 10.42.0.7 port 8080". The NetworkPolicy guard stands at the Pod's door, after the switchboard. By the time the guard looks at the visitor, the visitor is asking for 8080. A rule that allows port 80 lets nobody through, because nobody arrives asking for 80.

So when a task says "only on the TCP port the catalog container listens on", it means the `containerPort`, and when a task gives you a Service on 80 with a targetPort of 8080, the policy wants 8080.

## See it on your cluster
```bash
k get svc catalog -o jsonpath='{.spec.ports[0].port} {.spec.ports[0].targetPort}{"\n"}'
k get deploy catalog -o jsonpath='{.spec.template.spec.containers[0].ports[0].containerPort}{"\n"}'
k describe netpol catalog-allow-shop
```
The first shows the switchboard mapping, 80 to 8080. The second shows where the process listens. The third shows what you allowed; it should read `8080/TCP`.

## Where it bites
Writing the port from the Service line because that is what `k get svc` shows first. The symptom is confusing: the deny works, the allow seems to do nothing, and the allowed client is blocked like everyone else. Before you blame the selector, check the port against the containerPort.
