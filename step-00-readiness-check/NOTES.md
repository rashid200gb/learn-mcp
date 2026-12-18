| 1. Git and GitHub | Yes | Not needed | # Step 00: Readiness check notes

Reading TypeScript | Yes, with practice | Extra practice questions with Claude
Name: Rashid Mahmood Sajid
Date: 18 December 2026

## Tool versions

| Tool | Version | OK? |
| --- | --- | --- |
| Node.js | v24.11.1 | Yes (24 or later needed) |
| npm | 11.18.0 | Yes |
| Git | 2.56.0.windows.3 | Yes |
| Wrangler | 4.176.0 | Yes |

## The seven checks

| Check | Passed? | What I read |
| --- | --- | --- |
| 1. Git and GitHub | In progress: fork cloned; commit, tag and push still to do | Nothing yet |
| 2. The terminal | Yes | Not needed |
| 3. Reading TypeScript | Not taken yet (skipped for now) | To read: 13.6, 14.4, 14.5, 14.8 |
| 4. HTTP, JSON and APIs | Yes, on the second try | Claude's summary of 14.7, "Where does the key go?" |
| 5. SQL basics | Yes | Not needed |
| 6. Keeping secrets safe | Yes, on the second try | Claude's explanation of `wrangler secret put` in our chat |
| 7. Working with Claude in a Claude project | In progress: folder and instructions set up, `build-mcp-server` answered "remote server over HTTP"; still to do: add my GitHub fork to the project, install the plugin, compare Claude's access with my settings | Nothing yet |

## Gaps to close before Step 01

- [ ] Take check 3 (reading TypeScript)
- [x] Say who sends the `Authorization: Bearer` header (the client program) and what it contains (a key or token)
- [x] Say where a secret is kept in production (Cloudflare's secret store, set with `wrangler secret put`)
- [ ] Install the `mcp-server-dev` plugin, add my GitHub fork to the project, and compare Claude's access with my settings
- [ ] Commit, tag `step-00-done` and push in GitHub Desktop
