/* Zero-dependency Kubernetes upgrade risk rule engine
   Companion CLI to https://prastogidev.com/tools/upgrade-check */

export const RULES = [
  {
    id: 'removed-extensions-v1beta1',
    test: /extensions\/v1beta1/i,
    severity: 'CRITICAL',
    penalty: 30,
    rule: 'Removed API: extensions/v1beta1',
    detail: 'Removed in Kubernetes 1.22+. Causes immediate upgrade/apply rejection.',
    fix: 'Migrate to networking.k8s.io/v1 (Ingress/NetworkPolicy) or apps/v1 (Deployment).'
  },
  {
    id: 'removed-networking-v1beta1',
    test: /networking\.k8s\.io\/v1beta1/i,
    severity: 'CRITICAL',
    penalty: 25,
    rule: 'Removed API: networking.k8s.io/v1beta1',
    detail: 'Removed in Kubernetes 1.22+ for Ingress and IngressClass.',
    fix: 'Update apiVersion to networking.k8s.io/v1 and specify pathType.'
  },
  {
    id: 'removed-policy-v1beta1',
    test: /policy\/v1beta1/i,
    severity: 'CRITICAL',
    penalty: 25,
    rule: 'Removed API: policy/v1beta1',
    detail: 'PodDisruptionBudget v1beta1 and PodSecurityPolicy were removed in Kubernetes 1.25+.',
    fix: 'Migrate PodDisruptionBudget to policy/v1 (and PSP to Pod Security Admission).'
  },
  {
    id: 'removed-batch-v1beta1',
    test: /batch\/v1beta1/i,
    severity: 'HIGH',
    penalty: 20,
    rule: 'Removed API: batch/v1beta1',
    detail: 'CronJob batch/v1beta1 was removed in Kubernetes 1.25+.',
    fix: 'Migrate CronJob apiVersion to batch/v1.'
  },
  {
    id: 'pdb-drain-blocker',
    test: /maxUnavailable\s*:\s*["']?0["']?/i,
    severity: 'HIGH',
    penalty: 18,
    rule: 'Node-drain blocker: maxUnavailable: 0',
    detail: 'Prevents node eviction during managed node group upgrades.',
    fix: 'Set maxUnavailable: 1 or minAvailable with >= 2 replicas.'
  },
  {
    id: 'unpinned-latest-tag',
    test: /:latest\b/i,
    severity: 'MEDIUM',
    penalty: 12,
    rule: 'Unpinned :latest image tag',
    detail: 'Makes rollbacks and post-upgrade drift diagnostics non-deterministic.',
    fix: 'Pin immutable semver tags or sha256 image digests.'
  },
  {
    id: 'single-replica',
    test: /replicas\s*:\s*["']?1["']?\b/i,
    severity: 'MEDIUM',
    penalty: 10,
    rule: 'Single-replica workload (replicas: 1)',
    detail: 'Causes downtime during rolling node replacements and minor upgrades.',
    fix: 'Run >= 2 replicas with podAntiAffinity / topologySpreadConstraints.'
  }
];

export function analyzeManifest(raw, source = '<input>') {
  const text = String(raw || '').trim();
  if (!text) return { source, score: 100, grade: 'A+', findings: [] };

  const findings = [];
  let penalty = 0;

  for (const r of RULES) {
    if (r.test.test(text)) {
      penalty += r.penalty;
      findings.push({ id: r.id, severity: r.severity, rule: r.rule, detail: r.detail, fix: r.fix });
    }
  }

  if (/kind\s*:\s*["']?(Deployment|StatefulSet)/i.test(text)) {
    if (!/resources\s*:/i.test(text)) {
      penalty += 12;
      findings.push({
        id: 'missing-resources',
        severity: 'MEDIUM',
        rule: 'Missing resources.requests / limits',
        detail: 'Scheduling and autoscaling behave unpredictably during node drains.',
        fix: 'Define explicit CPU/memory requests and memory limits.'
      });
    }
    if (!/readinessProbe/i.test(text)) {
      penalty += 10;
      findings.push({
        id: 'missing-readiness-probe',
        severity: 'MEDIUM',
        rule: 'Missing readinessProbe',
        detail: 'Traffic may reach booting pods during rolling upgrades.',
        fix: 'Add an HTTP/gRPC readinessProbe.'
      });
    }
    if (!/runAsNonRoot\s*:\s*true/i.test(text)) {
      penalty += 8;
      findings.push({
        id: 'missing-nonroot',
        severity: 'MEDIUM',
        rule: 'No runAsNonRoot: true securityContext',
        detail: 'Risk of Restricted Pod Security Admission failure.',
        fix: 'Add securityContext.runAsNonRoot: true.'
      });
    }
  }

  const score = Math.max(0, 100 - penalty);
  const grade = score >= 95 ? 'A+' : score >= 85 ? 'A' : score >= 70 ? 'B' : score >= 50 ? 'C' : 'F';
  return { source, score, grade, findings };
}
