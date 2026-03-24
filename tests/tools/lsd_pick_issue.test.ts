import { lsdPickIssue } from '../../src/tools/lsd_pick_issue';

const mockGetIssue = jest.fn();
const mockTransitionIssue = jest.fn();

jest.mock('../../src/linear', () => ({
  requireApiKey: jest.fn().mockReturnValue('key'),
  createLinearClient: jest.fn().mockImplementation(() => ({
    getIssue: mockGetIssue,
    transitionIssue: mockTransitionIssue,
  })),
}));
jest.mock('../../src/state', () => ({ readSession: jest.fn(), writeSession: jest.fn() }));
jest.mock('../../src/directives', () => ({ selectDirective: jest.fn().mockReturnValue('REQUIRED: Invoke superpowers:test-driven-development') }));

const { readSession, writeSession } = require('../../src/state');

const todoIssue = { id: 'AIC-17', identifier: 'AIC-17', title: 'Skip refreshAuth', description: 'desc', priority: 'high', labels: ['Improvement'], state: 'Todo', project: 'V0' };
const session = { team: { id: 't1', name: 'AI CAM' }, project: { id: 'p1', name: 'V0' }, activeIssue: null };

beforeEach(() => {
  jest.clearAllMocks();
  mockGetIssue.mockResolvedValue(todoIssue);
  mockTransitionIssue.mockResolvedValue(undefined);
  readSession.mockReturnValue(session);
});

test('returns STATE_CONFLICT when issue is not Todo', async () => {
  mockGetIssue.mockResolvedValue({ ...todoIssue, state: 'In Progress' });
  const result = await lsdPickIssue('AIC-17');
  expect(result.code).toBe('STATE_CONFLICT');
});

test('returns SESSION_CONFLICT when another issue is active', async () => {
  readSession.mockReturnValue({ ...session, activeIssue: { id: 'AIC-22', title: 'Other', movedToInProgressAt: '', pendingCommentId: null } });
  const result = await lsdPickIssue('AIC-17');
  expect(result.code).toBe('SESSION_CONFLICT');
});

test('returns NOT_FOUND when issue does not exist', async () => {
  mockGetIssue.mockRejectedValue(new Error('Not found'));
  const result = await lsdPickIssue('AIC-99');
  expect(result.code).toBe('NOT_FOUND');
});

test('returns SESSION_CONFLICT when no session exists', async () => {
  readSession.mockReturnValue(null);
  const result = await lsdPickIssue('AIC-17');
  expect(result.code).toBe('SESSION_CONFLICT');
  expect(mockGetIssue).not.toHaveBeenCalled(); // must not call Linear
});

test('SESSION_CONFLICT does not call getIssue', async () => {
  readSession.mockReturnValue({ ...session, activeIssue: { id: 'AIC-22', title: 'Other', movedToInProgressAt: '', pendingCommentId: null } });
  await lsdPickIssue('AIC-17');
  expect(mockGetIssue).not.toHaveBeenCalled();
});

test('transitions issue and writes session on success', async () => {
  const result = await lsdPickIssue('AIC-17');
  expect(mockTransitionIssue).toHaveBeenCalledWith('AIC-17', 'In Progress');
  expect(writeSession).toHaveBeenCalledWith(expect.objectContaining({
    activeIssue: expect.objectContaining({ id: 'AIC-17' }),
  }));
  expect(result.state).toBe('In Progress');
  expect(result.directive).toContain('superpowers');
});
