import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-03",
		// The day this step was created, in UTC. Cloudflare rejects future dates.
		compatibilityDate: "2026-12-29",
		entrypoint,
		env: {
			// The Workers KV namespace that holds the notes. The code reads it as env.NOTES.
			NOTES: bindings.kv({ id: "6d94a10c2ccb4e519000c5d55b20c5ac" }),
		},
		observability: {
			enabled: true,
			logs: { enabled: true },
		},
	},
});
