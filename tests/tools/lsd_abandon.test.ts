import { lsdAbandon } from '../../src/tools/lsd_abandon';

const mockGetIssue = jest.fn();
const mockPostComment = jest.fn();
const mockTransitionIssue = jest.fn();

jest.mock('../../src/linear', () => ({
  requireApiKey: jest.fn().mockReturnValue('key'),
  createLinearClient: jest.fn().mockImplementation(() => ({
    getIssue: mockGetIssue,
    postComment: mockPostComment,
    transitionIssue: mockTransitionIssue,
    getInProgressIssuesForMe: jest.fn().mockResolvedValue([]),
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
});

test('returns VALIDATION_ERROR when reason is too short', async () => {
  const result = await lsdAbandon('AIC-17', 'short');
  expect(result.code).toBe('VALIDATION_ERROR');
});

test('returns SESSION_CONFLICT when issue_id does not match session active issue', async () => {
  const result = await lsdAbandon('AIC-99', 'Blocked by external dependency, deferring for now.');
  expect(result.code).toBe('SESSION_CONFLICT');
});

test('returns STATE_CONFLICT when issue is not In Progress in Linear', async () => {
  mockGetIssue.mockResolvedValue({ id: 'AIC-17', identifier: 'AIC-17', title: 'test', state: 'Todo' });
  const result = await lsdAbandon('AIC-17', 'Blocked by external dependency, deferring for now.');
  expect(result.code).toBe('STATE_CONFLICT');
});

test('posts reason comment, moves to Todo, clears session on success', async () => {
  const reason = 'Blocked by external dependency, deferring for now.';
  const result = await lsdAbandon('AIC-17', reason);
  expect(mockPostComment).toHaveBeenCalledWith('AIC-17', expect.stringContaining(reason));
  expect(mockTransitionIssue).toHaveBeenCalledWith('AIC-17', 'Todo');
  expect(clearActiveIssue).toHaveBeenCalled();
  expect(result.new_state).toBe('Todo');
});
