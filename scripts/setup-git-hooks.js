/**
 * Configures Git's native `core.hooksPath` to use `.husky` without requiring the `husky` package.
 * Safely exits 0 outside git repositories (e.g., CI archives or packaged builds).
 */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const HOOK_FILES = ['commit-msg', 'pre-commit', 'pre-push'];

function setupGitHooks(cwd = process.cwd()) {
  const gitDir = path.join(cwd, '.git');
  const hooksDir = path.join(cwd, '.husky');

  if (!fs.existsSync(gitDir) || !fs.existsSync(hooksDir)) {
    return false;
  }

  try {
    execFileSync('git', ['config', 'core.hooksPath', '.husky'], { cwd, stdio: 'ignore' });
  } catch {
    return false;
  }

  if (process.platform !== 'win32') {
    for (const hook of HOOK_FILES) {
      const hookPath = path.join(hooksDir, hook);
      if (fs.existsSync(hookPath)) {
        try {
          fs.chmodSync(hookPath, 0o755);
        } catch {
          // Ignore chmod errors in restricted environments
        }
      }
    }
  }

  return true;
}

if (require.main === module) {
  setupGitHooks();
}

module.exports = { setupGitHooks };
