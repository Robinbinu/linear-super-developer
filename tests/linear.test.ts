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
    issues: jest.fn().mockResolvedValue({
      nodes: [
        { id: 'AIC-17', identifier: 'AIC-17', title: 'Skip refreshAuth', description: 'desc', priority: 2, labels: { nodes: [{ name: 'Improvement' }] }, state: { name: 'Todo' } },
      ],
    }),
    issue: jest.fn().mockResolvedValue({
      id: 'AIC-17',
      identifier: 'AIC-17',
      title: 'Skip refreshAuth',
      description: 'desc',
      priority: 2,
      state: { name: 'Todo' },
      labels: { nodes: [{ name: 'Improvement' }] },
      team: Promise.resolve({
        states: jest.fn().mockResolvedValue({
          nodes: [{ id: 's1', name: 'In Progress' }, { id: 's2', name: 'Todo' }, { id: 's3', name: 'In Review' }],
        }),
      }),
    }),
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

test('withLinearErrors maps 429 to RATE_LIMITED with retryAfterMs', async () => {
  const { withLinearErrors } = require('../src/linear');
  try {
    await withLinearErrors(() => Promise.reject(new Error('HTTP 429 Too Many Requests')));
    fail('should have thrown');
  } catch (err: any) {
    expect(err.code).toBe('RATE_LIMITED');
    expect(err.retryAfterMs).toBe(5000);
  }
});

test('withLinearErrors maps ECONNREFUSED to NETWORK_ERROR', async () => {
  const { withLinearErrors } = require('../src/linear');
  try {
    await withLinearErrors(() => Promise.reject(new Error('connect ECONNREFUSED 127.0.0.1:443')));
    fail('should have thrown');
  } catch (err: any) {
    expect(err.code).toBe('NETWORK_ERROR');
  }
});
