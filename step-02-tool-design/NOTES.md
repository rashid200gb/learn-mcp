# Step 02 notes: Designing Good Tools

Live server: https://learn-mcp-step-02.rashid-fde.workers.dev/mcp
Route: Semester edition
Hours: in class 2 · at home 8 · total 10 (home hours done in parts)

## What I built and how to run it

I built and deployed a Stockroom Notes MCP server using Cloudflare Workers, connected it to Claude and ChatGPT, and tested note creation.

I successfully deployed and tested my Stockroom Notes MCP server with Claude and ChatGPT, gaining practical experience in MCP tool design, persistent storage, and AI integration.

Run these from `step-02-tool-design` (Windows PowerShell):

```powershell
npm install
npm run typecheck
npm test -- --run
npm run dev
npm run deploy
```

## My decisions

- I used Cloudflare KV instead of memory to store notes permanently, so they remain available after the server restarts.
- I selected no authentication because this step does not require sign-in.

## Practice

Practice: 1 D, 2 C, 3 C, 4 D, 5 C, 6 B, 7 B, 8 B, 9 A, 10 B, 11 D, 12 A, 13 D, 14 A, 15 B

## Reflection

- What I learned: I learnt how to deploy an MCP server, connect it to AI clients, and use four tools: `list_notes`, `get_note`, `create_note`, and `delete_note`.
- What was hard, and how I got past it: Connecting and testing the MCP server in both Claude and ChatGPT was challenging. I followed the configuration steps, checked the available tools, and verified note creation.
- What I will learn next on my own: I will explore MCP authentication, tool security, error handling, and advanced database integration.
