import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { lsdStart } from './tools/lsd_start';
import { lsdPickIssue } from './tools/lsd_pick_issue';
import { lsdCompleteIssue } from './tools/lsd_complete_issue';
import { lsdAbandon } from './tools/lsd_abandon';
import { lsdStatus } from './tools/lsd_status';

const server = new Server(
  { name: 'linear-super-developer', version: '1.0.0' },
  { capabilities: { tools: {} } }
);

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'lsd_start',
      description: 'Start or resume a Linear development session. Fetches Todo issues grouped by priority. If an issue is already In Progress, returns it for resumption.',
      inputSchema: {
        type: 'object',
        properties: {
          switch: { type: 'boolean', description: 'If true, show picker even if an issue is active', default: false },
          teamId: { type: 'string', description: 'Linear team ID (only needed if multiple teams)' },
          projectId: { type: 'string', description: 'Linear project ID (only needed if multiple projects)' },
        },
      },
    },
    {
      name: 'lsd_pick_issue',
      description: 'Pick a Todo issue and move it to In Progress. Returns a superpowers skill directive.',
      inputSchema: {
        type: 'object',
        properties: { issue_id: { type: 'string', description: 'Linear issue ID (e.g. AIC-17)' } },
        required: ['issue_id'],
      },
    },
    {
      name: 'lsd_complete_issue',
      description: 'Post a structured completion comment and move the issue to In Review. Validates all required fields before posting.',
      inputSchema: {
        type: 'object',
        properties: {
          issue_id: { type: 'string' },
          comment: {
            type: 'object',
            properties: {
              summary: { type: 'string', description: 'Min 50 chars. What was done and why.' },
              files_changed: { type: 'array', items: { type: 'string' }, description: 'Min 1 entry' },
              commits: { type: 'array', items: { type: 'string' }, description: 'Min 1 commit SHA or message' },
              verification: { type: 'string', description: 'Min 30 chars. How correctness was verified.' },
              notes: { type: 'string', description: 'Optional. Edge cases, follow-ups, constraints.' },
            },
            required: ['summary', 'files_changed', 'commits', 'verification'],
          },
        },
        required: ['issue_id', 'comment'],
      },
    },
    {
      name: 'lsd_abandon',
      description: 'Return an In Progress issue to Todo without completing it. Posts a reason comment.',
      inputSchema: {
        type: 'object',
        properties: {
          issue_id: { type: 'string' },
          reason: { type: 'string', description: 'Min 20 chars. Why the issue is being deferred.' },
        },
        required: ['issue_id', 'reason'],
      },
    },
    {
      name: 'lsd_status',
      description: 'Show current session: active issue (if any), team/project context.',
      inputSchema: { type: 'object', properties: {} },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  let result: unknown;
  try {
    const a = (args ?? {}) as any;
    switch (name) {
      case 'lsd_start':
        result = await lsdStart(a);
        break;
      case 'lsd_pick_issue':
        result = await lsdPickIssue(a.issue_id);
        break;
      case 'lsd_complete_issue':
        result = await lsdCompleteIssue(a.issue_id, a.comment);
        break;
      case 'lsd_abandon':
        result = await lsdAbandon(a.issue_id, a.reason);
        break;
      case 'lsd_status':
        result = await lsdStatus();
        break;
      default:
        result = { error: `Unknown tool: ${name}`, code: 'UNKNOWN' };
    }
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    const errWithCode = err as { code?: string; retryAfterMs?: number };
    let code = errWithCode.code ?? 'UNKNOWN';
    if (!code || code === 'UNKNOWN') {
      if (
        message.includes('LINEAR_API_KEY') ||
        message.includes('401') ||
        message.toLowerCase().includes('unauthorized')
      ) {
        code = 'AUTH_FAILED';
      }
    }
    result = {
      error: message,
      code,
      ...(errWithCode.retryAfterMs ? { retryAfterMs: errWithCode.retryAfterMs } : {}),
    };
  }

  return {
    content: [{ type: 'text', text: JSON.stringify(result, null, 2) }],
  };
});

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('linear-super-developer MCP server running');
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
