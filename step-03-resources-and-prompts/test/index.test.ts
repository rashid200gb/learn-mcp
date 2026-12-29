import { env, exports } from "cloudflare:workers";
import { expect, it, vi } from "vite-plus/test";
import { z } from "zod";

// The part of a tools/call reply that these tests read.
const replySchema = z.object({
	id: z.number(),
	result: z.object({
		isError: z.boolean().optional(),
		content: z.array(z.object({ text: z.string() })),
		structuredContent: z.record(z.string(), z.json()).optional(),
	}),
});

// The part of a tools/list reply that these tests read.
const toolListSchema = z.object({
	result: z.object({
		tools: z.array(
			z.object({
				name: z.string(),
				annotations: z.object({
					readOnlyHint: z.boolean(),
					destructiveHint: z.boolean().optional(),
				}),
			}),
		),
	}),
});

const url = "https://example.com/mcp";
const baseHeaders = {
	"content-type": "application/json",
	accept: "application/json, text/event-stream",
};

// Sends one tools/call request the way a 2026-07-28 client does.
async function callTool(
	id: number,
	name: string,
	args: Record<string, string | number | undefined>,
) {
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
async function callToolOldStyle(
	id: number,
	name: string,
	args: Record<string, string | number | undefined>,
) {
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

// create_note puts the new note's ID in its reply.
function readId(text: string | undefined): string {
	return text?.match(/\d{13}-[0-9a-f]{8}/)?.[0] ?? "no ID in the reply";
}

async function createNote(customer: string, type: string, text: string) {
	const { result } = await callTool(1, "create_note", { customer, type, text });
	expect(result.isError).toBeFalsy();
	return readId(result.content[0]?.text);
}

async function readText(name: string, args: Record<string, string | number | undefined>) {
	const { result } = await callTool(1, name, args);
	return { isError: result.isError ?? false, text: result.content[0]?.text ?? "" };
}

it.each([
	{ style: "2026-07-28", call: callTool },
	{ style: "older", call: callToolOldStyle },
])("saves 20 concurrent $style callers' own notes", async ({ call }) => {
	const callers = Array.from({ length: 20 }, (_, i) => ({ id: i + 1, customer: `Shop-${i + 1}.` }));

	// Promise.all sends every request before waiting for any reply.
	const replies = await Promise.all(
		callers.map(({ id, customer }) =>
			call(id, "create_note", { customer, type: "call", text: `Text for ${customer}` }),
		),
	);

	const saved = await Promise.all(
		replies.map(({ result }) => readText("get_note", { id: readId(result.content[0]?.text) })),
	);
	for (const [i, { customer }] of callers.entries()) {
		expect(replies[i]?.id).toBe(i + 1);
		expect(saved[i]?.text).toContain(`Text for ${customer}`);
	}
});

it("saves a note, reads it back and deletes it", async () => {
	const text = "Called Ali, wants a price list on Friday";
	const id = await createNote("Karachi Foods", "call", text);

	expect((await readText("get_note", { id })).text).toContain(text);
	expect((await readText("delete_note", { id })).text).toContain("Deleted");
	expect(await readText("get_note", { id })).toMatchObject({ isError: true });
	expect(await readText("delete_note", { id })).toMatchObject({ isError: true });
});

it("lists the newest note first and filters by customer and type", async () => {
	const first = await createNote("Lahore Traders", "visit", "First note");
	// Two notes in the same millisecond have no fixed order.
	await new Promise((resolve) => {
		setTimeout(resolve, 5);
	});
	const second = await createNote("Lahore Traders", "order", "Second note");

	const both = await readText("list_notes", { customer: "lahore" });
	expect(both.text.split("\n").map(readId)).toEqual([second, first]);

	const visits = await readText("list_notes", { customer: "lahore", type: "visit" });
	expect(visits.text.split("\n").map(readId)).toEqual([first]);

	const limited = await readText("list_notes", { customer: "lahore", limit: 1 });
	expect(limited.text).toContain(second);
	expect(limited.text).toContain("There are more notes");
});

it("saves the longest allowed note in Urdu and emoji", async () => {
	const customer = "ک".repeat(80);
	const id = await createNote(customer, "other", "😀".repeat(500));
	expect((await readText("list_notes", { customer })).text).toContain(id);
});

const goodNote = { customer: "Ali", type: "call", text: "Hello" };

it.each([
	{
		problem: "a blank customer",
		tool: "create_note",
		args: { ...goodNote, customer: " " },
		help: "ask the user",
	},
	{
		problem: "an unknown type",
		tool: "create_note",
		args: { ...goodNote, type: "email" },
		help: "call, visit, order, other",
	},
	{
		problem: "a missing text",
		tool: "create_note",
		args: { customer: "Ali", type: "call" },
		help: "Give the text",
	},
	{
		problem: "a text that is too long",
		tool: "create_note",
		args: { ...goodNote, text: "a".repeat(1001) },
		help: "save it as two notes",
	},
	{ problem: "a misspelled field", tool: "list_notes", args: { client: "Ali" }, help: "client" },
	{
		problem: "a limit that is too high",
		tool: "list_notes",
		args: { limit: 500 },
		help: "from 1 to 50",
	},
	{
		problem: "an ID that isn't an ID",
		tool: "get_note",
		args: { id: "5" },
		help: "Use list_notes",
	},
	{
		problem: "an ID that no note has",
		tool: "delete_note",
		args: { id: "8201542551964-eb969a00" },
		help: "Use list_notes",
	},
])("explains how to fix $problem", async ({ tool, args, help }) => {
	const { isError, text } = await readText(tool, args);
	expect(isError).toBe(true);
	expect(text).toContain(help);
});

it.each([
	{ tool: "list_notes", method: "list", args: {}, help: "Try once more" },
	{
		tool: "get_note",
		method: "get",
		args: { id: "8201542551964-eb969a00" },
		help: "Try once more",
	},
	{ tool: "create_note", method: "put", args: goodNote, help: "Use list_notes to check" },
	{
		tool: "delete_note",
		method: "get",
		args: { id: "8201542551964-eb969a00" },
		help: "Use list_notes to check",
	},
] as const)("$tool stays clear when the storage fails", async ({ tool, method, args, help }) => {
	const log = vi.spyOn(console, "error").mockImplementation(() => {});
	const broken = vi.spyOn(env.NOTES, method).mockRejectedValue(new Error("secret detail"));
	const { isError, text } = await readText(tool, args);
	broken.mockRestore();
	log.mockRestore();

	expect(isError).toBe(true);
	expect(text).toContain(help);
	expect(text).not.toContain("secret detail");
});

it("returns the same facts as structured data", async () => {
	const input = { customer: "Multan Stores", type: "visit", text: "Showed the new shelves" };
	const created = await callTool(1, "create_note", input);
	const note = created.result.structuredContent?.note;
	expect(note).toMatchObject(input);
	const id = readId(created.result.content[0]?.text);

	const read = await callTool(2, "get_note", { id });
	expect(read.result.structuredContent).toEqual({ note });

	const listed = await callTool(3, "list_notes", { customer: "Multan" });
	expect(listed.result.structuredContent).toMatchObject({
		notes: [{ id, customer: input.customer, type: input.type, preview: input.text }],
		has_more: false,
	});

	const deleted = await callTool(4, "delete_note", { id });
	expect(deleted.result.structuredContent).toEqual({ deleted_id: id });

	const empty = await callTool(5, "list_notes", { customer: "Multan" });
	expect(empty.result.structuredContent).toEqual({ notes: [], has_more: false });
});

it("labels which tools only read and which can destroy data", async () => {
	const response = await exports.default.fetch(url, {
		method: "POST",
		headers: baseHeaders,
		body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
	});
	const data = (await response.text()).split("\n").find((line) => line.startsWith("data: "));
	const { result } = toolListSchema.parse(JSON.parse(data?.slice("data: ".length) ?? "null"));
	const labels = Object.fromEntries(result.tools.map((tool) => [tool.name, tool.annotations]));
	expect(labels).toEqual({
		list_notes: { readOnlyHint: true },
		get_note: { readOnlyHint: true },
		create_note: { readOnlyHint: false, destructiveHint: false },
		delete_note: { readOnlyHint: false, destructiveHint: true },
	});
});
