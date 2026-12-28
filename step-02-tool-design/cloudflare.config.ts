import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.ts" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "learn-mcp-step-02",
		// The day this step was created, in UTC. Cloudflare rejects future dates.
		compatibilityDate: "2026-12-28",
		entrypoint,
		env: {
			// The Workers KV namespace that holds the notes. The code reads it as env.NOTES.
			NOTES: bindings.kv({ id: "9cc5d916006d4359a817160e74d679ca" }),
		},
		observability: {
			enabled: true,
			logs: { enabled: true },
		},
	},
});
