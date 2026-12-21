import { describe, it, expect } from 'vitest';
import { chunkFileArgs, partitionStagedFiles } from './lint-staged.js';

describe('lint-staged', () => {
  it('should route src ts/html to eslint+prettier and scss/json to prettier only', () => {
    const result = partitionStagedFiles([
      'src/app/app.component.ts',
      'src/app/app.component.html',
      'src/styles/_modal.scss',
      'src/app/i18n/en.json',
      'scripts/check-secrets.js',
      'README.md',
    ]);

    expect(result.eslintFiles).toEqual(['src/app/app.component.ts', 'src/app/app.component.html']);
    expect(result.prettierFiles).toEqual([
      'src/app/app.component.ts',
      'src/app/app.component.html',
      'src/styles/_modal.scss',
      'src/app/i18n/en.json',
    ]);
  });

  it('should split large file lists into batches within the command-line character budget', () => {
    const files = Array.from({ length: 10 }, (_, i) => `src/app/feature/component-${i}.ts`);
    const chunks = chunkFileArgs(files, 100);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.flat()).toEqual(files);
    for (const chunk of chunks) {
      const totalChars = chunk.reduce((sum, file) => sum + file.length + 3, 0);
      expect(totalChars).toBeLessThanOrEqual(100);
    }
  });

  it('should still emit a single-file batch when one path exceeds the budget', () => {
    const longPath = `src/${'a'.repeat(120)}.ts`;
    expect(chunkFileArgs([longPath], 50)).toEqual([[longPath]]);
  });
});
