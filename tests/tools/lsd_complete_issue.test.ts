import { lsdCompleteIssue } from '../../src/tools/lsd_complete_issue';

const mockGetIssue = jest.fn();
const mockPostComment = jest.fn();
const mockTransitionIssue = jest.fn();

jest.mock('../../src/linear', () => ({
  requireApiKey: jest.fn().mockReturnValue('key'),
  createLinearClient: jest.fn().mockImplementation(() => ({
    getIssue: mockGetIssue,
    postComment: mockPostComment,
    transitionIssue: mockTransitionIssue,
  })),
}));
jest.mock('../../src/state', () => ({
  readSession: jest.fn(),
  writeSession: jest.fn(),
  setPendingCommentId: jest.fn(),
  clearActiveIssue: jest.fn(),
}));
jest.mock('../../src/validator', () => {
  const actual = jest.requireActual('../../src/validator');
  return actual;
});

const { readSession, clearActiveIssue, setPendingCommentId } = require('../../src/state');

const inProgressSession = {
  team: { id: 't1', name: 'AI CAM' },
  project: { id: 'p1', name: 'V0' },
  activeIssue: { id: 'AIC-17', title: 'Skip refreshAuth', movedToInProgressAt: '2026-03-24T10:00:00Z', pendingCommentId: null },
};
const validComment = {
  summary: 'Fixed the refreshAuth loop by checking AuthState.Ready before making network calls in onResume method.',
  files_changed: ['LauncherActivity.kt — skip auth if state is Ready'],
  commits: ['abc1234 — fix: skip redundant refreshAuth'],
  verification: 'Tested on device: no extra network call on resume.',
};

beforeEach(() => {
  jest.clearAllMocks();
  readSession.mockReturnValue(inProgressSession);
  mockGetIssue.mockResolvedValue({ id: 'AIC-17', identifier: 'AIC-17', title: 'test', state: 'In Progress' });
  mockPostComment.mockResolvedValue('cmt-123');
  mockTransitionIssue.mockResolvedValue(undefined);
});

test('returns VALIDATION_ERROR with field names when comment fields are invalid', async () => {
  const result = await lsdCompleteIssue('AIC-17', { summary: 'too short', files_changed: [], commits: [], verification: '' });
  expect(result.code).toBe('VALIDATION_ERROR');
  expect(result.fields).toContain('summary');
  expect(result.fields).toContain('files_changed');
  expect(result.fields).toContain('commits');
  expect(result.fields).toContain('verification');
});

test('returns STATE_CONFLICT when issue is not In Progress', async () => {
  mockGetIssue.mockResolvedValue({ id: 'AIC-17', identifier: 'AIC-17', title: 'test', state: 'Todo' });
  const result = await lsdCompleteIssue('AIC-17', validComment);
  expect(result.code).toBe('STATE_CONFLICT');
});

test('posts comment, transitions issue, clears session on success', async () => {
  const result = await lsdCompleteIssue('AIC-17', validComment);
  expect(mockPostComment).toHaveBeenCalledTimes(1);
  // Verify atomicity: null in-flight marker written before postComment, then real ID after
  expect(setPendingCommentId).toHaveBeenCalledTimes(2);
  expect(setPendingCommentId).toHaveBeenNthCalledWith(1, null);
  expect(setPendingCommentId).toHaveBeenNthCalledWith(2, 'cmt-123');
  // Verify null write happened before postComment
  const nullCallOrder = setPendingCommentId.mock.invocationCallOrder[0];
  const postCommentCallOrder = mockPostComment.mock.invocationCallOrder[0];
  expect(nullCallOrder).toBeLessThan(postCommentCallOrder);
  expect(mockTransitionIssue).toHaveBeenCalledWith('AIC-17', 'In Review');
  expect(clearActiveIssue).toHaveBeenCalled();
  expect(result.new_state).toBe('In Review');
  expect(result.comment_id).toBe('cmt-123');
});

test('skips comment post on retry when pendingCommentId already set', async () => {
  readSession.mockReturnValue({
    ...inProgressSession,
    activeIssue: { ...inProgressSession.activeIssue, pendingCommentId: 'cmt-existing' },
  });
  const result = await lsdCompleteIssue('AIC-17', validComment);
  expect(mockPostComment).not.toHaveBeenCalled();
  expect(result.comment_id).toBe('cmt-existing');
  expect(result.new_state).toBe('In Review');
});

test('crash-and-retry: if postComment throws, retry re-posts since pendingCommentId stays null', async () => {
  // First attempt: postComment throws (simulates crash mid-flight)
  mockPostComment.mockRejectedValueOnce(new Error('network error'));
  await expect(lsdCompleteIssue('AIC-17', validComment)).rejects.toThrow('network error');
  // pendingCommentId was written as null (pre-flight marker) before postComment threw
  expect(setPendingCommentId).toHaveBeenCalledWith(null);
  // No real ID was written since postComment threw
  expect(setPendingCommentId).not.toHaveBeenCalledWith('cmt-123');

  // Second attempt: session still has pendingCommentId: null → postComment is called again
  jest.clearAllMocks();
  readSession.mockReturnValue(inProgressSession); // pendingCommentId: null
  mockGetIssue.mockResolvedValue({ id: 'AIC-17', identifier: 'AIC-17', title: 'test', state: 'In Progress' });
  mockPostComment.mockResolvedValue('cmt-456');
  mockTransitionIssue.mockResolvedValue(undefined);
  const result = await lsdCompleteIssue('AIC-17', validComment);
  expect(mockPostComment).toHaveBeenCalledTimes(1);
  expect(result.comment_id).toBe('cmt-456');
  expect(result.new_state).toBe('In Review');
});
