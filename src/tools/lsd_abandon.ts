import { requireApiKey, createLinearClient } from '../linear';
import { readSession, clearActiveIssue } from '../state';

export async function lsdAbandon(issueId: string, reason: string) {
  if (!reason || reason.trim().length < 20) {
    return {
      error: `Reason is too short (${reason?.trim().length ?? 0} chars). Min 20 chars required.`,
      code: 'VALIDATION_ERROR' as const,
    };
  }

  const apiKey = requireApiKey();
  const linear = createLinearClient(apiKey);
  const session = readSession();

  // Verify ownership: issue must match session active issue
  const sessionIssueId = session?.activeIssue?.id;
  if (sessionIssueId !== issueId) {
    // Also check Linear for orphaned In Progress issues for this user
    const inProgress = session?.project
      ? await linear.getInProgressIssuesForMe(session.project.id)
      : [];
    const isOrphan = inProgress.some((i: { id: string }) => i.id === issueId);
    if (!isOrphan) {
      return {
        error: `${issueId} is not your active session issue${sessionIssueId ? ` (active: ${sessionIssueId})` : ''}. Cannot abandon.`,
        code: 'SESSION_CONFLICT' as const,
      };
    }
  }

  // Verify Linear state
  const issue = await linear.getIssue(issueId);
  if (issue.state !== 'In Progress') {
    return {
      error: `${issue.identifier} is in "${issue.state}" state — only In Progress issues can be abandoned.`,
      code: 'STATE_CONFLICT' as const,
    };
  }

  // Post reason comment and move back to Todo
  await linear.postComment(issueId, `## Abandoned\n\n${reason}`);
  await linear.transitionIssue(issueId, 'Todo');
  clearActiveIssue();

  return {
    issue_id: issueId,
    new_state: 'Todo' as const,
    directive: 'Issue returned to Todo. Call lsd_start() to pick a new issue.',
  };
}
