import { selectDirective } from '../src/directives';
import type { IssueData } from '../src/linear';

function issue(overrides: Partial<IssueData> = {}): IssueData {
  return {
    id: 'AIC-1', identifier: 'AIC-1', title: 'Test', description: 'short',
    priority: 'medium', labels: [], state: 'Todo', project: 'V0',
    ...overrides,
  };
}

test('urgent priority always routes to systematic-debugging regardless of label', () => {
  const directive = selectDirective(issue({ priority: 'urgent', labels: ['Feature'] }));
  expect(directive).toContain('superpowers:systematic-debugging');
});

test('bug label routes to systematic-debugging', () => {
  const directive = selectDirective(issue({ labels: ['Bug'] }));
  expect(directive).toContain('superpowers:systematic-debugging');
});

test('feature label routes to brainstorming and writing-plans', () => {
  const directive = selectDirective(issue({ labels: ['Feature'] }));
  expect(directive).toContain('superpowers:brainstorming');
  expect(directive).toContain('superpowers:writing-plans');
});

test('improvement with long description routes to subagent-driven-development', () => {
  const longDesc = 'a'.repeat(301);
  const directive = selectDirective(issue({ labels: ['Improvement'], description: longDesc }));
  expect(directive).toContain('superpowers:subagent-driven-development');
});

test('improvement with short description routes to test-driven-development', () => {
  const directive = selectDirective(issue({ labels: ['Improvement'], description: 'short' }));
  expect(directive).toContain('superpowers:test-driven-development');
});

test('default (no matching label) routes to test-driven-development', () => {
  const directive = selectDirective(issue({ labels: [] }));
  expect(directive).toContain('superpowers:test-driven-development');
});

test('label matching is case-insensitive', () => {
  const directive = selectDirective(issue({ labels: ['bug'] }));
  expect(directive).toContain('superpowers:systematic-debugging');
});

test('improvement with description exactly 300 chars routes to test-driven-development', () => {
  const directive = selectDirective(issue({ labels: ['Improvement'], description: 'a'.repeat(300) }));
  expect(directive).toContain('superpowers:test-driven-development');
});

test('label case-insensitive matching works with uppercase BUG', () => {
  const directive = selectDirective(issue({ labels: ['BUG'] }));
  expect(directive).toContain('superpowers:systematic-debugging');
});
