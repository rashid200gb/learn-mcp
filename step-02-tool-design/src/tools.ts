// The four tools the model sees. It chooses between them only from the names,
// descriptions and input rules in this file. Each reply has a short text for
// people and structuredContent, the same facts as named fields, for programs.
import type { McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import {
	findNote,
	findNotes,
	noteIdPattern,
	noteSchema,
	noteSummarySchema,
	noteTypes,
	removeNote,
	saveNote,
} from "./notes.ts";

const idInput = z
	.string()
	.trim()
	.regex(noteIdPattern)
	.describe("The note's ID, exactly as list_notes or create_note returned it");

function reply(text: string) {
	return { content: [{ type: "text" as const, text }] };
}

function notFound(id: string) {
	return {
		...reply(`No note has the ID ${id}. Use list_notes to find the right ID.`),
		isError: true,
	};
}

// Annotations tell the AI app what a tool can do, so it knows when to ask the
// user first. They are hints, not protection: they stop nothing by themselves.
const readOnly = { readOnlyHint: true, openWorldHint: false };
const addsData = {
	readOnlyHint: false,
	destructiveHint: false,
	idempotentHint: false,
	openWorldHint: false,
};
const deletesData = {
	readOnlyHint: false,
	destructiveHint: true,
	idempotentHint: true,
	openWorldHint: false,
};

export function registerNoteTools(server: McpServer, kv: KVNamespace): void {
	server.registerTool(
		"list_notes",
		{
			title: "List customer notes",
			description:
				"List saved customer notes, newest first, with each note's ID, customer, type, date and a short preview. Use this when the user asks to see, find or search their notes, or to find a note's ID. It shows only the start of each note; use get_note for the full text.",
			inputSchema: z.object({
				customer: z
					.string()
					.trim()
					.min(1)
					.max(80)
					.optional()
					.describe("Show only notes whose customer name contains this text, for example Karachi"),
				type: z.enum(noteTypes).optional().describe("Show only notes of this type"),
				limit: z
					.number()
					.int()
					.min(1)
					.max(50)
					.default(20)
					.describe("The most notes to return, from 1 to 50"),
			}),
			outputSchema: z.object({ notes: z.array(noteSummarySchema), has_more: z.boolean() }),
			annotations: readOnly,
		},
		async (filter) => {
			const { notes, hasMore } = await findNotes(kv, filter);
			const structuredContent = { notes, has_more: hasMore };
			if (notes.length === 0) {
				return { ...reply("No notes match."), structuredContent };
			}
			const lines = notes.map(
				(note) =>
					`${note.id} | ${note.created_at} | ${note.type} | ${note.customer} | ${note.preview}`,
			);
			if (hasMore) {
				lines.push("There are more notes. Filter by customer or type, or raise the limit.");
			}
			return { ...reply(lines.join("\n")), structuredContent };
		},
	);

	server.registerTool(
		"get_note",
		{
			title: "Read one customer note",
			description:
				"Read the full text of one saved customer note, by its ID. Use this when the user wants to open or read a particular note. If you don't have the ID, find it with list_notes.",
			inputSchema: z.object({ id: idInput }),
			outputSchema: z.object({ note: noteSchema }),
			annotations: readOnly,
		},
		async ({ id }) => {
			const note = await findNote(kv, id);
			if (!note) {
				return notFound(id);
			}
			return {
				...reply(`${note.type} with ${note.customer} on ${note.created_at}:\n${note.text}`),
				structuredContent: { note },
			};
		},
	);

	server.registerTool(
		"create_note",
		{
			title: "Save a customer note",
			description:
				"Save a new note about a customer and return its ID. Use this when the user asks to save, add, write down or remember something about a customer, such as a call, a visit or an order. Every call adds a new note; it can't change an existing one.",
			inputSchema: z.object({
				customer: z
					.string()
					.trim()
					.min(1)
					.max(80)
					.describe("The customer's company or person name, for example Karachi Foods"),
				type: z
					.enum(noteTypes)
					.describe(
						"What the note is about: call (a phone call), visit (a meeting in person), order (an order or a price request with no call or visit), or other",
					),
				text: z
					.string()
					.trim()
					.min(1)
					.max(1000)
					.describe(
						"The note in the user's words, for example: Called Ali, wants a price list on Friday",
					),
			}),
			outputSchema: z.object({ note: noteSchema }),
			annotations: addsData,
		},
		async (input) => {
			const note = await saveNote(kv, input);
			return {
				...reply(`Saved a ${note.type} note for ${note.customer}. Its ID is ${note.id}.`),
				structuredContent: { note },
			};
		},
	);

	server.registerTool(
		"delete_note",
		{
			title: "Delete a customer note",
			description:
				"Permanently delete one saved customer note, by its ID. It can't be undone. Use this only when the user asks to delete or remove a particular note. If you don't have the ID, find it with list_notes.",
			inputSchema: z.object({ id: idInput }),
			outputSchema: z.object({ deleted_id: z.string() }),
			annotations: deletesData,
		},
		async ({ id }) => {
			const note = await findNote(kv, id);
			if (!note) {
				return notFound(id);
			}
			await removeNote(kv, id);
			return {
				...reply(`Deleted the ${note.type} note for ${note.customer} (${id}).`),
				structuredContent: { deleted_id: id },
			};
		},
	);
}
