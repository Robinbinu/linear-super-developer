import { lsdStart } from '../../src/tools/lsd_start';

const mockGetTeams = jest.fn();
const mockGetProjects = jest.fn();
const mockGetTodoIssues = jest.fn();
const mockGetInProgressIssuesForMe = jest.fn();
const mockGetIssue = jest.fn();

jest.mock('../../src/linear', () => ({
  requireApiKey: jest.fn().mockReturnValue('key'),
  createLinearClient: jest.fn().mockReturnValue({
    getTeams: (...args: any[]) => mockGetTeams(...args),
    getProjects: (...args: any[]) => mockGetProjects(...args),
    getTodoIssues: (...args: any[]) => mockGetTodoIssues(...args),
    getInProgressIssuesForMe: (...args: any[]) => mockGetInProgressIssuesForMe(...args),
    getIssue: (...args: any[]) => mockGetIssue(...args),
  }),
}));

jest.mock('../../src/state', () => ({
  readSession: jest.fn(),
  writeSession: jest.fn(),
  formatElapsed: jest.fn().mockReturnValue('10m'),
}));

const { readSession } = require('../../src/state');

const urgentIssue = { id: 'AIC-22', identifier: 'AIC-22', title: 'JWT fix', description: '', priority: 'urgent', labels: [], state: 'Todo', project: 'V0' };
const highIssue = { id: 'AIC-17', identifier: 'AIC-17', title: 'Skip refreshAuth', description: '', priority: 'high', labels: ['Improvement'], state: 'Todo', project: 'V0' };

beforeEach(() => {
  jest.clearAllMocks();
  mockGetTeams.mockResolvedValue([{ id: 't1', name: 'AI CAM' }]);
  mockGetProjects.mockResolvedValue([{ id: 'p1', name: 'V0' }]);
  mockGetTodoIssues.mockResolvedValue([urgentIssue, highIssue]);
  mockGetInProgressIssuesForMe.mockResolvedValue([]);
});

test('returns team selection prompt when no session and multiple teams', async () => {
  readSession.mockReturnValue(null);
  mockGetTeams.mockResolvedValue([{ id: 't1', name: 'AI CAM' }, { id: 't2', name: 'Backend' }]);
  const result = await lsdStart({});
  expect(result.directive).toContain('team');
  expect(result.teams).toHaveLength(2);
});

test('returns issues grouped by priority when session has team+project', async () => {
  readSession.mockReturnValue({ team: { id: 't1', name: 'AI CAM' }, project: { id: 'p1', name: 'V0' }, activeIssue: null });
  const result = await lsdStart({});
  expect(result.issues?.urgent).toHaveLength(1);
  expect(result.issues?.high).toHaveLength(1);
  expect(result.directive).toContain('lsd_pick_issue');
});

test('returns resume directive when active issue is still In Progress', async () => {
  readSession.mockReturnValue({
    team: { id: 't1', name: 'AI CAM' },
    project: { id: 'p1', name: 'V0' },
    activeIssue: { id: 'AIC-17', title: 'Skip refreshAuth', movedToInProgressAt: '2026-03-24T10:00:00Z', pendingCommentId: null },
  });
  mockGetIssue.mockResolvedValue({ ...highIssue, state: 'In Progress' });
  const result = await lsdStart({});
  expect(result.activeIssue?.id).toBe('AIC-17');
  expect(result.directive).toContain('Resume');
});

test('auto-clears stale session and shows picker', async () => {
  readSession.mockReturnValue({
    team: { id: 't1', name: 'AI CAM' },
    project: { id: 'p1', name: 'V0' },
    activeIssue: { id: 'AIC-17', title: 'Skip refreshAuth', movedToInProgressAt: '2026-03-24T10:00:00Z', pendingCommentId: null },
  });
  mockGetIssue.mockResolvedValue({ ...highIssue, state: 'Done' }); // stale
  const { writeSession } = require('../../src/state');
  const result = await lsdStart({});
  expect(writeSession).toHaveBeenCalledWith(expect.objectContaining({ activeIssue: null }));
  expect(result.issues).toBeDefined();
});

test('treats getIssue throwing as stale and shows picker', async () => {
  readSession.mockReturnValue({
    team: { id: 't1', name: 'AI CAM' },
    project: { id: 'p1', name: 'V0' },
    activeIssue: { id: 'AIC-17', title: 'Skip refreshAuth', movedToInProgressAt: '2026-03-24T10:00:00Z', pendingCommentId: null },
  });
  mockGetIssue.mockRejectedValue(new Error('404 Not Found'));
  const { writeSession } = require('../../src/state');
  const result = await lsdStart({});
  expect(writeSession).toHaveBeenCalledWith(expect.objectContaining({ activeIssue: null }));
  expect(result.issues).toBeDefined();
});

test('detects orphaned In Progress issue and returns adoption directive', async () => {
  readSession.mockReturnValue({ team: { id: 't1', name: 'AI CAM' }, project: { id: 'p1', name: 'V0' }, activeIssue: null });
  mockGetInProgressIssuesForMe.mockResolvedValue([highIssue]);
  const result = await lsdStart({});
  expect(result.directive).toContain('already In Progress');
  expect(result.orphanedIssue?.id).toBe('AIC-17');
});
