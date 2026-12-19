import { describe, it, expect } from 'vitest';
import { validateCommitMessage } from './check-commit-msg.js';

describe('check-commit-msg', () => {
  it('should accept valid conventional commits with or without scope and breaking marker', () => {
    expect(validateCommitMessage('feat: add zero-dependency pdf writer').valid).toBe(true);
    expect(validateCommitMessage('fix(chart): clamp zoom range\n\nDetailed body').valid).toBe(true);
    expect(validateCommitMessage('refactor(deps)!: remove unused angular packages').valid).toBe(true);
  });

  it('should skip merge, revert, and fixup commits', () => {
    expect(validateCommitMessage('Merge branch "main" into feature').valid).toBe(true);
    expect(validateCommitMessage('Revert "feat: something"').valid).toBe(true);
    expect(validateCommitMessage('fixup! chore: clean lockfile').valid).toBe(true);
  });

  it('should reject invalid types, missing subjects, trailing dots, and overly long headers', () => {
    expect(validateCommitMessage('updated stuff').valid).toBe(false);
    expect(validateCommitMessage('feat: ends with period.').valid).toBe(false);
    expect(validateCommitMessage('').valid).toBe(false);
    expect(validateCommitMessage(`feat: ${'a'.repeat(100)}`).valid).toBe(false);
  });
});
