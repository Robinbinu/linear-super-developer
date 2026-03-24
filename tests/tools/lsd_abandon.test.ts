import { lsdAbandon } from '../../src/tools/lsd_abandon';

const mockGetIssue = jest.fn();
const mockPostComment = jest.fn();
const mockTransitionIssue = jest.fn();
const mockGetInProgressIssuesForMe = jest.fn();

jest.mock('../../src/linear', () => ({
  requireApiKey: jest.fn().mockReturnValue('key'),
  createLinearClient: jest.fn().mockImplementation(() => ({
    getIssue: mockGetIssue,
    postComment: mockPostComment,
    transitionIssue: mockTransitionIssue,
    getInProgressIssuesForMe: mockGetInProgressIssuesForMe,
  })),
}));
jest.mock('../../src/state', () => ({ readSession: jest.fn(), clearActiveIssue: jest.fn() }));

const { readSession, clearActiveIssue } = require('../../src/state');
const inProgressSession = {
  team: { id: 't1', name: 'AI CAM' },
  project: { id: 'p1', name: 'V0' },
  activeIssue: { id: 'AIC-17', title: 'Skip refreshAuth', movedToInProgressAt: '', pendingCommentId: null },
};

beforeEach(() => {
  jest.clearAllMocks();
  readSession.mockReturnValue(inProgressSession);
  mockGetIssue.mockResolvedValue({ id: 'AIC-17', identifier: 'AIC-17', title: 'Skip refreshAuth', state: 'In Progress' });
  mockPostComment.mockResolvedValue('cmt-1');
  mockTransitionIssue.mockResolvedValue(undefined);
  mockGetInProgressIssuesForMe.mockResolvedValue([]);
});

test('returns VALIDATION_ERROR when reason is too short', async () => {
  const result = await lsdAbandon('AIC-17', 'short');
  expect(result.code).toBe('VALIDATION_ERROR');
});

test('returns SESSION_CONFLICT when issue_id does not match session active issue and orphan check finds nothing', async () => {
  const result = await lsdAbandon('AIC-99', 'Blocked by external dependency, deferring for now.');
  expect(result.code).toBe('SESSION_CONFLICT');
  expect(mockGetInProgressIssuesForMe).toHaveBeenCalledWith('p1');
});

test('returns STATE_CONFLICT when issue is not In Progress in Linear', async () => {
  mockGetIssue.mockResolvedValue({ id: 'AIC-17', identifier: 'AIC-17', title: 'test', state: 'Todo' });
  const result = await lsdAbandon('AIC-17', 'Blocked by external dependency, deferring for now.');
  expect(result.code).toBe('STATE_CONFLICT');
});

test('posts reason comment, moves to Todo, clears session on success', async () => {
  const reason = 'Blocked by external dependency, deferring for now.';
  const result = await lsdAbandon('AIC-17', reason);
  expect(mockPostComment).toHaveBeenCalledWith('AIC-17', `## Abandoned\n\n${reason}`);
  expect(mockTransitionIssue).toHaveBeenCalledWith('AIC-17', 'Todo');
  expect(clearActiveIssue).toHaveBeenCalled();
  expect(result.new_state).toBe('Todo');
  expect(result.issue_id).toBe('AIC-17');
});

test('orphan path: succeeds for in-progress issue not in session, does not clear session active issue', async () => {
  // AIC-99 is In Progress in Linear but not the session's active issue (AIC-17)
  mockGetInProgressIssuesForMe.mockResolvedValue([
    { id: 'AIC-99', identifier: 'AIC-99', state: 'In Progress' },
  ]);
  const reason = 'Wrongly picked up — returning to Todo now.';
  const result = await lsdAbandon('AIC-99', reason);
  expect(result.new_state).toBe('Todo');
  expect(result.issue_id).toBe('AIC-99');
  expect(mockPostComment).toHaveBeenCalledWith('AIC-99', `## Abandoned\n\n${reason}`);
  expect(mockTransitionIssue).toHaveBeenCalledWith('AIC-99', 'Todo');
  // Session active issue (AIC-17) should NOT be cleared — orphan abandon doesn't affect session
  expect(clearActiveIssue).not.toHaveBeenCalled();
  // getIssue should NOT be called — state was already known from orphan list
  expect(mockGetIssue).not.toHaveBeenCalled();
});
