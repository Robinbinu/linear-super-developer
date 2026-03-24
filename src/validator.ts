export interface CompletionComment {
  summary: string;
  files_changed: string[];
  commits: string[];
  verification: string;
  notes?: string;
}

export function validateComment(c: CompletionComment): string[] {
  const errors: string[] = [];

  if (!c.summary || c.summary.trim().length < 50) {
    errors.push(`summary: required, min 50 chars (got ${c.summary?.trim().length ?? 0})`);
  }
  if (!c.files_changed || c.files_changed.filter(f => f.trim()).length === 0) {
    errors.push('files_changed: at least 1 entry required');
  }
  if (!c.commits || c.commits.filter(cm => cm.trim()).length === 0) {
    errors.push('commits: at least 1 entry required');
  }
  if (!c.verification || c.verification.trim().length < 30) {
    errors.push(`verification: required, min 30 chars (got ${c.verification?.trim().length ?? 0})`);
  }

  return errors;
}

export function formatComment(c: CompletionComment): string {
  const lines: string[] = [
    '## What was done',
    c.summary,
    '',
    '## Files changed',
    ...c.files_changed.map(f => `- ${f}`),
    '',
    '## Commits',
    ...c.commits.map(cm => `- ${cm}`),
    '',
    '## Verification',
    c.verification,
  ];

  if (c.notes && c.notes.trim()) {
    lines.push('', '## Notes', c.notes);
  }

  return lines.join('\n');
}
