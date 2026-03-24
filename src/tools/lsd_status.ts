import { readSession, formatElapsed } from '../state';

export async function lsdStatus() {
  const session = readSession();

  if (!session) {
    return {
      context: null,
      activeIssue: null,
      todoCount: null,
      directive: 'No session configured. Call lsd_start() to begin.',
    };
  }

  const activeIssue = session.activeIssue
    ? {
        id: session.activeIssue.id,
        title: session.activeIssue.title,
        movedToInProgressAt: session.activeIssue.movedToInProgressAt,
        elapsed: formatElapsed(session.activeIssue.movedToInProgressAt),
      }
    : null;

  return {
    context: { team: session.team.name, project: session.project.name },
    activeIssue,
    todoCount: null, // populated by lsd_start; status shows cached context only
  };
}
