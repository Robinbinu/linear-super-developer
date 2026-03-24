import { requireApiKey, createLinearClient } from '../linear';
import { readSession, setPendingCommentId, clearActiveIssue } from '../state';
import { validateComment, formatComment, type CompletionComment } from '../validator';

export async function lsdCompleteIssue(issueId: string, comment: CompletionComment) {
  // Validate comment fields first — fail fast before any API calls
  const errors = validateComment(comment);
  if (errors.length > 0) {
    return {
      error: errors.map(e => `${e.field}: ${e.message}`).join('; '),
      code: 'VALIDATION_ERROR' as const,
      fields: errors.map(e => e.field),
    };
  }

  const apiKey = requireApiKey();
  const linear = createLinearClient(apiKey);

  // Verify issue is In Progress in Linear
  const issue = await linear.getIssue(issueId);
  if (issue.state !== 'In Progress') {
    return {
      error: `${issue.identifier} is in "${issue.state}" state — only In Progress issues can be completed.`,
      code: 'STATE_CONFLICT' as const,
    };
  }

  const session = readSession();
  const activeIssue = session?.activeIssue;

  // Idempotency: skip comment post if already done on a previous attempt
  let commentId = activeIssue?.pendingCommentId ?? null;
  if (!commentId) {
    setPendingCommentId(null);  // Step 1: in-flight marker
    const body = formatComment(comment);
    commentId = await linear.postComment(issueId, body);
    setPendingCommentId(commentId);  // Step 2: write actual ID
  }

  // Transition to In Review
  await linear.transitionIssue(issueId, 'In Review');
  clearActiveIssue();

  return {
    issue_id: issueId,
    comment_id: commentId,
    new_state: 'In Review' as const,
    directive: 'Issue complete and moved to In Review. Call lsd_start() to pick the next issue.',
  };
}
