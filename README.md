# linear-super-developer

MCP server plugin for structured Linear ticket-driven development.

## What it does

Enforces `Todo → In Progress → In Review` workflow with code-level guardrails:
- No skipping status transitions
- Completion comments validated before posting
- Every task routes through the appropriate superpowers skill

## Tools

| Tool | Purpose |
|------|---------|
| `lsd_start` | Fetch Todo issues grouped by priority, or resume active issue |
| `lsd_pick_issue` | Claim a Todo issue → In Progress + receive superpowers directive |
| `lsd_complete_issue` | Post structured comment → In Review |
| `lsd_abandon` | Return In Progress issue to Todo with reason |
| `lsd_status` | Show current session state |

## Installation

1. Clone and build:
```bash
git clone <repo> ~/linear-super-developer
cd ~/linear-super-developer && npm install && npm run build
```

2. Set your Linear API key in `~/.zshrc`:
```bash
export LINEAR_API_KEY=lin_api_xxxxx
```

3. Add to `~/.claude/settings.json`:
```json
{
  "mcpServers": {
    "linear-super-developer": {
      "command": "node",
      "args": ["/Users/yourname/linear-super-developer/dist/server.js"]
    }
  }
}
```

4. Restart Claude Code. Tools `lsd_start`, `lsd_pick_issue`, `lsd_complete_issue`, `lsd_abandon`, `lsd_status` are available globally.

## Session state

Stored at `~/.config/linear-super-developer/session.json`. Never committed.
