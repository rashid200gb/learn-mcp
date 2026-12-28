import { env } from "cloudflare:workers";
import { McpServer } from "@modelcontextprotocol/server";
import { createMcpHandler } from "agents/mcp/server";
import { registerNoteTools } from "./tools.ts";

// Runs once per request. A fresh server each time means two users' requests
// can never share data. The notes themselves live in Workers KV.
function createServer(): McpServer {
	const server = new McpServer({ name: "learn-mcp-step-02", version: "1.0.0" });
	registerNoteTools(server, env.NOTES);
	return server;
}

// Created once, when the Worker starts. That is safe because the handler holds
// no request data: it only knows how to build a server.
const handler = createMcpHandler(createServer, { route: "/mcp" });

export default {
	fetch(request, env, ctx) {
		return handler(request, env, ctx);
	},
} satisfies ExportedHandler<Env>;
