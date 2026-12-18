# A named port in a policy is looked up on the Pod
`port: http` in a NetworkPolicy means "whatever port the selected Pod's container calls http". If the container does not name a port that way, the rule matches nothing.

## In plain words
Instead of a number the guard's list says "the service entrance". That works only if the building has a door labelled "service entrance". The label is written on the Pod, in `containers[].ports[].name`. A rule that says `port: web` while the container's port is named `http` is pointing at a door that does not exist, so it admits nobody, and nothing complains.

Named ports are handy because the number can change in the image without touching the policy. They are a trap because a typo in the name is a silent deny.

## See it on your cluster
```bash
k get deploy catalog -o jsonpath='{.spec.template.spec.containers[0].ports}{"\n"}'
k describe netpol catalog-allow-shop | grep -i port
```
The first shows the names the Pod actually declares, for example `[{"containerPort":8080,"name":"http","protocol":"TCP"}]`. The second shows the name or number the policy uses. They must agree, or you switch the policy to the number.

## Where it bites
A policy that "looks right" and blocks the allowed client anyway. When the selector is right and the client label is right, read the port line. If it is a name, check it against the container's port names, not against the Service's port names: Service port names and container port names are different fields and can differ.
