# A Service is a label query with a stable address
A Service does not know your Pods by name. Every moment, it asks "which Pods carry these labels?" and sends traffic to whatever answers.

## In plain words
Think of a Service as a receptionist with one phone number and a sticky note. The note says "anyone wearing a badge that reads `app=web-frontend`". When a call comes in, the receptionist looks around the room for people wearing that badge and forwards the call to one of them. The receptionist never learns names. If nobody in the room wears that exact badge, the phone rings and rings.

The sticky note is the Service `selector`. The badges are Pod `labels`. The list of people currently wearing the badge is the `Endpoints` object, which Kubernetes rebuilds for you every time a Pod appears, disappears, or changes labels.

## See it on your cluster
```bash
k get svc web-svc -o yaml | yq .spec.selector
k get pods --show-labels
k get ep web-svc
```
The first prints the sticky note. The second prints the badges. The third prints who matched: `IP:port` pairs, one per Pod. An empty ENDPOINTS column means the note and the badges do not agree, usually by one character.

## Where it bites
A selector of `app: webfrontend` against Pods labelled `app=web-frontend` matches nothing, silently. Kubernetes does not warn you, it just forwards to nobody. The habit that catches it is reading both sides before editing: the selector and the labels, side by side. One side on its own always looks fine.

Labels must match exactly, all of them. A selector with two labels needs Pods carrying both. Extra labels on the Pod are fine; a missing one is not.
