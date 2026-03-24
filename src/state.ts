import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export const SESSION_DIR = path.join(os.homedir(), '.config', 'linear-super-developer');
export const SESSION_PATH = path.join(SESSION_DIR, 'session.json');

function getSessionDir(): string {
  return path.dirname(getSessionPath());
}

function getSessionPath(): string {
  return process.env.LSD_SESSION_PATH ?? SESSION_PATH;
}

export interface ActiveIssue {
  id: string;
  title: string;
  movedToInProgressAt: string;
  pendingCommentId: string | null;
}

export interface Session {
  team: { id: string; name: string };
  project: { id: string; name: string };
  activeIssue: ActiveIssue | null;
}

export function readSession(): Session | null {
  const p = getSessionPath();
  if (!fs.existsSync(p)) return null;
  const raw = fs.readFileSync(p, 'utf-8');
  return JSON.parse(raw) as Session;
}

export function writeSession(session: Session): void {
  const dir = getSessionDir();
  const p = getSessionPath();
  fs.mkdirSync(dir, { recursive: true });
  const tmp = p + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(session, null, 2), 'utf-8');
  fs.renameSync(tmp, p);
}

export function clearActiveIssue(): void {
  const session = readSession();
  if (!session) return;
  writeSession({ ...session, activeIssue: null });
}

export function setPendingCommentId(commentId: string | null): void {
  const session = readSession();
  if (!session?.activeIssue) return;
  writeSession({
    ...session,
    activeIssue: { ...session.activeIssue, pendingCommentId: commentId },
  });
}

export function formatElapsed(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(minutes / 60);
  if (ms < 60000) return '< 1m';
  if (hours === 0) return `${minutes}m`;
  return `${hours}h ${minutes % 60}m`;
}
