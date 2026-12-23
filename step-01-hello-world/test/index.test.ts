import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";
import { z } from "zod";

// The part of a tools/call reply that these tests read.
const replySchema = z.object({
	id: z.number(),
	result: z.object({
		isError: z.boolean().optional(),
		content: z.array(z.object({ text: z.string() })),
		structuredContent: z.record(z.string(), z.string()).optional(),
	}),
});

const url = "https://example.com/mcp";
const baseHeaders = {
	"content-type": "application/json",
	accept: "application/json, text/event-stream",
};

// Sends one tools/call request the way a 2026-07-28 client does.
async function callTool(id: number, name: string, args: Record<string, string>) {
	const response = await exports.default.fetch(url, {
		method: "POST",
		headers: {
			...baseHeaders,
			"mcp-protocol-version": "2026-07-28",
			"mcp-method": "tools/call",
			"mcp-name": name,
		},
		body: JSON.stringify({
			jsonrpc: "2.0",
			id,
			method: "tools/call",
			params: {
				name,
				arguments: args,
				// There is no handshake, so every request says who is calling.
				_meta: {
					"io.modelcontextprotocol/protocolVersion": "2026-07-28",
					"io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
					"io.modelcontextprotocol/clientCapabilities": {},
				},
			},
		}),
	});
	expect(response.status).toBe(200);
	return replySchema.parse(await response.json());
}

// Sends the same call the way an older client does. The reply is an event
// stream, so these requests stay open long enough to overlap.
async function callToolOldStyle(id: number, name: string, args: Record<string, string>) {
	const response = await exports.default.fetch(url, {
		method: "POST",
		headers: baseHeaders,
		body: JSON.stringify({
			jsonrpc: "2.0",
			id,
			method: "tools/call",
			params: { name, arguments: args },
		}),
	});
	expect(response.status).toBe(200);
	const data = (await response.text()).split("\n").find((line) => line.startsWith("data: "));
	return replySchema.parse(JSON.parse(data?.slice("data: ".length) ?? "null"));
}

it.each([
	{ style: "2026-07-28", call: callTool },
	{ style: "older", call: callToolOldStyle },
])("gives 20 concurrent $style callers their own greeting", async ({ call }) => {
	const callers = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, name: `Customer-${i + 1}` }));

	// Promise.all sends every request before waiting for any reply.
	const replies = await Promise.all(callers.map(({ id, name }) => call(id, "greet", { name })));

	const received = replies.map(({ id, result }) => ({
		id,
		greeting: result.structuredContent?.greeting,
	}));
	const expected = callers.map(({ id, name }) => ({
		id,
		greeting: `Hello, ${name}! Welcome to Stockroom.`,
	}));
	expect(received).toEqual(expected);
});

it("rejects a blank name", async () => {
	const { result } = await callTool(1, "greet", { name: "  " });
	expect(result.isError).toBe(true);
});

it("returns the time in the timezone asked for", async () => {
	const { result } = await callTool(1, "get_time", { timezone: "Asia/Karachi" });
	expect(result.structuredContent?.timezone).toBe("Asia/Karachi");
	expect(result.structuredContent?.local_time).toContain("GMT+5");
});

it("explains how to fix an unknown timezone", async () => {
	const { result } = await callTool(1, "get_time", { timezone: "Lahore" });
	expect(result.isError).toBe(true);
	expect(result.content[0]?.text).toContain("Asia/Karachi");
});
