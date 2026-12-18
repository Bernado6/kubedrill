# A NetworkPolicy with no rules is a deny
Pods start out trusting everyone. The moment any policy selects a Pod for a direction, that Pod trusts only what some policy explicitly allows. A policy that selects Pods and allows nothing is therefore a wall.

## In plain words
Imagine a building where every office door is open by default. A NetworkPolicy is a security guard assigned to specific offices, chosen by badge. The guard's job is to let in only the visitors on a list. Hand the guard an empty list and nobody gets in. That is the default-deny policy: a `podSelector` picking the offices, `policyTypes: [Ingress]` saying the guard watches the entrance, and no `ingress` list at all.

Nothing in the policy says "deny". Denial is what isolation means once a guard exists. Allow rules, in this policy or any other policy selecting the same Pods, punch holes in the wall.

## See it on your cluster
```bash
k get netpol
k describe netpol catalog-default-deny
k exec shop -- wget -qO- -T 3 http://catalog/hostname
```
`describe` prints "Allowing ingress traffic: <none> (Selected pods are isolated for ingress)". That sentence is the whole concept. The wget from a client Pod now fails, with a timeout on most plugins or Connection refused on k3s.

## Where it bites
Writing `podSelector: {}` by copying the docs example without reading it. The empty selector means every Pod in the namespace, so the wall goes up around everything, including the clients you still need working. A task that says "only the Pods of Deployment catalog" wants `matchLabels: app: catalog`.

The other direction: forgetting `policyTypes`. With no `policyTypes` and no rules, Kubernetes infers Ingress only, which happens to be right for an ingress deny, but write it out. Explicit policyTypes is the difference between a policy you understand and one that works by accident.
