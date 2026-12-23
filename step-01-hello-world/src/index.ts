import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { z } from "zod";

// Runs once per request. A fresh server each time means two users' requests
// can never share data.
function createServer(): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-01", version: "1.0.0" });

	server.registerTool(
		"greet",
		{
			title: "Greet a person",
			description:
				"Return a friendly greeting for one person. Use this when the user asks to greet, welcome or say hello to someone by name. Do not use it for questions about the time.",
			inputSchema: z.object({
				name: z
					.string()
					.trim()
					.min(1)
					.max(100)
					.describe("The name of the person to greet, for example Ali"),
			}),
			outputSchema: z.object({ greeting: z.string() }),
			annotations: { readOnlyHint: true, openWorldHint: false },
		},
		({ name }) => {
			const greeting = `Hello, ${name}! Welcome to Stockroom.`;
			return {
				content: [{ type: "text", text: greeting }],
				structuredContent: { greeting },
			};
		},
	);

	server.registerTool(
		"get_time",
		{
			title: "Get the current time",
			description:
				"Return the current date and time in one timezone. Use this when the user asks what time or date it is now, in general or in a particular place. For a place, pass its IANA timezone. Without a timezone it returns UTC.",
			inputSchema: z.object({
				timezone: z
					.string()
					.trim()
					.min(1)
					.max(64)
					.optional()
					.describe("IANA timezone name, for example Asia/Karachi for Lahore. Defaults to UTC."),
			}),
			outputSchema: z.object({
				timezone: z.string(),
				local_time: z.string().describe("The date and time in that timezone, for people to read"),
				utc_time: z.string().describe("The same moment in UTC, in ISO 8601 format"),
			}),
			annotations: { readOnlyHint: true, openWorldHint: false },
		},
		({ timezone = "UTC" }) => {
			const now = new Date();
			let localTime: string;
			try {
				localTime = new Intl.DateTimeFormat("en-GB", {
					dateStyle: "full",
					timeStyle: "long",
					timeZone: timezone,
				}).format(now);
			} catch {
				// Intl throws on an unknown timezone. Say how to fix it, so the model can retry.
				return {
					content: [
						{
							type: "text",
							text: `"${timezone}" is not a timezone I know. Use an IANA name such as Asia/Karachi or Europe/London.`,
						},
					],
					isError: true,
				};
			}
			return {
				content: [{ type: "text", text: `The time in ${timezone} is ${localTime}.` }],
				structuredContent: {
					timezone,
					local_time: localTime,
					utc_time: now.toISOString(),
				},
			};
		},
	);

	return server;
}

// Created once, when the Worker starts. That is safe because the handler holds
// no request data: it only knows how to build a server.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler;
