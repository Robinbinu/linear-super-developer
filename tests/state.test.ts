// tests/state.test.ts
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { readSession, writeSession, clearActiveIssue, SESSION_PATH, type Session } from '../src/state';

const TEST_SESSION_PATH = path.join(os.tmpdir(), 'lsd-test-session.json');

// Redirect session reads/writes to a temp path so tests never touch ~/.config
beforeAll(() => {
  process.env.LSD_SESSION_PATH = TEST_SESSION_PATH;
});

afterAll(() => {
  delete process.env.LSD_SESSION_PATH;
});

beforeEach(() => {
  if (fs.existsSync(TEST_SESSION_PATH)) fs.unlinkSync(TEST_SESSION_PATH);
});

afterEach(() => {
  if (fs.existsSync(TEST_SESSION_PATH)) fs.unlinkSync(TEST_SESSION_PATH);
});

test('readSession returns null when file does not exist', () => {
  const session = readSession();
  expect(session).toBeNull();
});

test('writeSession persists and readSession retrieves it', () => {
  const session: Session = {
    team: { id: 't1', name: 'AI CAM' },
    project: { id: 'p1', name: 'V0' },
    activeIssue: null,
  };
  writeSession(session);
  const result = readSession();
  expect(result).toEqual(session);
});

test('writeSession with activeIssue persists all fields', () => {
  const session: Session = {
    team: { id: 't1', name: 'AI CAM' },
    project: { id: 'p1', name: 'V0' },
    activeIssue: {
      id: 'AIC-17',
      title: 'Skip refreshAuth',
      movedToInProgressAt: '2026-03-24T10:00:00Z',
      pendingCommentId: null,
    },
  };
  writeSession(session);
  expect(readSession()).toEqual(session);
});

test('clearActiveIssue sets activeIssue to null and preserves team/project', () => {
  const session: Session = {
    team: { id: 't1', name: 'AI CAM' },
    project: { id: 'p1', name: 'V0' },
    activeIssue: {
      id: 'AIC-17',
      title: 'Skip refreshAuth',
      movedToInProgressAt: '2026-03-24T10:00:00Z',
      pendingCommentId: 'cmt-123',
    },
  };
  writeSession(session);
  clearActiveIssue();
  const result = readSession();
  expect(result?.activeIssue).toBeNull();
  expect(result?.team.id).toBe('t1');
});
