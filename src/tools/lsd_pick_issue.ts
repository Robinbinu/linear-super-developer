import { requireApiKey, createLinearClient } from '../linear';
import { readSession, writeSession } from '../state';
import { selectDirective } from '../directives';

export async function lsdPickIssue(issueId: string) {
  const apiKey = requireApiKey();
  const linear = createLinearClient(apiKey);

  // Check for existing active session issue
  const session = readSession();
  if (!session) {
    return {
      error: 'No session configured. Call lsd_start() first to select a team and project.',
      code: 'SESSION_CONFLICT' as const,
    };
  }
  if (session.activeIssue) {
    return {
      error: `${session.activeIssue.id} is already In Progress in your session. Complete it first or call lsd_start({switch: true}).`,
      code: 'SESSION_CONFLICT' as const,
    };
  }

  // Verify issue exists and is in Todo state in Linear
  let issue;
  try {
    issue = await linear.getIssue(issueId);
  } catch {
    return { error: `Issue ${issueId} not found.`, code: 'NOT_FOUND' as const };
  }

  if (issue.state !== 'Todo') {
    return {
      error: `${issue.identifier} is in "${issue.state}" state — only Todo issues can be picked up.`,
      code: 'STATE_CONFLICT' as const,
    };
  }

  // Transition to In Progress
  await linear.transitionIssue(issueId, 'In Progress');

  // Persist active issue to session (session is non-null, checked above)
  writeSession({
    ...session,
    activeIssue: {
      id: issue.id,
      title: issue.title,
      movedToInProgressAt: new Date().toISOString(),
      pendingCommentId: null,
    },
  });

  return {
    issue: {
      id: issue.id,
      title: issue.title,
      description: issue.description,
      priority: issue.priority,
      labels: issue.labels,
      project: issue.project,
    },
    state: 'In Progress' as const,
    directive: selectDirective(issue),
  };
}
