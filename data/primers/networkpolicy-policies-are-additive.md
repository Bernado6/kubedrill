# Policies only ever add permissions
When several policies select the same Pod, the Pod accepts the union of everything they allow. No policy can take away what another policy grants.

## In plain words
Each guard holds a list of who may enter. If two guards stand at the same door, a visitor on either list gets in. There is no way to write a list that says "and ignore the other guard". So a deny is never "a rule that blocks"; it is the absence of an allow, achieved by isolating the Pod and then listing only what you want.

This is why the standard pattern is two policies: a default-deny that selects the Pods and allows nothing, and one or more allow policies that open specific holes. Delete the allow policy and the hole closes; delete the deny policy and, if no other policy selects those Pods, the wall vanishes entirely.

## See it on your cluster
```bash
k get netpol
k describe netpol catalog-default-deny | grep -A2 'Allowing ingress'
k describe netpol catalog-allow-shop | grep -A6 'Allowing ingress'
```
Both select `app=catalog`. The first allows none, the second allows role=shop on 8080. The Pod's effective policy is the union: shop on 8080, nothing else.

## Where it bites
Hunting for a hidden allow-all. A task that says "the catalog is reachable by everyone although there is a deny policy" is telling you a second policy exists with a wide allow, maybe `from: []` or an empty `podSelector: {}` in its `from`. Since nothing can override an allow, the fix is to find and narrow or delete that policy, not to make the deny stricter. `k get netpol` and `describe` on every policy that selects the Pods is the whole investigation.
