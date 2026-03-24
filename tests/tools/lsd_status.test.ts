import { lsdStatus } from '../../src/tools/lsd_status';

jest.mock('../../src/state', () => ({
  readSession: jest.fn(),
  formatElapsed: jest.fn().mockReturnValue('5m'),
}));

const { readSession } = require('../../src/state');

test('returns no-session response when session is null', async () => {
  readSession.mockReturnValue(null);
  const result = await lsdStatus();
  expect(result.context).toBeNull();
  expect(result.activeIssue).toBeNull();
  expect(result.todoCount).toBeNull();
  expect(result.directive).toContain('lsd_start');
});

test('returns active issue with elapsed when session has activeIssue', async () => {
  readSession.mockReturnValue({
    team: { id: 't1', name: 'AI CAM' },
    project: { id: 'p1', name: 'V0' },
    activeIssue: { id: 'AIC-17', title: 'Skip refreshAuth', movedToInProgressAt: '2026-03-24T10:00:00Z', pendingCommentId: null },
  });
  const result = await lsdStatus();
  expect(result.activeIssue?.id).toBe('AIC-17');
  expect(result.activeIssue?.elapsed).toBe('5m');
  expect((result as any).directive).toBeUndefined();
});

test('returns null activeIssue when session has no active issue', async () => {
  readSession.mockReturnValue({
    team: { id: 't1', name: 'AI CAM' },
    project: { id: 'p1', name: 'V0' },
    activeIssue: null,
  });
  const result = await lsdStatus();
  expect(result.activeIssue).toBeNull();
  expect(result.context?.team).toBe('AI CAM');
  expect((result as any).directive).toBeUndefined();
});
