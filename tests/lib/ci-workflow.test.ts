import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const workflow = readFileSync('.github/workflows/ci.yml', 'utf8');

describe('CI workflow', () => {
  it('keeps no auth secret in the file', () => {
    expect(workflow).not.toMatch(/BETTER_AUTH_SECRET:\s*\S/);
    // Any long hex or base64 run looks like a pasted key.
    expect(workflow).not.toMatch(/[A-Fa-f0-9]{32,}/);
    expect(workflow).not.toMatch(/[A-Za-z0-9+/]{40,}={0,2}/);
  });

  it('makes a fresh, masked secret before any step needs it', () => {
    const steps = workflow.slice(workflow.indexOf('steps:'));
    expect(steps).toContain('openssl rand -hex 32');
    expect(steps).toContain('::add-mask::');
    expect(steps).toContain('BETTER_AUTH_SECRET=$secret" >> "$GITHUB_ENV"');
    expect(steps.indexOf('openssl rand')).toBeLessThan(steps.indexOf('pnpm install'));
  });
});
