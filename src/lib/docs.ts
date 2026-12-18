import type { DocLink, Question } from "../schema";

// Where to look in the docs the exam allows (kubernetes.io/docs, helm.sh/docs).
// A question's own `docs` come first; the rest is derived from its tags, so
// every task points at the right page even before anyone hand-picks anchors.

const K = "https://kubernetes.io/docs";

const PAGES = {
  service: { title: "Service", url: `${K}/concepts/services-networking/service/` },
  serviceNodePort: { title: "Service › type NodePort", url: `${K}/concepts/services-networking/service/#type-nodeport` },
  serviceHeadless: { title: "Service › Headless Services", url: `${K}/concepts/services-networking/service/#headless-services` },
  serviceExternalName: { title: "Service › type ExternalName", url: `${K}/concepts/services-networking/service/#externalname` },
  serviceMultiPort: { title: "Service › Multi-port Services", url: `${K}/concepts/services-networking/service/#multi-port-services` },
  serviceNoSelector: { title: "Service › Services without selectors", url: `${K}/concepts/services-networking/service/#services-without-selectors` },
  serviceLB: { title: "Service › type LoadBalancer", url: `${K}/concepts/services-networking/service/#loadbalancer` },
  endpointSlice: { title: "EndpointSlices", url: `${K}/concepts/services-networking/endpoint-slices/` },
  ingress: { title: "Ingress", url: `${K}/concepts/services-networking/ingress/` },
  ingressPathTypes: { title: "Ingress › Path types", url: `${K}/concepts/services-networking/ingress/#path-types` },
  ingressTls: { title: "Ingress › TLS", url: `${K}/concepts/services-networking/ingress/#tls` },
  ingressClass: { title: "Ingress › Ingress class", url: `${K}/concepts/services-networking/ingress/#ingress-class` },
  netpol: { title: "Network Policies", url: `${K}/concepts/services-networking/network-policies/` },
  netpolDenyIngress: { title: "Network Policies › Default deny all ingress traffic", url: `${K}/concepts/services-networking/network-policies/#default-deny-all-ingress-traffic` },
  netpolDenyEgress: { title: "Network Policies › Default deny all egress traffic", url: `${K}/concepts/services-networking/network-policies/#default-deny-all-egress-traffic` },
  netpolAllowAll: { title: "Network Policies › Allow all ingress traffic", url: `${K}/concepts/services-networking/network-policies/#allow-all-ingress-traffic` },
  netpolSelectors: { title: "Network Policies › Behavior of to and from selectors", url: `${K}/concepts/services-networking/network-policies/#behavior-of-to-and-from-selectors` },
  dns: { title: "DNS for Services and Pods", url: `${K}/concepts/services-networking/dns-pod-service/` },
  dnsDebug: { title: "Debugging DNS Resolution", url: `${K}/tasks/administer-cluster/dns-debugging-resolution/` },
  configmap: { title: "ConfigMaps", url: `${K}/concepts/configuration/configmap/` },
  configmapTask: { title: "Configure a Pod to Use a ConfigMap", url: `${K}/tasks/configure-pod-container/configure-pod-configmap/` },
  secret: { title: "Secrets", url: `${K}/concepts/configuration/secret/` },
  secretTask: { title: "Distribute Credentials Securely Using Secrets", url: `${K}/tasks/inject-data-application/distribute-credentials-secure/` },
  pullSecret: { title: "Pull an Image from a Private Registry", url: `${K}/tasks/configure-pod-container/pull-image-private-registry/` },
  securityContext: { title: "Configure a Security Context for a Pod or Container", url: `${K}/tasks/configure-pod-container/security-context/` },
  pss: { title: "Pod Security Standards", url: `${K}/concepts/security/pod-security-standards/` },
  psa: { title: "Pod Security Admission", url: `${K}/concepts/security/pod-security-admission/` },
  serviceAccount: { title: "Configure Service Accounts for Pods", url: `${K}/tasks/configure-pod-container/configure-service-account/` },
  rbac: { title: "Using RBAC Authorization", url: `${K}/reference/access-authn-authz/rbac/` },
  resources: { title: "Resource Management for Pods and Containers", url: `${K}/concepts/configuration/manage-resources-containers/` },
  quota: { title: "Resource Quotas", url: `${K}/concepts/policy/resource-quotas/` },
  limitRange: { title: "Limit Ranges", url: `${K}/concepts/policy/limit-range/` },
  crd: { title: "Custom Resources", url: `${K}/concepts/extend-kubernetes/api-extension/custom-resources/` },
  downward: { title: "Expose Pod Information to Containers Through Environment Variables", url: `${K}/tasks/inject-data-application/environment-variable-expose-pod-information/` },
  envTask: { title: "Define Environment Variables for a Container", url: `${K}/tasks/inject-data-application/define-environment-variable-container/` },
  deployment: { title: "Deployments", url: `${K}/concepts/workloads/controllers/deployment/` },
  deploymentRollback: { title: "Deployments › Rolling Back a Deployment", url: `${K}/concepts/workloads/controllers/deployment/#rolling-back-a-deployment` },
  deploymentStrategy: { title: "Deployments › Strategy", url: `${K}/concepts/workloads/controllers/deployment/#strategy` },
  deploymentCanary: { title: "Deployments › Canary Deployment", url: `${K}/concepts/workloads/controllers/deployment/#canary-deployment` },
  deploymentPause: { title: "Deployments › Pausing and Resuming a rollout", url: `${K}/concepts/workloads/controllers/deployment/#pausing-and-resuming-a-deployment` },
  replicaset: { title: "ReplicaSet", url: `${K}/concepts/workloads/controllers/replicaset/` },
  helm: { title: "Helm commands", url: "https://helm.sh/docs/helm/helm/" },
  kustomize: { title: "Declarative Management of Kubernetes Objects Using Kustomize", url: `${K}/tasks/manage-kubernetes-objects/kustomization/` },
  job: { title: "Jobs", url: `${K}/concepts/workloads/controllers/job/` },
  cronjob: { title: "CronJob", url: `${K}/concepts/workloads/controllers/cron-jobs/` },
  initContainers: { title: "Init Containers", url: `${K}/concepts/workloads/pods/init-containers/` },
  sidecar: { title: "Sidecar Containers", url: `${K}/concepts/workloads/pods/sidecar-containers/` },
  multiContainer: { title: "Pods › How Pods manage multiple containers", url: `${K}/concepts/workloads/pods/#how-pods-manage-multiple-containers` },
  podReplace: { title: "Pods › Pod update and replacement", url: `${K}/concepts/workloads/pods/#pod-update-and-replacement` },
  volumes: { title: "Volumes", url: `${K}/concepts/storage/volumes/` },
  pv: { title: "Persistent Volumes", url: `${K}/concepts/storage/persistent-volumes/` },
  pvTask: { title: "Configure a Pod to Use a PersistentVolume for Storage", url: `${K}/tasks/configure-pod-container/configure-persistent-volume-storage/` },
  storageClass: { title: "Storage Classes", url: `${K}/concepts/storage/storage-classes/` },
  statefulset: { title: "StatefulSets", url: `${K}/concepts/workloads/controllers/statefulset/` },
  daemonset: { title: "DaemonSet", url: `${K}/concepts/workloads/controllers/daemonset/` },
  dockerfile: { title: "Dockerfile reference (not available in the exam)", url: "https://docs.docker.com/reference/dockerfile/" },
  probes: { title: "Configure Liveness, Readiness and Startup Probes", url: `${K}/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/` },
  debugPods: { title: "Debug Pods", url: `${K}/tasks/debug/debug-application/debug-pods/` },
  debugRunning: { title: "Debug Running Pods", url: `${K}/tasks/debug/debug-application/debug-running-pod/` },
  ephemeral: { title: "Debug Running Pods › Ephemeral debug container", url: `${K}/tasks/debug/debug-application/debug-running-pod/#ephemeral-container` },
  logging: { title: "Logging Architecture", url: `${K}/concepts/cluster-administration/logging/` },
  metrics: { title: "Resource metrics pipeline", url: `${K}/tasks/debug/debug-cluster/resource-metrics-pipeline/` },
  hpa: { title: "HorizontalPodAutoscaler Walkthrough", url: `${K}/tasks/run-application/horizontal-pod-autoscale-walkthrough/` },
  deprecation: { title: "Deprecated API Migration Guide", url: `${K}/reference/using-api/deprecation-guide/` },
  jsonpath: { title: "JSONPath Support", url: `${K}/reference/kubectl/jsonpath/` },
  quickRef: { title: "kubectl Quick Reference", url: `${K}/reference/kubectl/quick-reference/` },
  labels: { title: "Labels and Selectors", url: `${K}/concepts/overview/working-with-objects/labels/` },
  assignNode: { title: "Assigning Pods to Nodes", url: `${K}/concepts/scheduling-eviction/assign-pod-node/` },
  patch: { title: "Update API Objects in Place Using kubectl patch", url: `${K}/tasks/manage-kubernetes-objects/update-api-object-kubectl-patch/` },
  namespaces: { title: "Namespaces", url: `${K}/concepts/overview/working-with-objects/namespaces/` },
} satisfies Record<string, DocLink>;

type PageKey = keyof typeof PAGES;

/** Tag → pages, most specific first. Tags not listed here add nothing. */
const TAG_PAGES: Record<string, PageKey[]> = {
  service: ["service"], endpoints: ["service"], selector: ["labels", "service"], targetPort: ["service"], expose: ["service"],
  nodeport: ["serviceNodePort"], headless: ["serviceHeadless"], "headless-service": ["serviceHeadless"],
  externalname: ["serviceExternalName"], loadbalancer: ["serviceLB"], "multi-port": ["serviceMultiPort"],
  "named-targetport": ["serviceMultiPort"], "selectorless-service": ["serviceNoSelector"], "create-service": ["service"],
  endpointslice: ["endpointSlice"],
  ingress: ["ingress"], traefik: ["ingressClass"], pathType: ["ingressPathTypes"], "host-header": ["ingress"],
  "path-routing": ["ingressPathTypes"], ingressClassName: ["ingressClass"], tls: ["ingressTls"],
  networkpolicy: ["netpol"], "default-deny": ["netpolDenyIngress"], podSelector: ["netpolSelectors"], egress: ["netpolDenyEgress"],
  namespaceSelector: ["netpolSelectors"], "allow-all": ["netpolAllowAll"], "additive-policies": ["netpol"],
  dns: ["dns"], nslookup: ["dnsDebug"], "kube-dns": ["dns"], fqdn: ["dns"],
  configmap: ["configmap", "configmapTask"], "configmap-volume": ["configmapTask"], envFrom: ["configmapTask"],
  "from-literal": ["configmap"], "from-env-file": ["configmap"], items: ["configmapTask"],
  secret: ["secret", "secretTask"], secretKeyRef: ["secretTask"], base64: ["secret"], stringData: ["secret"],
  immutable: ["secret"], "docker-registry-secret": ["pullSecret"], imagePullSecrets: ["pullSecret"],
  securityContext: ["securityContext"], runAsUser: ["securityContext"], fsGroup: ["securityContext"],
  readOnlyRootFilesystem: ["securityContext"], runAsNonRoot: ["securityContext"], capabilities: ["securityContext"],
  seccompProfile: ["securityContext"], "pod-security-admission": ["psa", "pss"], restricted: ["pss"], admission: ["psa"],
  serviceaccount: ["serviceAccount"], automountServiceAccountToken: ["serviceAccount"],
  rbac: ["rbac"], role: ["rbac"], rolebinding: ["rbac"], "auth-can-i": ["rbac"], impersonation: ["rbac"],
  requests: ["resources"], limits: ["resources"], "requests-limits": ["resources"], resources: ["resources"], qos: ["resources"],
  "set-resources": ["resources"], resourcequota: ["quota"], limitrange: ["limitRange"],
  crd: ["crd"], "custom-resource": ["crd"],
  "downward-api": ["downward"], fieldRef: ["downward"], resourceFieldRef: ["downward"],
  env: ["envTask"], "set-env": ["envTask"], valueFrom: ["envTask"],
  deployment: ["deployment"], "rolling-update": ["deployment"], "rollout-undo": ["deploymentRollback"],
  "rollout-history": ["deploymentRollback"], "to-revision": ["deploymentRollback"], strategy: ["deploymentStrategy"],
  maxSurge: ["deploymentStrategy"], maxUnavailable: ["deploymentStrategy"], recreate: ["deploymentStrategy"],
  canary: ["deploymentCanary"], "rollout-pause": ["deploymentPause"], "rollout-resume": ["deploymentPause"],
  revisionHistoryLimit: ["deployment"], minReadySeconds: ["deployment"], progressDeadlineSeconds: ["deployment"],
  replicaset: ["replicaset"], "pod-to-deployment": ["deployment"],
  helm: ["helm"], "helm-install": ["helm"], "helm-upgrade": ["helm"], "helm-history": ["helm"], "helm-rollback": ["helm"],
  "helm-ls": ["helm"], "helm-uninstall": ["helm"], "helm-get-values": ["helm"], "helm-show-values": ["helm"],
  "helm-repo": ["helm"], "helm-search": ["helm"],
  kustomize: ["kustomize"], overlay: ["kustomize"], "apply-k": ["kustomize"], namePrefix: ["kustomize"],
  patches: ["kustomize"], configMapGenerator: ["kustomize"],
  job: ["job"], backoffLimit: ["job"], completions: ["job"], parallelism: ["job"], activeDeadlineSeconds: ["job"],
  ttlSecondsAfterFinished: ["job"], "job-immutability": ["job"],
  cronjob: ["cronjob"], schedule: ["cronjob"], concurrencyPolicy: ["cronjob"], "history-limits": ["cronjob"],
  "create-job-from-cronjob": ["cronjob"],
  "init-container": ["initContainers"], initContainers: ["initContainers"],
  sidecar: ["sidecar"], "native-sidecar": ["sidecar"], "restartPolicy-always": ["sidecar"],
  "multi-container": ["multiContainer"], ambassador: ["multiContainer"], "sidecar-patterns": ["multiContainer"],
  "shared-network-namespace": ["multiContainer"],
  "pod-immutability": ["podReplace"], "replace-force": ["podReplace"], "immutable-spec": ["podReplace"],
  emptyDir: ["volumes"], hostPath: ["volumes"], volumes: ["volumes"], "medium-memory": ["volumes"], sizeLimit: ["volumes"],
  subPath: ["volumes"], "projected-volume": ["volumes"],
  persistentvolumeclaim: ["pv", "pvTask"], pvc: ["pv"], persistentvolume: ["pv"], "static-binding": ["pv"],
  accessModes: ["pv"], "storageClassName-empty": ["pv"], "dynamic-provisioning": ["storageClass"],
  storageclass: ["storageClass"], "local-path": ["storageClass"], WaitForFirstConsumer: ["storageClass"],
  statefulset: ["statefulset"], volumeClaimTemplates: ["statefulset"], "ordered-startup": ["statefulset"],
  daemonset: ["daemonset"],
  dockerfile: ["dockerfile"], "container-image": ["dockerfile"],
  probes: ["probes"], livenessProbe: ["probes"], readinessProbe: ["probes"], startupProbe: ["probes"],
  httpGet: ["probes"], tcpSocket: ["probes"], "exec-probe": ["probes"],
  crashloopbackoff: ["debugPods"], debugging: ["debugPods"], pending: ["debugPods"], imagepullbackoff: ["debugPods"],
  containercreating: ["debugPods"], createcontainerconfigerror: ["debugPods"], CreateContainerConfigError: ["debugPods"],
  failedscheduling: ["debugPods"], "exit-code": ["debugRunning"], lastState: ["debugRunning"],
  "termination-message": ["debugRunning"], previous: ["debugRunning"],
  debug: ["ephemeral"], "ephemeral-container": ["ephemeral"], logs: ["logging"],
  top: ["metrics"], "metrics-server": ["metrics"], hpa: ["hpa"], autoscale: ["hpa"],
  "api-deprecation": ["deprecation"], apiVersion: ["deprecation"], "api-resources": ["deprecation"],
  jsonpath: ["jsonpath"], "custom-columns": ["quickRef"], "sort-by": ["quickRef"], "field-selector": ["quickRef"],
  labels: ["labels"], nodeSelector: ["assignNode"], scheduling: ["assignNode"],
  patch: ["patch"], "kubectl-patch": ["patch"], "json-patch": ["patch"], "merge-patch": ["patch"],
  namespace: ["namespaces"],
};

/** Hand-picked docs first, then one entry per distinct page the tags point at, in tag order. */
export function docsFor(q: Question, max = 6): DocLink[] {
  const out: DocLink[] = [...q.docs];
  const seen = new Set(out.map((d) => d.url));
  const netpol = q.tags.includes("networkpolicy");
  for (const tag of q.tags) {
    // On a NetworkPolicy task "ingress" is a policy direction, not the Ingress resource.
    if (netpol && tag === "ingress") continue;
    for (const key of TAG_PAGES[tag] ?? []) {
      const page = PAGES[key];
      if (!seen.has(page.url)) {
        seen.add(page.url);
        out.push(page);
      }
    }
  }
  return out.slice(0, max);
}
