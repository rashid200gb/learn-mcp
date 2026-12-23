# Step 01 notes: Hello World: A Minimal Remote MCP Server on Cloudflare

Live server: https://learn-mcp-step-01.rashid-fde.workers.dev/mcp
Route: Semester edition
Hours: in class 2 · at home 2 · total 4 (done in parts)

## What I built and how to run it

A remote MCP server for Stockroom, running on Cloudflare Workers as `learn-mcp-step-01`, with two tools:

- `greet`: takes a required `name` (1 to 100 characters) and returns a greeting.
- `get_time`: takes an optional IANA `timezone` (default UTC) and returns the current time there. An unknown timezone returns an error that suggests a valid name, such as `Asia/Karachi`.

The server serves `/mcp` with Cloudflare's stateless `createMcpHandler` and MCP SDK v2 (`@modelcontextprotocol/server` 2.4.0, the version `agents` 0.37.1 asks for). The handler is created once; it builds a fresh `McpServer` for every request, so nothing about one request is kept for the next.

Run these from `step-01-hello-world` (Windows PowerShell):

```powershell
npm install
npm run typecheck      # cf workers types, then tsc
npm test -- --run      # 5 tests in the Workers runtime
npm run dev            # local server at http://localhost:5173/mcp
npx @modelcontextprotocol/inspector@2.20.0 --server-url http://localhost:5173/mcp --transport http
npm run deploy         # needs npx cf auth login first
```

Checked: the 5 tests pass, both tools answer in the MCP Inspector, and `greet` answers on the live URL, in Claude (`claude.png`) and in ChatGPT (`chatgpt.png`). `inspector.png` shows the local test.

## My decisions

- `get_time` defaults to UTC, because the server can't know where a user is. In a chat, the model passes the timezone (for example `Asia/Karachi` for Lahore).
- The test sends 20 concurrent `greet` calls in two styles: the 2026-07-28 style and the older style. With one shared `McpServer`, the 2026-07-28 test still passed, because the calls finished too fast to overlap; the older-style test failed. Both are kept, so the test really catches shared state.
- I turned off the extra traces and Issues monitoring that `cf init` adds, and kept basic logs, to avoid usage charges.
- Package versions are pinned in `package.json` and `package-lock.json`.

## Practice

Practice: 1 B, 2 D, 3 A, 4 C, 5 A, 6 C, 7 B, 8 D, 9 B, 10 C, 11 D, 12 C, 13 A, 14 A, 15 D

## Reflection

- What I learned: how to add my own server as a custom connector in both Claude and ChatGPT, and use its two tools, `greet` (greeting Ali) and `get_time`, for the bootcamp's client Stockroom through https://learn-mcp-step-01.rashid-fde.workers.dev/mcp.
- What was hard, and how I got past it: on the first try, getting the Cloudflare MCP connection working was a little difficult. I got past it by working step by step: running commands from the right folder, keeping my existing workers.dev subdomain, and finding my connector under its real name.
- What I will learn next on my own: how to connect my office database and portals to Claude, for easy access and to get daily work done.
