import type { IssueData } from './linear';

export function selectDirective(issue: IssueData): string {
  const labels = issue.labels.map(l => l.toLowerCase());
  const descLen = (issue.description ?? '').length;

  // Row 1: Urgent — always overrides label routing
  if (issue.priority === 'urgent') {
    return 'Urgent issue. REQUIRED: Invoke superpowers:systematic-debugging before any code. Establish root cause first. Do NOT write code before invoking the skill.';
  }

  // Row 2: Bug
  if (labels.some(l => l.includes('bug'))) {
    return 'Bug issue. REQUIRED: Invoke superpowers:systematic-debugging before writing any code. Identify root cause first. Do NOT write code before invoking the skill.';
  }

  // Row 3: Feature
  if (labels.some(l => l.includes('feature'))) {
    return 'New feature. REQUIRED: Invoke superpowers:brainstorming first to design the solution, then superpowers:writing-plans before writing any code. Do NOT write code before invoking both skills.';
  }

  // Row 4: Multi-step improvement
  if (labels.some(l => l.includes('improvement')) && descLen > 300) {
    return 'Multi-step improvement. REQUIRED: Invoke superpowers:subagent-driven-development. Do NOT write code before invoking the skill.';
  }

  // Row 5: Focused improvement
  if (labels.some(l => l.includes('improvement')) && descLen <= 300) {
    return 'Focused improvement. REQUIRED: Invoke superpowers:test-driven-development. Write the failing test first, then implement.';
  }

  // Row 6: Default
  return 'REQUIRED: Invoke superpowers:test-driven-development before writing any code. Write the failing test first, then implement the minimal code to make it pass.';
}
