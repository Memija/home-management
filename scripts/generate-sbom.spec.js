import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { buildNpmPurl, parseSriHashes, buildSbom } from './generate-sbom.js';

describe('generate-sbom', () => {
  it('should format scoped and unscoped npm purls', () => {
    expect(buildNpmPurl('chart.js', '4.5.1')).toBe('pkg:npm/chart.js@4.5.1');
    expect(buildNpmPurl('@angular/core', '21.2.25')).toBe('pkg:npm/%40angular/core@21.2.25');
  });

  it('should decode SRI integrity strings to CycloneDX hex hashes', () => {
    const b64 = Buffer.from('abcd', 'hex').toString('base64');
    expect(parseSriHashes(`sha512-${b64}`)).toEqual([{ alg: 'SHA-512', content: 'abcd' }]);
    expect(parseSriHashes(undefined)).toEqual([]);
  });

  it('should produce a valid CycloneDX 1.6 SBOM from lockfile', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sbom-test-'));
    fs.writeFileSync(
      path.join(dir, 'package.json'),
      JSON.stringify({ name: 'demo-app', version: '2.0.0', dependencies: { foo: '^1.0.0' } }),
    );
    fs.writeFileSync(
      path.join(dir, 'package-lock.json'),
      JSON.stringify({
        lockfileVersion: 3,
        packages: {
          '': { name: 'demo-app', version: '2.0.0', dependencies: { foo: '^1.0.0' } },
          'node_modules/foo': {
            version: '1.2.3',
            license: 'MIT',
            dependencies: { '@scope/bar': '^1.0.0' },
          },
          'node_modules/@scope/bar': {
            version: '1.0.0',
            license: '(MIT OR Apache-2.0)',
          },
        },
      }),
    );

    const sbom = buildSbom(dir);
    expect(sbom.bomFormat).toBe('CycloneDX');
    expect(sbom.specVersion).toBe('1.6');
    expect(sbom.components).toHaveLength(2);
    expect(sbom.dependencies.find((d) => d.ref === 'pkg:npm/foo@1.2.3')?.dependsOn).toEqual([
      'pkg:npm/%40scope/bar@1.0.0',
    ]);

    fs.rmSync(dir, { recursive: true, force: true });
  });
});
