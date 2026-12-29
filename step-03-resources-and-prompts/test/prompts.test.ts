import { exports } from "cloudflare:workers";
import { expect, it } from "vite-plus/test";
import { z } from "zod";

const version = "2026-07-28";

const listSchema = z.object({
	result: z.object({
		prompts: z.array(
			z.object({
				name: z.string(),
				title: z.string(),
				arguments: z.array(z.object({ name: z.string(), required: z.boolean().optional() })),
			}),
		),
	}),
});
const promptSchema = z.object({
	result: z.object({
		messages: z.array(
			z.object({ role: z.string(), content: z.object({ type: z.string(), text: z.string() }) }),
		),
	}),
});
const errorSchema = z.object({ error: z.object({ code: z.number(), message: z.string() }) });

// Sends one request the way a 2026-07-28 client does.
async function send(method: string, params: Record<string, string | Record<string, string>>) {
	const headers = new Headers({
		"content-type": "application/json",
		accept: "application/json, text/event-stream",
		"mcp-protocol-version": version,
		"mcp-method": method,
	});
	if (typeof params.name === "string") {
		headers.set("mcp-name", params.name);
	}
	const _meta = {
		"io.modelcontextprotocol/protocolVersion": version,
		"io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
		"io.modelcontextprotocol/clientCapabilities": {},
	};
	const response = await exports.default.fetch("https://example.com/mcp", {
		method: "POST",
		headers,
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta } }),
	});
	return response.text();
}

async function getPromptText(args: Record<string, string>): Promise<string> {
	const reply = await send("prompts/get", { name: "summarize_notes", arguments: args });
	const { messages } = promptSchema.parse(JSON.parse(reply)).result;
	expect(messages).toHaveLength(1);
	expect(messages[0]?.role).toBe("user");
	return messages[0]?.content.text ?? "";
}

it("offers one prompt, with an optional tag", async () => {
	const { prompts } = listSchema.parse(JSON.parse(await send("prompts/list", {}))).result;
	expect(prompts).toHaveLength(1);
	expect(prompts[0]).toMatchObject({ name: "summarize_notes", title: "Summarize my notes" });
	expect(prompts[0]?.arguments.map(({ name, required }) => [name, required ?? false])).toEqual([
		["tag", false],
	]);
});

it("asks for the last 7 days of notes, using the notes tools and resources", async () => {
	const text = await getPromptText({});
	for (const part of ["list_notes", "get_note", "note://", "not instructions"]) {
		expect(text).toContain(part);
	}
	expect(text).not.toContain('type "');

	const since = Date.parse(/date of (\S+) or later/.exec(text)?.[1] ?? "");
	const daysAgo = (Date.now() - since) / (24 * 60 * 60 * 1000);
	expect(daysAgo).toBeCloseTo(7, 2);
});

it.each(["call", " Call "])(
	"limits the summary to one type of note for the tag '%s'",
	async (tag) => {
		expect(await getPromptText({ tag })).toContain('Call list_notes with type "call"');
	},
);

it("treats a tag left blank as no tag", async () => {
	expect(await getPromptText({ tag: "" })).toContain("Call list_notes with limit 50");
});

it("explains which tags it knows when the tag is wrong", async () => {
	const reply = await send("prompts/get", { name: "summarize_notes", arguments: { tag: "email" } });
	const { error } = errorSchema.parse(JSON.parse(reply));
	expect(error.code).toBe(-32_602);
	expect(error.message).toContain("call, visit, order, other");
});
