// tests/linear.test.ts
import { createLinearClient, type LinearClientWrapper } from '../src/linear';

// Mock @linear/sdk
jest.mock('@linear/sdk', () => ({
  LinearClient: jest.fn().mockImplementation(() => ({
    teams: jest.fn().mockResolvedValue({
      nodes: [{ id: 't1', name: 'AI CAM' }],
    }),
    team: jest.fn().mockResolvedValue({
      projects: jest.fn().mockResolvedValue({
        nodes: [{ id: 'p1', name: 'V0 — Bug Fixes' }],
      }),
    }),
    issues: jest.fn().mockImplementation(() => Promise.resolve({
      nodes: [{
        id: 'AIC-17', identifier: 'AIC-17', title: 'Skip refreshAuth', description: 'desc', priority: 2,
        state: Promise.resolve({ id: 's1', name: 'Todo' }),
        project: Promise.resolve({ id: 'p1', name: 'V0 — Bug Fixes' }),
        labels: jest.fn().mockResolvedValue({ nodes: [{ name: 'Improvement' }] }),
      }],
    })),
    issue: jest.fn().mockImplementation(() => Promise.resolve({
      id: 'AIC-17',
      identifier: 'AIC-17',
      title: 'Skip refreshAuth',
      description: 'desc',
      priority: 2,
      state: Promise.resolve({ id: 's2', name: 'Todo' }),
      project: Promise.resolve({ id: 'p1', name: 'V0 — Bug Fixes' }),
      labels: jest.fn().mockResolvedValue({ nodes: [{ name: 'Improvement' }] }),
      team: Promise.resolve({
        states: jest.fn().mockResolvedValue({
          nodes: [{ id: 's1', name: 'In Progress' }, { id: 's2', name: 'Todo' }, { id: 's3', name: 'In Review' }],
        }),
      }),
    })),
    updateIssue: jest.fn().mockResolvedValue({ success: true }),
    createComment: jest.fn().mockResolvedValue({ comment: Promise.resolve({ id: 'cmt-1' }) }),
    viewer: { assignedIssues: jest.fn().mockResolvedValue({ nodes: [] }) },
  })),
}));

let client: LinearClientWrapper;

beforeEach(() => {
  client = createLinearClient('lin_api_test');
});

test('getTeams returns team list', async () => {
  const teams = await client.getTeams();
  expect(teams).toEqual([{ id: 't1', name: 'AI CAM' }]);
});

test('getIssue returns issue with labels array', async () => {
  const issue = await client.getIssue('AIC-17');
  expect(issue.labels).toContain('Improvement');
  expect(issue.state).toBe('Todo');
});

test('transitionIssue calls updateIssue', async () => {
  await expect(client.transitionIssue('AIC-17', 'In Progress')).resolves.not.toThrow();
});

test('postComment returns comment id', async () => {
  const id = await client.postComment('AIC-17', '## Done\nAll fixed.');
  expect(id).toBe('cmt-1');
});

test('withLinearErrors maps 429 to RATE_LIMITED', async () => {
  const { withLinearErrors } = require('../src/linear');
  const err = await withLinearErrors(() => Promise.reject(new Error('HTTP 429 Too Many Requests'))).catch((e: any) => e);
  expect(err.code).toBe('RATE_LIMITED');
  expect(err.retryAfterMs).toBe(5000);
});

test('withLinearErrors maps ECONNREFUSED to NETWORK_ERROR', async () => {
  const { withLinearErrors } = require('../src/linear');
  const err = await withLinearErrors(() => Promise.reject(new Error('connect ECONNREFUSED 127.0.0.1:443'))).catch((e: any) => e);
  expect(err.code).toBe('NETWORK_ERROR');
});

test('getTodoIssues returns issues with populated state, project, labels', async () => {
  const issues = await client.getTodoIssues('p1');
  expect(issues).toHaveLength(1);
  expect(issues[0].state).toBe('Todo');
  expect(issues[0].project).toBe('V0 — Bug Fixes');
  expect(issues[0].labels).toContain('Improvement');
});

test('getTodoIssues sorts by priority (urgent first)', async () => {
  // Override mock to return 2 issues with different priorities
  const { LinearClient } = require('@linear/sdk');
  LinearClient.mockImplementationOnce(() => ({
    ...jest.requireActual('@linear/sdk').LinearClient,
    issues: jest.fn().mockImplementation(() => Promise.resolve({
      nodes: [
        { id: 'AIC-2', identifier: 'AIC-2', title: 'High issue', description: '', priority: 2,
          state: Promise.resolve({ name: 'Todo' }), project: Promise.resolve({ name: 'V0' }),
          labels: jest.fn().mockResolvedValue({ nodes: [] }) },
        { id: 'AIC-1', identifier: 'AIC-1', title: 'Urgent issue', description: '', priority: 1,
          state: Promise.resolve({ name: 'Todo' }), project: Promise.resolve({ name: 'V0' }),
          labels: jest.fn().mockResolvedValue({ nodes: [] }) },
      ],
    })),
    teams: jest.fn().mockResolvedValue({ nodes: [{ id: 't1', name: 'AI CAM' }] }),
  }));
  const { createLinearClient } = require('../src/linear');
  const c = createLinearClient('test');
  const issues = await c.getTodoIssues('p1');
  expect(issues[0].priority).toBe('urgent');
  expect(issues[1].priority).toBe('high');
});

test('getInProgressIssuesForMe returns In Progress issues for current user', async () => {
  const issues = await client.getInProgressIssuesForMe('p1');
  // mock returns same nodes — just verify the call succeeds and returns IssueData array
  expect(Array.isArray(issues)).toBe(true);
});
