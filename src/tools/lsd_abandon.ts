import { requireApiKey, createLinearClient } from '../linear';
import { readSession, clearActiveIssue } from '../state';

export async function lsdAbandon(issueId: string, reason: string) {
  if (!reason || reason.trim().length < 20) {
    return {
      error: `Reason is too short (${reason.trim().length} chars). Min 20 chars required.`,
      code: 'VALIDATION_ERROR' as const,
    };
  }

  const apiKey = requireApiKey();
  const linear = createLinearClient(apiKey);
  const session = readSession();

  const sessionIssueId = session?.activeIssue?.id;
  let issueFromOrphanCheck: { id: string; state: string; identifier: string } | null = null;

  if (sessionIssueId !== issueId) {
    // Note: orphan check requires a project ID from session. If session is absent or has no
    // project, the orphan path cannot run — SESSION_CONFLICT is returned. Users in this state
    // should call lsd_start() to establish a session before abandoning.
    const inProgress = session?.project
      ? await linear.getInProgressIssuesForMe(session.project.id)
      : [];
    const orphan = inProgress.find((i: { id: string }) => i.id === issueId);
    if (!orphan) {
      return {
        error: `${issueId} is not your active session issue${sessionIssueId ? ` (active: ${sessionIssueId})` : ''}. Cannot abandon.`,
        code: 'SESSION_CONFLICT' as const,
      };
    }
    issueFromOrphanCheck = orphan;
  }

  // Verify Linear state — reuse orphan data to avoid a redundant API call
  const issue = issueFromOrphanCheck ?? await linear.getIssue(issueId);
  if (issue.state !== 'In Progress') {
    return {
      error: `${issue.identifier} is in "${issue.state}" state — only In Progress issues can be abandoned.`,
      code: 'STATE_CONFLICT' as const,
    };
  }

  // Post reason comment and move back to Todo
  await linear.postComment(issueId, `## Abandoned\n\n${reason}`);
  await linear.transitionIssue(issueId, 'Todo');

  // Only clear session if the abandoned issue is the session's active issue
  if (sessionIssueId === issueId) {
    clearActiveIssue();
  }

  return {
    issue_id: issueId,
    new_state: 'Todo' as const,
    directive: 'Issue returned to Todo. Call lsd_start() to pick a new issue.',
  };
}
