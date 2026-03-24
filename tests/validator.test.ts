import { validateComment, formatComment, type CompletionComment } from '../src/validator';

const valid: CompletionComment = {
  summary: 'Fixed the refreshAuth loop by checking AuthState.Ready before making network calls in onResume.',
  files_changed: ['LauncherActivity.kt — skip auth if state is Ready'],
  commits: ['abc1234 — fix: skip redundant refreshAuth on resume'],
  verification: 'Tested on device: onResume no longer triggers POST /auth/token when JWT is fresh.',
};

test('valid comment returns no errors', () => {
  expect(validateComment(valid)).toEqual([]);
});

test('missing summary returns error with field name', () => {
  const errors = validateComment({ ...valid, summary: '' });
  expect(errors).toContainEqual(expect.objectContaining({ field: 'summary' }));
});

test('summary too short returns error with field name', () => {
  const errors = validateComment({ ...valid, summary: 'too short' });
  expect(errors.some(e => e.field === 'summary')).toBe(true);
});

test('empty files_changed returns error with field name', () => {
  const errors = validateComment({ ...valid, files_changed: [] });
  expect(errors).toContainEqual(expect.objectContaining({ field: 'files_changed' }));
});

test('empty commits returns error with field name', () => {
  const errors = validateComment({ ...valid, commits: [] });
  expect(errors).toContainEqual(expect.objectContaining({ field: 'commits' }));
});

test('verification too short returns error with field name', () => {
  const errors = validateComment({ ...valid, verification: 'ok' });
  expect(errors.some(e => e.field === 'verification')).toBe(true);
});

test('multiple failures returns all errors', () => {
  const errors = validateComment({ summary: '', files_changed: [], commits: [], verification: '' });
  expect(errors.length).toBe(4);
  expect(errors.map(e => e.field)).toEqual(['summary', 'files_changed', 'commits', 'verification']);
});

test('formatComment produces correct markdown sections', () => {
  const output = formatComment(valid);
  expect(output).toContain('## What was done');
  expect(output).toContain('## Files changed');
  expect(output).toContain('## Commits');
  expect(output).toContain('## Verification');
  expect(output).not.toContain('## Notes');
});

test('formatComment includes Notes section when notes provided', () => {
  const withNotes = { ...valid, notes: 'Edge case: works on API 29+' };
  const output = formatComment(withNotes);
  expect(output).toContain('## Notes');
  expect(output).toContain('Edge case: works on API 29+');
});

test('whitespace-only files_changed entry fails validation', () => {
  const errors = validateComment({ ...valid, files_changed: ['   '] });
  expect(errors.some(e => e.field === 'files_changed')).toBe(true);
});

test('whitespace-only commits entry fails validation', () => {
  const errors = validateComment({ ...valid, commits: ['   '] });
  expect(errors.some(e => e.field === 'commits')).toBe(true);
});
