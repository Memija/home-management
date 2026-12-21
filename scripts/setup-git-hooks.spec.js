import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { setupGitHooks } from './setup-git-hooks.js';

describe('setup-git-hooks', () => {
  const tempDirs = [];

  function createTempDir() {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'git-hooks-test-'));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop(), { recursive: true, force: true });
    }
  });

  it('should return false without throwing when .git or .husky is missing', () => {
    const emptyDir = createTempDir();
    expect(setupGitHooks(emptyDir)).toBe(false);

    fs.mkdirSync(path.join(emptyDir, '.husky'));
    expect(setupGitHooks(emptyDir)).toBe(false);

    const gitOnlyDir = createTempDir();
    fs.mkdirSync(path.join(gitOnlyDir, '.git'));
    expect(setupGitHooks(gitOnlyDir)).toBe(false);
  });

  it('should set git core.hooksPath to .husky in a valid git repository', () => {
    const repoDir = createTempDir();
    execFileSync('git', ['init'], { cwd: repoDir, stdio: 'ignore' });

    const hooksDir = path.join(repoDir, '.husky');
    fs.mkdirSync(hooksDir);
    fs.writeFileSync(path.join(hooksDir, 'pre-commit'), '#!/usr/bin/env sh\n');

    expect(setupGitHooks(repoDir)).toBe(true);

    const configured = execFileSync('git', ['config', '--get', 'core.hooksPath'], {
      cwd: repoDir,
      encoding: 'utf8',
    }).trim();
    expect(configured).toBe('.husky');
  });

  it('should return false gracefully when git config fails', () => {
    const invalidRepoDir = createTempDir();
    // Create a file named .git with invalid gitdir content so `git config` exits non-zero
    fs.writeFileSync(path.join(invalidRepoDir, '.git'), 'not a valid gitdir');
    fs.mkdirSync(path.join(invalidRepoDir, '.husky'));

    expect(setupGitHooks(invalidRepoDir)).toBe(false);
  });
});
