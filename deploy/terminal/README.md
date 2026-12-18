# The in-app terminal

How the "Terminal" button in kubedrill reaches a real shell on the homelab node,
and how to set it up. Written 18 Dec 2026.

## How it works, in plain words

A browser cannot open a shell by itself. Something on the node has to own a
real shell and stream its keystrokes and output over a websocket. That
something is **ttyd**, a small C program. Every time the app opens a terminal
tab, ttyd starts `kubedrill-shell`, which attaches a **tmux** session named
after the tab. tmux is what makes it survive: close the browser, lose Wi-Fi,
reload the page, and you come back to the same shell, same directory, same
context. Think of ttyd as the phone line and tmux as the room the conversation
happens in; hanging up does not empty the room.

The app serves the terminal at **the same hostname as itself**, under `/term`.
Cloudflare Access already guards that hostname, so the one login covers both,
and the browser treats the websocket as same-origin. Traefik gets a second
Ingress for the `/term` path that points at ttyd on the node's LAN address.

```
browser ── Cloudflare Access ── cloudflared ── Traefik ──┬── /      kubedrill (nginx)
                                                          └── /term  ttyd on quantum:7681 ── tmux ── bash (bernado)
```

## 1. On the node, as bernado

```bash
sudo apt install -y ttyd tmux
ttyd --version      # need 1.7 or newer: --writable, --url-arg and --ping-interval exist
```

Installs the two tools from Ubuntu's repositories. Check the version first:
before 1.7 the shell was writable by default and `--writable` did not exist.

```bash
mkdir -p ~/bin ~/.config/kubedrill
scp bkipngeno@<laptop>:~/Desktop/MyProjects/mle/ckad/kubedrill/deploy/terminal/{kubedrill-shell,kubedrill-banner,kubedrill-welcome,kube-status} ~/bin/
scp bkipngeno@<laptop>:~/Desktop/MyProjects/mle/ckad/kubedrill/deploy/terminal/tmux.conf ~/.config/kubedrill/
chmod +x ~/bin/kubedrill-shell ~/bin/kubedrill-banner ~/bin/kubedrill-welcome ~/bin/kube-status
~/bin/kube-status; echo
```

Puts the four scripts where the unit file expects them and the tmux config
where `kubedrill-shell` loads it from. `kubedrill-banner` is the welcome:
node, Kubernetes version, the exam with its date and days left, your weekly
plan, the two lines every task starts with, and the context the shell is
on. It appears as a **tmux popup every time a tab attaches** (first open,
reload, reconnect) through the `client-attached` hook in `tmux.conf`, which
runs `kubedrill-welcome`; any key or 12 seconds closes it, and nothing is
typed into the shell, so it is safe mid-command or inside vim. The plan
numbers come from the app's Plan page: each connection passes them as
`arg=` values, the wrapper writes them to `~/.config/kubedrill/plan`, the
banner reads that file. The last line is a smoke test: it should
print the current context and namespace, for example `k8s / default`. (Run the
`scp` from the laptop instead if the node cannot reach it; the paths are the same.)

```bash
printf 'export KUBECONFIG=%s\nexport PATH=$PATH:/snap/bin:$HOME/bin\n' "$HOME/.kube/config" > ~/.config/kubedrill/env
cat ~/.config/kubedrill/env
```

Writes the environment the tmux server needs. ttyd starts the wrapper from
systemd, not from a login shell, so nothing in `~/.bashrc` or `/etc/profile`
has run: the status line's `kubectl` would not be found when kubectl is the
snap (`/snap/bin` is only added by login shells) and would print `none`. The
wrapper sources this file before starting tmux. Add any other `export` the
status line needs here, then `tmux kill-server` so the next tab picks it up.

```bash
~/bin/kubedrill-shell try
```

Starts a tmux session called `try` exactly as ttyd will. You should see the
green session name bottom-left and the context bottom-right. Type `exit` to
leave; the session ends because its only shell ended.

## 2. The ttyd service, as root

```bash
sudo cp ~/kubedrill-term.service /etc/systemd/system/    # after scp'ing it from deploy/terminal/
sudo systemctl daemon-reload
sudo systemctl enable --now kubedrill-term
systemctl status kubedrill-term --no-pager
```

Registers ttyd as a service that starts on boot and restarts if it dies.
`daemon-reload` makes systemd read the new file; `enable --now` both enables it
for next boot and starts it now. Edit the `--interface` address in the unit if
quantum's LAN IP is not `192.168.100.22`.

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://192.168.100.22:7681/term/token
```

Asks ttyd for its auth token over plain HTTP from the node. `200` means ttyd is
listening on the right address and base path. Anything else: `journalctl -u kubedrill-term -e`.

Optional, if you want the LAN side locked down too (Cloudflare only ever
arrives through the cluster):

```bash
sudo ufw allow from 10.42.0.0/16 to any port 7681 proto tcp comment 'kubedrill terminal from pods'
sudo ufw deny 7681/tcp
```

Allows the pod network (k3s's default CIDR) and refuses everyone else on that
port. Skip this if ufw is not active on the node.

## 3. Route /term to the node

The homelab's cloudflared runs from a tunnel token, so its routes live in the
Cloudflare Zero Trust dashboard, not in the cluster. The kubedrill hostname
there points straight at the `kubedrill` Service (no Traefik Ingress exists
for it; checked 18 Dec 2026). The `/term` route is one more public hostname
entry on the same tunnel:

1. Zero Trust → Networks → Tunnels → the homelab tunnel → **Public Hostname** → *Add a public hostname*.
2. Subdomain and domain: the same ones kubedrill is served on. **Path**: `term`.
3. Service type **HTTP**, URL `192.168.100.22:7681` (the address and port from the unit file).
4. Save, then **drag the new entry above** the plain kubedrill entry. Cloudflare matches top-down and the entry without a path matches everything, so the `/term` rule has to come first.

Access needs nothing: the Access application for the hostname covers every
path on it, so the shell gets the same login as the app. Websockets pass
through the tunnel by default (zone → Network → WebSockets is on).

```bash
curl -s -o /dev/null -w '%{http_code}\n' https://<HOST>/term/token
```

From the laptop, through Cloudflare. A `302` to the Access login page is the
right answer here (curl does not carry your session cookie). In a browser that
is already logged in, the same URL returns a small JSON document.

`k8s.yaml` in this folder is the alternative for a cluster where the app is
reached through a Traefik Ingress: a selector-less Service, an EndpointSlice
for the node, and an Ingress for `/term` on the app's host. Not used on the
homelab as wired today.

## 4. In the app

Open any task and press **Terminal** in the header. The pill in the pane turns
green, tmux's status line shows the real context and namespace, and the strip
above the terminal shows what the task expects, with **Switch** to run the two
`kubectl config` lines. Code blocks now have **Run**; solution steps have
**Type** (lands in the shell for you to confirm, so you still type the Enter).
On the Check step, **Run qb check** executes the check block in the shell and
pulls the output into the page.

Habits that matter:

- The capture waits for a prompt. If vim is open in the shell, close it first.
- Scrolling the wheel up puts tmux in copy mode: an orange `[n/m]` appears top right and typing scrolls instead of reaching the shell. `q` leaves it. The app sends F12 before each command, which the tmux config maps to "leave copy mode" and to nothing otherwise, so buttons keep working.
- Drag to select copies to your clipboard on release (tmux sends the selection as an OSC 52 write; the app's clipboard addon stores it). Option+drag makes a native browser selection instead; Cmd+C copies that.
- Snap-packaged tools do not run inside the terminal: snap refuses to start a confined app from a systemd service ("is not a snap cgroup"). Install such tools as plain binaries in `/usr/local/bin`, which comes first on PATH. yq: `sudo wget -qO /usr/local/bin/yq https://github.com/mikefarah/yq/releases/latest/download/yq_linux_amd64 && sudo chmod +x /usr/local/bin/yq`.
- A tab's `×` only hides it; the tmux session stays. `tmux ls` on the node lists them; `tmux kill-server` clears them all.
- `exit` inside a tab ends that tmux session; the app reconnects into a fresh one.

## Laptop dev server

```bash
KUBEDRILL_TERM=http://192.168.100.22:7681 npm run dev
```

Vite proxies `/term` (including the websocket) to ttyd on the LAN, so the dev
server behaves like production. Without the variable it proxies to
`localhost:7681`, where you can run `ttyd --port 7681 --base-path /term --writable --url-arg bash` for a local shell.
