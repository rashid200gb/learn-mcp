import { env } from "cloudflare:workers";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { registerNotePrompts } from "./prompts.ts";
import { registerNoteResources } from "./resources.ts";
import { registerNoteTools } from "./tools.ts";

// Runs once per request. A fresh server each time means two users' requests
// can never share data. The notes themselves live in Workers KV.
function createServer(): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-03", version: "1.0.0" });
	registerNoteTools(server, env.NOTES, announceNoteChange);
	registerNoteResources(server, env.NOTES);
	registerNotePrompts(server);
	return server;
}

// Created once, when the Worker starts. That is safe because the handler holds
// no request data: it only knows how to build a server.
const handler = createMcpHandler(createServer, { route: "/mcp" });

// Tells apps that the list of note resources has changed. It reaches only apps
// with an open subscriptions/listen stream on this same handler, so on this copy
// of the Worker. Other apps see the change the next time they ask for the list.
function announceNoteChange(): void {
	handler.notify.resourcesChanged();
}

export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;
