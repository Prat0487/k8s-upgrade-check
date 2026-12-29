# k8s-upgrade-check

Zero-dependency CLI to catch deprecated Kubernetes APIs, blocking PodDisruptionBudgets, missing resource limits, and upgrade risks **before** upgrading EKS, AKS, or GKE clusters.

- **Web UI (100% client-side):** https://prastogidev.com/tools/upgrade-check
- **Built by:** [Prateek Rastogi](https://prastogidev.com)

## Run Instantly (Zero Install)
```bash
npx github:Prat0487/k8s-upgrade-check ./examples/risky.yaml
```

## CI / PR Gate Mode
```bash
# Emit JSON contract for pipelines
npx github:Prat0487/k8s-upgrade-check ./manifests --json

# Fail CI if CRITICAL or HIGH upgrade blockers exist
npx github:Prat0487/k8s-upgrade-check ./manifests --strict
```

## Checks Included
- Removed APIs (`extensions/v1beta1`, `networking.k8s.io/v1beta1`, `policy/v1beta1`, `batch/v1beta1`)
- Node-drain blockers (`maxUnavailable: 0`)
- Unpinned `:latest` image tags & single-replica workloads
- Missing `resources`, `readinessProbe`, and `runAsNonRoot: true`

## License
MIT
