import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isLicenseAllowed, auditLicenses, parseCliArgs } from './check-licenses.js';

describe('check-licenses', () => {
  it('should evaluate simple and compound SPDX license expressions', () => {
    const allowed = new Set(['MIT', 'Apache-2.0', 'BSD-3-Clause']);
    expect(isLicenseAllowed('MIT', allowed)).toBe(true);
    expect(isLicenseAllowed('MIT*', allowed)).toBe(true);
    expect(isLicenseAllowed('(MPL-2.0 OR Apache-2.0)', allowed)).toBe(true);
    expect(isLicenseAllowed('(MIT AND BSD-3-Clause)', allowed)).toBe(true);
    expect(isLicenseAllowed('(MIT AND GPL-3.0)', allowed)).toBe(false);
    expect(isLicenseAllowed('GPL-3.0-only', allowed)).toBe(false);
    expect(isLicenseAllowed('', allowed)).toBe(false);
  });

  it('should audit production packages and ignore dev packages', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lic-test-'));
    fs.writeFileSync(
      path.join(dir, 'package-lock.json'),
      JSON.stringify({
        lockfileVersion: 3,
        packages: {
          '': { name: 'app', version: '1.0.0' },
          'node_modules/good': { version: '1.0.0', license: 'MIT' },
          'node_modules/dev-gpl': { version: '1.0.0', license: 'GPL-3.0', dev: true },
          'node_modules/bad': { version: '2.0.0', license: 'AGPL-3.0' },
        },
      }),
    );

    const result = auditLicenses({ cwd: dir, productionOnly: true, onlyAllow: ['MIT'] });
    expect(result.total).toBe(2);
    expect(result.counts['MIT']).toBe(1);
    expect(result.violations).toEqual([{ name: 'bad', version: '2.0.0', license: 'AGPL-3.0' }]);

    fs.rmSync(dir, { recursive: true, force: true });
  });

  it('should parse --onlyAllow CLI arguments', () => {
    const parsed = parseCliArgs(['--production', '--onlyAllow', 'MIT;ISC']);
    expect(parsed.productionOnly).toBe(true);
    expect(parsed.onlyAllow).toEqual(['MIT', 'ISC']);
  });
});
