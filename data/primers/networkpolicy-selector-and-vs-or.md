# One dash means AND, two dashes mean OR
In a `from` or `to` list, each list item is one allowed source or destination. Two selectors inside the same item must both match. Two selectors in separate items are alternatives.

## In plain words
The guard's list is written as bullet points. One bullet reading "a kube-system employee who is also on the DNS team" admits a narrow group. Two bullets, "a kube-system employee" and "anyone on the DNS team", admit everyone in kube-system plus DNS people from any department. Same words, different punctuation, very different door policy.

In YAML the bullet is the dash. `namespaceSelector` and `podSelector` under one dash, with `podSelector` aligned under `namespaceSelector`, is the AND. A second dash in front of `podSelector` makes it a new bullet, the OR.

## See it on your cluster
```yaml
# AND: kube-dns Pods that are in kube-system
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
      podSelector:
        matchLabels:
          k8s-app: kube-dns
```
```yaml
# OR: all of kube-system, plus kube-dns Pods anywhere
  - to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: kube-system
    - podSelector:
        matchLabels:
          k8s-app: kube-dns
```
```bash
k get netpol worker-egress -o jsonpath='{.spec.egress[1].to}{"\n"}'
```
The jsonpath prints the `to` list as JSON. AND shows one object with two keys; OR shows two objects. That is also how a grader tells them apart.

## Where it bites
Copying the docs example, which has three `to` items for three different sources, and not noticing that your two selectors belong in one. Indentation errors here do not fail validation; both forms are legal policies. The only signal is a door that is wider than you meant. Read your `describe netpol` output: the AND form prints both selectors on one `To` block.
