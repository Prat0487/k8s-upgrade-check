import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeManifest } from '../src/checker.mjs';

test('flags deprecated APIs and blocking PDB', () => {
  const sample = `
apiVersion: extensions/v1beta1
kind: Ingress
---
apiVersion: policy/v1beta1
kind: PodDisruptionBudget
spec:
  maxUnavailable: 0
`;
  const res = analyzeManifest(sample, 'risky.yaml');
  assert.ok(res.score < 50);
  assert.equal(res.grade, 'F');
  assert.ok(res.findings.some((f) => f.id === 'removed-extensions-v1beta1'));
  assert.ok(res.findings.some((f) => f.id === 'pdb-drain-blocker'));
});

test('passes upgrade-ready deployment', () => {
  const good = `
apiVersion: apps/v1
kind: Deployment
spec:
  replicas: 3
  template:
    spec:
      securityContext:
        runAsNonRoot: true
      containers:
        - name: app
          image: ghcr.io/acme/app:v1.2.3
          resources:
            requests: { cpu: 100m, memory: 128Mi }
          readinessProbe:
            httpGet: { path: /readyz, port: 8080 }
`;
  const res = analyzeManifest(good, 'good.yaml');
  assert.equal(res.score, 100);
  assert.equal(res.grade, 'A+');
  assert.equal(res.findings.length, 0);
});
