import { LinearClient } from '@linear/sdk';

export interface IssueData {
  id: string;
  identifier: string;
  title: string;
  description: string;
  priority: 'urgent' | 'high' | 'medium' | 'low' | 'none';
  labels: string[];
  state: string;
  project: string;
}

export interface TeamData { id: string; name: string }
export interface ProjectData { id: string; name: string }

const PRIORITY_MAP: Record<number, IssueData['priority']> = {
  1: 'urgent', 2: 'high', 3: 'medium', 4: 'low', 0: 'none',
};

export interface LinearClientWrapper {
  getTeams(): Promise<TeamData[]>;
  getProjects(teamId: string): Promise<ProjectData[]>;
  getTodoIssues(projectId: string): Promise<IssueData[]>;
  getInProgressIssuesForMe(projectId: string): Promise<IssueData[]>;
  getIssue(issueId: string): Promise<IssueData>;
  transitionIssue(issueId: string, stateName: string): Promise<void>;
  postComment(issueId: string, body: string): Promise<string>;
}

export function createLinearClient(apiKey: string): LinearClientWrapper {
  const client = new LinearClient({ apiKey });

  function mapIssue(issue: any): IssueData {
    return {
      id: issue.id,
      identifier: issue.identifier,
      title: issue.title,
      description: issue.description ?? '',
      priority: PRIORITY_MAP[issue.priority] ?? 'none',
      labels: (issue.labels?.nodes ?? []).map((l: any) => l.name as string),
      state: issue.state?.name ?? '',
      project: issue.project?.name ?? '',
    };
  }

  return {
    async getTeams() {
      const result = await client.teams();
      return result.nodes.map((t: any) => ({ id: t.id, name: t.name }));
    },

    async getProjects(teamId: string) {
      const team = await client.team(teamId);
      const result = await team.projects();
      return result.nodes.map((p: any) => ({ id: p.id, name: p.name }));
    },

    async getTodoIssues(projectId: string) {
      const result = await client.issues({
        filter: { project: { id: { eq: projectId } }, state: { name: { eq: 'Todo' } } },
        orderBy: 'priority' as any,
      });
      return result.nodes.map(mapIssue);
    },

    async getInProgressIssuesForMe(projectId: string) {
      const result = await client.issues({
        filter: {
          project: { id: { eq: projectId } },
          state: { name: { eq: 'In Progress' } },
          assignee: { isMe: { eq: true } },
        },
      });
      return result.nodes.map(mapIssue);
    },

    async getIssue(issueId: string) {
      const issue = await client.issue(issueId);
      return mapIssue(issue);
    },

    async transitionIssue(issueId: string, stateName: string) {
      const issue = await client.issue(issueId);
      const team = await issue.team;
      if (!team) throw new Error(`No team found for issue ${issueId}`);
      const states = await team.states();
      const target = states.nodes.find((s: any) => s.name === stateName);
      if (!target) throw new Error(`State "${stateName}" not found on team`);
      await client.updateIssue(issueId, { stateId: target.id });
    },

    async postComment(issueId: string, body: string): Promise<string> {
      const result = await client.createComment({ issueId, body });
      const comment = await result.comment;
      if (!comment) throw new Error('Comment creation returned no comment');
      return comment.id;
    },
  };
}

export function requireApiKey(): string {
  const key = process.env.LINEAR_API_KEY;
  if (!key || key.trim() === '') {
    throw new Error(
      'LINEAR_API_KEY not set. Add `export LINEAR_API_KEY=lin_api_xxxxx` to ~/.zshrc and restart Claude Code.'
    );
  }
  return key;
}

/**
 * Wraps a Linear API call, mapping known HTTP errors to typed error codes.
 */
export async function withLinearErrors<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('429') || msg.toLowerCase().includes('ratelimit')) {
      const e = new Error(msg) as Error & { code: string; retryAfterMs: number };
      e.code = 'RATE_LIMITED';
      e.retryAfterMs = 5000;
      throw e;
    }
    if (
      msg.toLowerCase().includes('econnrefused') ||
      msg.toLowerCase().includes('enotfound') ||
      msg.toLowerCase().includes('timeout') ||
      msg.toLowerCase().includes('network')
    ) {
      const e = new Error(msg) as Error & { code: string };
      e.code = 'NETWORK_ERROR';
      throw e;
    }
    throw err;
  }
}
