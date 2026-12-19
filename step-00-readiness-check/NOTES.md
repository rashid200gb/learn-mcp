# Step 00: Readiness check notes

Name: Rashid Mahmood Sajid
Date: 18 December 2026

Route: Semester edition

Hours: in class 2 · at home 2 to 3 · total 4 to 5 (done in parts, around my job and other daily activities)

## Tool versions

| Tool | Version | OK? |
| --- | --- | --- |
| Node.js | v24.24.0 | Yes (24.22.1 or later needed) |
| npm | 11.18.0 | Yes |
| Git | 2.56.0.windows.3 | Yes |
| Wrangler | 4.176.0 | Yes |
| Cloudflare CLI (`cf`) | 1.2.0 | Yes |

## The seven checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | Yes | Not needed |
| 2. The terminal | Yes | Not needed |
| 3. Reading TypeScript | Yes, with practice | Extra practice questions with Claude |
| 4. HTTP, JSON and APIs | Yes, on the second try | Claude's summary of 14.7, "Where does the key go?" |
| 5. SQL basics | Yes | Not needed |
| 6. Keeping secrets safe | Yes, on the second try | Claude's explanation of `wrangler secret put` in our chat |
| 7. Working with Claude in a Claude project | Yes | Not needed. Skills installed, and Claude's list of folders and connectors matched my settings |

## Gaps to close before Step 01

- [x] Take check 3 (reading TypeScript)
- [x] Say who sends the `Authorization: Bearer` header (the client program) and what it contains (a key or token)
- [x] Say where a secret is kept in production (Cloudflare's secret store, set with `wrangler secret put`)
- [x] Add my GitHub fork to the project
- [x] Install the `mcp-server-dev` plugin
- [x] Compare Claude's access with my settings
- [x] Run the skill self-tests from my fork's `skills/` folder: work-checker 38 of 38, practice-questions 29 of 29
- [x] Upload the work-checker and practice-questions skills to my Claude account
- [x] Update Node.js to 24.22.1 or later, and check `npx cf --version`
- [x] Commit, tag `step-00-done` and push in GitHub Desktop
- [x] Write the three-line reflection below

## Reflection

- What I learned: how to check and update the Node version installed, and how to add skills and connectors from my local device
- What was hard, and how I got past it: understanding the HTTP request and response (method, URL, headers, status code, body)
- What I will learn next on my own: more about MCP connectivity, for working in the bootcamp
