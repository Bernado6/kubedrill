# port, targetPort and containerPort are three different numbers
`port` is the number clients dial on the Service. `targetPort` is the number the Service forwards to on the Pod. `containerPort` is where the process is actually listening. Only the last one is real.

## In plain words
Picture a hotel switchboard. Guests dial extension 80 (the Service `port`). The switchboard is configured to forward extension 80 to room 8080 (the `targetPort`). But the person is sitting in room 80 (the `containerPort`, where nginx listens). The call goes to an empty room. The guest hears nothing, the switchboard did exactly what it was told, and nobody wrote an error anywhere.

The Service port is a convention for callers. The targetPort has to equal the port the container really listens on. containerPort in the Pod spec is documentation of that fact; the process decides the truth.

## See it on your cluster
```bash
k get svc web-svc -o yaml | yq .spec.ports
k get deploy web-frontend -o jsonpath='{.spec.template.spec.containers[0].ports}{"\n"}'
k get ep web-svc
```
Compare the Service's `targetPort` with the container's `containerPort`. The Endpoints line shows the Pod port the Service will actually use: `10.42.0.5:8080` says the Service is dialling 8080 on that Pod.

## Where it bites
Endpoints can look healthy while traffic fails. A wrong selector gives an empty ENDPOINTS column, which is loud. A wrong targetPort gives a full ENDPOINTS column with the wrong port number, which is quiet. So a Service that "has endpoints but does not respond" is almost always a port mismatch.

When you `kubectl expose`, `--port` sets the Service port and `--target-port` sets the Pod port. Swap them and you get the hotel switchboard above. NetworkPolicy ports are Pod ports too, never Service ports, for the same reason: policies see traffic after the switchboard has forwarded it.
