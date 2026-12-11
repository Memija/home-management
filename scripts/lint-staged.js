/**
 * Zero-dependency staged-file linter and formatter for pre-commit hooks.
 * Replaces `lint-staged` by querying Git's index and running ESLint/Prettier
 * directly on staged files under `src/`.
 *
 * Usage: node scripts/lint-staged.js
 */
const { execFileSync, spawnSync } = require('node:child_process');
const path = require('node:path');

const ESLINT_EXTS = new Set(['.ts', '.html']);
const PRETTIER_EXTS = new Set(['.ts', '.html', '.scss', '.json']);

/**
 * Filters staged repository paths into ESLint and Prettier target groups.
 * @param {string[]} stagedFiles
 * @returns {{ eslintFiles: string[], prettierFiles: string[] }}
 */
function partitionStagedFiles(stagedFiles) {
  const eslintFiles = [];
  const prettierFiles = [];

  for (const rawFile of stagedFiles) {
    const file = rawFile.replace(/\\/g, '/');
    if (!file.startsWith('src/')) continue;
    const ext = path.extname(file).toLowerCase();
    if (ESLINT_EXTS.has(ext)) eslintFiles.push(file);
    if (PRETTIER_EXTS.has(ext)) prettierFiles.push(file);
  }

  return { eslintFiles, prettierFiles };
}

/**
 * Lists staged added/copied/modified/renamed files from Git.
 * @returns {string[]}
 */
function getStagedFiles() {
  const raw = execFileSync(
    'git',
    ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'],
    { encoding: 'utf8' },
  );
  return raw.split('\0').filter(Boolean);
}

/**
 * Runs a local npm binary cleanly across Windows and POSIX platforms.
 */
function runLocalBin(binName, args) {
  const isWin = process.platform === 'win32';
  const binPath = path.resolve(
    process.cwd(),
    'node_modules',
    '.bin',
    isWin ? `${binName}.cmd` : binName,
  );
  const res = spawnSync(binPath, args, { stdio: 'inherit', shell: isWin });
  return res.status ?? (res.error ? 1 : 0);
}

function runLintStaged() {
  const staged = getStagedFiles();
  const { eslintFiles, prettierFiles } = partitionStagedFiles(staged);

  if (eslintFiles.length === 0 && prettierFiles.length === 0) {
    return 0;
  }

  if (eslintFiles.length > 0) {
    const code = runLocalBin('eslint', ['--fix', ...eslintFiles]);
    if (code !== 0) return code;
  }

  if (prettierFiles.length > 0) {
    const code = runLocalBin('prettier', ['--write', ...prettierFiles]);
    if (code !== 0) return code;
  }

  const touched = [...new Set([...eslintFiles, ...prettierFiles])];
  if (touched.length > 0) {
    execFileSync('git', ['add', '--', ...touched], { stdio: 'inherit' });
  }

  return 0;
}

if (require.main === module) {
  process.exit(runLintStaged());
}

module.exports = {
  partitionStagedFiles,
  getStagedFiles,
  runLintStaged,
};
