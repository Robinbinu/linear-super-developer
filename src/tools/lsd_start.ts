import { requireApiKey, createLinearClient, type IssueData } from '../linear';
import { readSession, writeSession, formatElapsed } from '../state';

interface GroupedIssues {
  urgent: IssueData[];
  high: IssueData[];
  medium: IssueData[];
  low: IssueData[];
}

function groupByPriority(issues: IssueData[]): GroupedIssues {
  return {
    urgent: issues.filter(i => i.priority === 'urgent'),
    high: issues.filter(i => i.priority === 'high'),
    medium: issues.filter(i => i.priority === 'medium'),
    low: issues.filter(i => i.priority === 'low' || i.priority === 'none'),
  };
}

export async function lsdStart(args: { switch?: boolean; teamId?: string; projectId?: string }) {
  const apiKey = requireApiKey();
  const linear = createLinearClient(apiKey);
  const session = readSession();

  // Resume path: active issue in session, switch not requested
  if (!args.switch && session?.activeIssue) {
    try {
      const issue = await linear.getIssue(session.activeIssue.id);
      if (issue.state === 'In Progress') {
        return {
          context: { team: session.team.name, project: session.project.name },
          activeIssue: {
            id: session.activeIssue.id,
            title: session.activeIssue.title,
            movedToInProgressAt: session.activeIssue.movedToInProgressAt,
            elapsed: formatElapsed(session.activeIssue.movedToInProgressAt),
          },
          directive: `Resume ${session.activeIssue.id} or call lsd_start({switch: true}) to pick a different issue.`,
        };
      }
    } catch {
      // Issue not found — treat as stale
    }
    // Stale session — clear and proceed
    writeSession({ ...session, activeIssue: null });
  }

  // Resolve team
  const teams = await linear.getTeams();
  if (teams.length === 0) return { error: 'No teams found for this API key.', code: 'NOT_FOUND' };

  let teamId = args.teamId ?? session?.team.id;
  let teamName = session?.team.name ?? '';

  if (!teamId) {
    if (teams.length === 1) {
      teamId = teams[0].id;
      teamName = teams[0].name;
    } else {
      return {
        teams,
        directive: 'Multiple teams found. Call lsd_start({teamId: "<id>"}) to select one.',
      };
    }
  } else {
    const resolvedTeam = teams.find(t => t.id === teamId);
    if (!resolvedTeam) return { error: `Team "${teamId}" not found.`, code: 'NOT_FOUND' as const };
    teamName = resolvedTeam.name;
  }

  // Resolve project
  const projects = await linear.getProjects(teamId);
  let projectId = args.projectId ?? session?.project.id;
  let projectName = session?.project.name ?? '';

  if (!projectId) {
    if (projects.length === 1) {
      projectId = projects[0].id;
      projectName = projects[0].name;
    } else {
      return {
        context: { team: teamName },
        projects,
        directive: 'Multiple projects found. Call lsd_start({teamId: "<id>", projectId: "<id>"}) to select one.',
      };
    }
  } else {
    const resolvedProject = projects.find(p => p.id === projectId);
    if (!resolvedProject) return { error: `Project "${projectId}" not found.`, code: 'NOT_FOUND' as const };
    projectName = resolvedProject.name;
  }

  // Persist resolved context
  const updatedSession = {
    team: { id: teamId, name: teamName },
    project: { id: projectId, name: projectName },
    activeIssue: session?.activeIssue ?? null,
  };
  writeSession(updatedSession);

  // Orphan detection: In Progress issues not in session
  const inProgress = await linear.getInProgressIssuesForMe(projectId);
  if (inProgress.length > 0) {
    const orphan = inProgress[0];
    return {
      context: { team: teamName, project: projectName },
      orphanedIssue: orphan,
      directive: `Found ${orphan.identifier} already In Progress in Linear (no local session). Call lsd_pick_issue("${orphan.id}") to adopt it, or lsd_abandon("${orphan.id}", reason) to return it to Todo.`,
    };
  }

  // Show picker
  const todoIssues = await linear.getTodoIssues(projectId);
  return {
    context: { team: teamName, project: projectName },
    issues: groupByPriority(todoIssues),
    todoCount: todoIssues.length,
    directive: todoIssues.length === 0
      ? 'No Todo issues found in this project.'
      : 'Select an issue and call lsd_pick_issue(issue_id) to begin.',
  };
}
