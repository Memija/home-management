/**
 * Zero-dependency Conventional Commits message validator.
 * Replaces `@commitlint/cli` and `@commitlint/config-conventional`.
 *
 * Usage: node scripts/check-commit-msg.js <path-to-commit-msg-file>
 */
const fs = require('node:fs');

const ALLOWED_TYPES = [
  'build',
  'chore',
  'ci',
  'docs',
  'feat',
  'fix',
  'perf',
  'refactor',
  'revert',
  'style',
  'test',
];

const MAX_HEADER_LENGTH = 100;
const HEADER_PATTERN = new RegExp(
  `^(${ALLOWED_TYPES.join('|')})(?:\\(([a-z0-9._/-]+)\\))?(!)?: (.+)$`,
);

const IGNORED_PATTERNS = [
  /^Merge\b/,
  /^Revert\s+"/,
  /^(?:fixup|squash|amend)!\s+/,
];

/**
 * Validates a raw commit message string against Conventional Commits rules.
 * @param {string} rawMessage
 * @returns {{ valid: boolean, errors: string[] }}
 */
function validateCommitMessage(rawMessage) {
  const lines = String(rawMessage ?? '')
    .split(/\r?\n/)
    .filter((line) => !line.startsWith('#'));

  const header = (lines[0] || '').trim();
  if (!header) {
    return { valid: false, errors: ['Commit message header cannot be empty.'] };
  }

  if (IGNORED_PATTERNS.some((pattern) => pattern.test(header))) {
    return { valid: true, errors: [] };
  }

  const errors = [];

  if (header.length > MAX_HEADER_LENGTH) {
    errors.push(
      `Commit header must not exceed ${MAX_HEADER_LENGTH} characters (got ${header.length}).`,
    );
  }

  const match = HEADER_PATTERN.exec(header);
  if (!match) {
    errors.push(
      `Commit header must match "<type>(<scope>): <subject>" where type is one of: ${ALLOWED_TYPES.join(', ')}.`,
    );
  } else {
    const subject = match[4].trim();
    if (!subject) {
      errors.push('Commit subject cannot be empty.');
    }
    if (subject.endsWith('.')) {
      errors.push('Commit subject must not end with a full stop (.).');
    }
  }

  return { valid: errors.length === 0, errors };
}

if (require.main === module) {
  const msgPath = process.argv[2];
  if (!msgPath) {
    console.error('Usage: node scripts/check-commit-msg.js <commit-msg-file>');
    process.exit(1);
  }

  const content = fs.readFileSync(msgPath, 'utf8');
  const result = validateCommitMessage(content);

  if (!result.valid) {
    console.error('Invalid commit message:');
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    console.error('\nExamples:');
    console.error('  feat: add Excel import for water consumption');
    console.error('  fix(chart): clamp zoom bounds on empty dataset');
    process.exit(1);
  }
}

module.exports = {
  ALLOWED_TYPES,
  MAX_HEADER_LENGTH,
  validateCommitMessage,
};
