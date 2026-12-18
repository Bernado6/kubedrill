# policyTypes decides which direction a policy isolates
Ingress is traffic arriving at the selected Pods. Egress is traffic leaving them. A policy only restricts the directions listed in `policyTypes`.

## In plain words
Back to the security guard. `policyTypes: [Ingress]` posts the guard at the front door, checking who comes in. `policyTypes: [Egress]` posts the guard at the exit, checking where the occupants go. Both listed means two guards. A policy with an `egress` list but `policyTypes: [Ingress]` posts the guard at the wrong door: the egress list is ignored and the Pod is now isolated for incoming traffic instead, which is probably the opposite of what you meant.

If you leave `policyTypes` out, Kubernetes infers it: Ingress always, Egress only if an `egress` list is present. That default is a trap waiting to happen, so always write it.

## See it on your cluster
```bash
k get netpol worker-egress -o jsonpath='{.spec.policyTypes}{"\n"}'
k describe netpol worker-egress
```
`describe` splits the output into "Allowing ingress traffic" and "Allowing egress traffic" and says, per direction, whether the selected Pods are isolated. Read both lines; a policy that isolates a direction you did not intend shows up there.

## Where it bites
The egress case. `policyTypes: [Egress]` turns the selected Pod into something that can reach only what you list, and "what you list" includes DNS. A Pod that cannot reach CoreDNS cannot resolve any Service name, so every call fails and the policy looks like it blocked everything. Every egress policy needs the kube-dns rule; see the egress and DNS primer.
