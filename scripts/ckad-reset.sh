#!/usr/bin/env bash
# Installed on the homelab node as ~/bin/ckad-reset (on PATH via ~/.bashrc).
# 1. save this drill's answer files to the library
stamp=$(date +%Y-%m-%d_%H%M)
dest=$HOME/k8s-prep/ckad/drills/$stamp
if [ -n "$(find /opt/course -mindepth 2 -type f)" ]; then
  mkdir -p "$dest"
  cp -r /opt/course/. "$dest"/
  find "$dest" -type d -empty -delete
  echo "Answers saved to $dest"
else
  echo "No answer files to save"
fi

# 2. delete drill namespaces, drill cluster-scoped objects, and empty the exam folders
kubectl delete ns -l ckad=practice --wait=false
# Question setups label every cluster-scoped object they create (CRDs, ClusterRoles,
# ClusterRoleBindings, PersistentVolumes) with ckad=practice so this one line clears them.
kubectl delete crd,clusterrole,clusterrolebinding,pv -l ckad=practice --ignore-not-found --wait=false
find /opt/course -mindepth 2 -delete
rm -rf /tmp/ckad 2>/dev/null

# 3. put every context back on its own namespace
kubectl config set-context k8s        --namespace=default    >/dev/null
kubectl config set-context k8s-config --namespace=config-sec >/dev/null
kubectl config set-context k8s-build  --namespace=app-build  >/dev/null
kubectl config set-context k8s-deploy --namespace=app-deploy >/dev/null
kubectl config set-context k8s-net    --namespace=net        >/dev/null
kubectl config set-context k8s-obs    --namespace=observe    >/dev/null
kubectl config use-context k8s >/dev/null
echo "Reset done. Context: $(kubectl config current-context)"
