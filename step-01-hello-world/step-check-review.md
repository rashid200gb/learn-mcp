# Check of step-01-hello-world before commit

Checked on 23 December 2026 with the work-checker skill. Pass and fail come from the code's report, [`step-check.md`](step-check.md) (no AI in it, saved unedited). The leads in part 2 are Claude's reading: check each quote yourself before you act on it.

**Where it ran:** the project thread, in a Linux shell on the connected folder, without `--run` (this folder's `node_modules` was installed for Windows, so the typecheck and tests can't run here) and without `--live` (this shell can't reach workers.dev). You ran the typecheck and the tests on Windows on 19 December: `Tests  5 passed (5)`.

## 1. What the code found

1 exception:

- [ ] **"no package-lock.json committed: pin versions"**. Likely because nothing in the step is committed yet: `package-lock.json` is in the folder, only not committed. Check that it is ticked in GitHub Desktop when you commit (`package-lock.json`).

## 2. Claude's review: leads to check yourself

- [ ] **Fork synced with the bootcamp repo.** Can't tell from the files: check **Sync fork** on GitHub before you push.
- [ ] **All code in `step-01-hello-world/` and pushed.** Evidence found for the files (`src/index.ts`, `test/index.test.ts`, config files); not pushed yet.
- [ ] **No secrets committed.** Evidence found: the code's Secrets check says "yes". This step has no secrets, so no `.dev.vars.example` is needed.
- [ ] **Deployed, and the `/mcp` URL works.** Evidence found outside the files: Claude called `greet` on `https://learn-mcp-step-01.rashid-fde.workers.dev/mcp` through your connector on 23 December and got "Hello, Ali! Welcome to Stockroom."
- [ ] **Works in Claude.** Evidence found: `claude.png` shows "Used Rashid-fde MCP: Greet a person".
- [ ] **Works in ChatGPT.** Evidence found: `chatgpt.png` shows the prompt naming the "greet" tool and the reply "Hello, Ali!".
- [ ] **Screenshots committed as `claude.png` and `chatgpt.png`.** Evidence found: both files exist; `inspector.png` is an extra.
- [ ] **NOTES.md starts with the live URL.** Evidence found: "Live server: https://learn-mcp-step-01.rashid-fde.workers.dev/mcp" (`NOTES.md`, line 3).
- [ ] **Reflection.** Evidence found, but see the lead below.
- [ ] **Tagged `step-01-done` and pushed.** Not yet.
- [ ] **Submitted through the form.** Can't tell from the files.

Other leads:

- [ ] **Parts of NOTES.md are in Claude's words.** The step asks for your own words. "My decisions" (`NOTES.md`, line 29 on) was drafted by Claude, and the second reflection line adds a "how I got past it" part that Claude wrote from this chat: "I got past it by working step by step" (`NOTES.md`, line 43). Check: reword both so they say what you think, or keep them only if they are true for you.
- [ ] **The 20-caller test in the 2026-07-28 style doesn't catch a shared server on its own.** "gives 20 concurrent $style callers their own greeting" (`test/index.test.ts`, line 69). Claude found that only the older-style run fails when the server is shared; NOTES.md says so. Check that you understand why before your defence.
- [ ] **Tool descriptions and annotations.** Both tools say when to use them and carry `readOnlyHint: true` (`src/index.ts`, lines 25 and 56). No vague description found.

## 3. Not checked

The typecheck and tests in this run (passed on your PC on 19 December), the live URL by the code half (this shell has no route to workers.dev), the form submission and the fork sync.

## 4. Your decisions

- [ ] Whether to keep or reword Claude's draft in "My decisions" and the reflection's second line (`NOTES.md`).
- [ ] Whether to commit `inspector.png` as extra evidence.
