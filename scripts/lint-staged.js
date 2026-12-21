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
// Keep each spawned command well below Windows cmd.exe's 8,191-character limit.
const MAX_ARG_CHARS = 4000;

/**
 * Splits a list of file paths into batches whose combined argument length
 * stays within safe cross-platform command-line limits.
 * @param {string[]} files
 * @param {number} [maxChars=MAX_ARG_CHARS]
 * @returns {string[][]}
 */
function chunkFileArgs(files, maxChars = MAX_ARG_CHARS) {
  const chunks = [];
  let current = [];
  let currentLength = 0;

  for (const file of files) {
    // Account for quotes and separating space added by the shell.
    const argLength = file.length + 3;
    if (current.length > 0 && currentLength + argLength > maxChars) {
      chunks.push(current);
      current = [];
      currentLength = 0;
    }
    current.push(file);
    currentLength += argLength;
  }

  if (current.length > 0) {
    chunks.push(current);
  }

  return chunks;
}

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
  const raw = execFileSync('git', ['diff', '--cached', '--name-only', '--diff-filter=ACMR', '-z'], {
    encoding: 'utf8',
  });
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

/**
 * Runs a local npm binary over chunked file batches to avoid OS command-line limits.
 * @param {string} binName
 * @param {string[]} baseArgs
 * @param {string[]} files
 * @returns {number}
 */
function runLocalBinInBatches(binName, baseArgs, files) {
  for (const chunk of chunkFileArgs(files)) {
    const code = runLocalBin(binName, [...baseArgs, ...chunk]);
    if (code !== 0) return code;
  }
  return 0;
}

function runLintStaged() {
  const staged = getStagedFiles();
  const { eslintFiles, prettierFiles } = partitionStagedFiles(staged);

  if (eslintFiles.length === 0 && prettierFiles.length === 0) {
    return 0;
  }

  if (eslintFiles.length > 0) {
    const code = runLocalBinInBatches('eslint', ['--fix'], eslintFiles);
    if (code !== 0) return code;
  }

  if (prettierFiles.length > 0) {
    const code = runLocalBinInBatches('prettier', ['--write'], prettierFiles);
    if (code !== 0) return code;
  }

  const touched = [...new Set([...eslintFiles, ...prettierFiles])];
  for (const chunk of chunkFileArgs(touched)) {
    execFileSync('git', ['add', '--', ...chunk], { stdio: 'inherit' });
  }

  return 0;
}

if (require.main === module) {
  process.exit(runLintStaged());
}

module.exports = {
  MAX_ARG_CHARS,
  chunkFileArgs,
  partitionStagedFiles,
  getStagedFiles,
  runLintStaged,
};
