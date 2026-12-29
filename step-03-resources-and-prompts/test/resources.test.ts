import { createExecutionContext } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { expect, it, vi } from "vite-plus/test";
import { z } from "zod";
import worker from "../src/index.ts";

const url = "https://example.com/mcp";
const version = "2026-07-28";

const resourceSchema = z.object({
	uri: z.string(),
	title: z.string(),
	description: z.string(),
	mimeType: z.string(),
});
const listSchema = z.object({
	result: z.object({ resources: z.array(resourceSchema), cacheScope: z.string() }),
});
const templatesSchema = z.object({
	result: z.object({ resourceTemplates: z.array(z.object({ uriTemplate: z.string() })) }),
});
const readSchema = z.object({
	result: z.object({
		contents: z.array(z.object({ uri: z.string(), mimeType: z.string(), text: z.string() })),
		cacheScope: z.string(),
	}),
});
const errorSchema = z.object({ error: z.object({ code: z.number(), message: z.string() }) });
const savedSchema = z.object({
	result: z.object({ structuredContent: z.object({ note: z.object({ id: z.string() }) }) }),
});

type Params = Record<string, string | Record<string, string | boolean>>;

// Builds one request the way a 2026-07-28 client does. `name` repeats the tool's
// name or the resource's address in a header, as that version asks.
function createRequest(method: string, params: Params = {}, name?: string) {
	const headers = new Headers({
		"content-type": "application/json",
		accept: "application/json, text/event-stream",
		"mcp-protocol-version": version,
		"mcp-method": method,
	});
	if (name !== undefined) {
		headers.set("mcp-name", name);
	}
	const _meta = {
		"io.modelcontextprotocol/protocolVersion": version,
		"io.modelcontextprotocol/clientInfo": { name: "test", version: "1.0.0" },
		"io.modelcontextprotocol/clientCapabilities": {},
	};
	const body = JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: { ...params, _meta } });
	return new Request<unknown, IncomingRequestCfProperties>(url, { method: "POST", headers, body });
}

function createToolCall(name: string, args: Record<string, string>) {
	return createRequest("tools/call", { name, arguments: args }, name);
}

function send(method: string, params?: Params, name?: string): Promise<Response> {
	return exports.default.fetch(createRequest(method, params, name));
}

async function saveNote(customer: string, text: string): Promise<string> {
	const request = createToolCall("create_note", { customer, type: "call", text });
	const response = await exports.default.fetch(request);
	return savedSchema.parse(await response.json()).result.structuredContent.note.id;
}

async function deleteNote(id: string): Promise<void> {
	const response = await exports.default.fetch(createToolCall("delete_note", { id }));
	expect(await response.text()).toContain("Deleted");
}

async function listResources() {
	const response = await send("resources/list");
	return listSchema.parse(await response.json()).result;
}

async function readResource(uri: string) {
	const response = await send("resources/read", { uri }, uri);
	return readSchema.parse(await response.json()).result;
}

async function readError(uri: string) {
	const response = await send("resources/read", { uri }, uri);
	return errorSchema.parse(await response.json()).error;
}

it("offers the note://{id} address pattern", async () => {
	const response = await send("resources/templates/list");
	const { result } = templatesSchema.parse(await response.json());
	expect(result.resourceTemplates.map((template) => template.uriTemplate)).toEqual(["note://{id}"]);
});

it("lists a note as a resource and reads its full text", async () => {
	const text = `Called Ali. ${"Wants a price list on Friday. ".repeat(10)}`.trim();
	const id = await saveNote("Karachi Foods", text);
	const uri = `note://${id}`;

	const { resources, cacheScope } = await listResources();
	const listed = resources.find((resource) => resource.uri === uri);
	expect(listed?.title).toMatch(/^Karachi Foods \(call\), \d{4}-\d{2}-\d{2}$/);
	expect(listed?.mimeType).toBe("text/plain");
	expect(listed?.description.length).toBeLessThan(text.length);
	expect(cacheScope).toBe("private");

	const result = await readResource(uri);
	expect(result.contents).toEqual([{ uri, mimeType: "text/plain", text }]);
	expect(result.cacheScope).toBe("private");
});

it("lists only the newest 50 notes, and still reads an older one", async () => {
	const oldest = await saveNote("Quetta Mart", "The oldest note");
	// Two notes in the same millisecond have no fixed order.
	await new Promise((resolve) => {
		setTimeout(resolve, 5);
	});
	await Promise.all(Array.from({ length: 50 }, (_, i) => saveNote("Sukkur Shop", `Note ${i}`)));

	const { resources } = await listResources();
	expect(resources).toHaveLength(50);
	expect(resources.map((resource) => resource.uri)).not.toContain(`note://${oldest}`);

	const result = await readResource(`note://${oldest}`);
	expect(result.contents[0]?.text).toBe("The oldest note");
});

it("stops listing and reading a deleted note", async () => {
	const id = await saveNote("Lahore Traders", "Showed the new shelves");
	await deleteNote(id);

	const { resources } = await listResources();
	expect(resources.map((resource) => resource.uri)).not.toContain(`note://${id}`);
	expect((await readError(`note://${id}`)).code).toBe(-32_602);
});

it.each([
	{ problem: "an ID that no note has", uri: "note://8201542551964-eb969a00" },
	{ problem: "an ID that isn't an ID", uri: "note://5" },
	{ problem: "another kind of address", uri: "file:///etc/passwd" },
])("answers $problem with an error, not an empty reply", async ({ uri }) => {
	expect((await readError(uri)).code).toBe(-32_602);
});

it.each([
	{ method: "list", call: () => send("resources/list") },
	{
		method: "get",
		call: () => {
			const uri = "note://8201542551964-eb969a00";
			return send("resources/read", { uri }, uri);
		},
	},
] as const)("hides the details when the storage's $method fails", async ({ method, call }) => {
	const log = vi.spyOn(console, "error").mockImplementation(() => {});
	const broken = vi.spyOn(env.NOTES, method).mockRejectedValue(new Error("secret detail"));
	const { error } = errorSchema.parse(await (await call()).json());
	broken.mockRestore();
	log.mockRestore();

	expect(error.code).toBe(-32_603);
	expect(error.message).toContain("Try again");
	expect(error.message).not.toContain("secret detail");
});

// Calls the Worker directly. Through exports.default, every request has its own
// context, and the test runner can't pass on a stream that another request
// writes to. The curl check against `npm run dev` covers that case.
function callDirectly(request: ReturnType<typeof createRequest>): Promise<Response> {
	return worker.fetch(request, env, createExecutionContext());
}

it("tells a listening app when a note is created and when it is deleted", async () => {
	const stream = await callDirectly(
		createRequest("subscriptions/listen", { notifications: { resourcesListChanged: true } }),
	);
	const reader = stream.body?.getReader();
	const decoder = new TextDecoder();
	async function readNext(): Promise<string> {
		return decoder.decode((await reader?.read())?.value);
	}
	expect(await readNext()).toContain("notifications/subscriptions/acknowledged");

	const args = { customer: "Multan Stores", type: "call", text: "Wants 20 boxes on Monday" };
	const saved = await callDirectly(createToolCall("create_note", args));
	const { id } = savedSchema.parse(await saved.json()).result.structuredContent.note;
	expect(await readNext()).toContain("notifications/resources/list_changed");

	await callDirectly(createToolCall("delete_note", { id }));
	expect(await readNext()).toContain("notifications/resources/list_changed");
	await reader?.cancel();
});
