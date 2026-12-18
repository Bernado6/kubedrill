# An egress policy must allow DNS or nothing resolves
Looking up a name is network traffic from the Pod to CoreDNS. Isolate the Pod's egress without a DNS rule and `wget http://api/` fails before it ever tries to reach api.

## In plain words
You lock a colleague in a room and tell the guard "they may only call the api desk". They pick up the phone, but to call the api desk they first have to call directory enquiries to get the number. Directory enquiries is not on the guard's list. The call never happens. From inside the room it looks as if the api desk is unreachable, and the natural, wrong reaction is to rewrite the api rule.

CoreDNS is directory enquiries. It runs as Pods labelled `k8s-app=kube-dns` in Namespace `kube-system`, listening on port 53, UDP for normal lookups and TCP for large answers. An egress policy needs a rule that reaches those Pods on both.

## See it on your cluster
```bash
k exec worker -- nslookup api
k get pod -l app=api -o jsonpath='{.items[0].status.podIP}{"\n"}'
k exec worker -- wget -qO- -T 3 http://<api-pod-ip>:8080/hostname
```
Under an egress policy with no DNS rule the first fails, which names the real problem. The third succeeds, because calling the Pod by IP needs no lookup, which proves the api rule itself is fine. Two commands separate "DNS is blocked" from "the route is blocked".

The rule that fixes it, as the second item of the egress list:
```yaml
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
    ports:
    - protocol: UDP
      port: 53
    - protocol: TCP
      port: 53
```
Every Namespace carries the label `kubernetes.io/metadata.name=<its name>` automatically, which is how a policy in `mars` names `kube-system` without you labelling anything.

## Where it bites
Both wget tests failing at once. A real deny should fail the forbidden target and pass the allowed one. When both fail, the test you run next is `nslookup`, not another edit of the api rule. And the habit that prevents it: the moment you type `Egress` in `policyTypes`, type the DNS block before anything else.
