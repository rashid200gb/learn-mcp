// A BAD EXAMPLE, ON PURPOSE. The live server never imports this file.
// It does the same job as create_note in src/tools.ts, with the design mistakes
// that make a model call a tool wrongly. See ../tool-design-comparison.md.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";

export function registerBadTool(server: McpServer, kv: KVNamespace): void {
	server.registerTool(
		// Mistake 1: a vague name. Process what?
		"process_data",
		{
			// Mistake 2: no title and no description, so nothing says when to use it.
			// Mistake 3: loose input. Nothing is required, limited or explained.
			inputSchema: z.object({
				data: z.string().optional(),
				type: z.string().optional(),
				info: z.string().optional(),
			}),
			// Mistake 4: no annotations, so the AI app can't tell what the tool may do.
		},
		async (input) => {
			// Mistake 5: a second save in the same millisecond overwrites the first.
			await kv.put(`bad:${Date.now()}`, JSON.stringify(input));
			// Mistake 6: the reply has no ID, so the model can't open or delete the note.
			return { content: [{ type: "text", text: "ok" }] };
		},
	);
}
