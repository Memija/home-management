import { describe, it, expect } from 'vitest';
import { partitionStagedFiles } from './lint-staged.js';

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
});
