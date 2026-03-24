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

test('missing summary returns error', () => {
  const errors = validateComment({ ...valid, summary: '' });
  expect(errors).toContain('summary: required, min 50 chars (got 0)');
});

test('summary too short returns error', () => {
  const errors = validateComment({ ...valid, summary: 'too short' });
  expect(errors.some(e => e.startsWith('summary:'))).toBe(true);
});

test('empty files_changed returns error', () => {
  const errors = validateComment({ ...valid, files_changed: [] });
  expect(errors).toContain('files_changed: at least 1 entry required');
});

test('empty commits returns error', () => {
  const errors = validateComment({ ...valid, commits: [] });
  expect(errors).toContain('commits: at least 1 entry required');
});

test('verification too short returns error', () => {
  const errors = validateComment({ ...valid, verification: 'ok' });
  expect(errors.some(e => e.startsWith('verification:'))).toBe(true);
});

test('multiple failures returns all errors', () => {
  const errors = validateComment({ summary: '', files_changed: [], commits: [], verification: '' });
  expect(errors.length).toBe(4);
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
  expect(errors).toContain('files_changed: at least 1 entry required');
});

test('whitespace-only commits entry fails validation', () => {
  const errors = validateComment({ ...valid, commits: ['   '] });
  expect(errors).toContain('commits: at least 1 entry required');
});
