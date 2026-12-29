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

// Input rules carry their own messages. A model reads them and tries again, so
// each one says what to change.
const idHelp =
	"Give the note's full ID, such as 8201543826999-3f9a1c2e. Use list_notes to find it.";
const customerHelp = "Give the customer's name. If you don't know it, ask the user.";
const limitHelp = "Use a whole number from 1 to 50.";
const typeHelp = `Choose one of: ${noteTypes.join(", ")}.`;

const idInput = z
	.string(idHelp)
	.trim()
	.regex(noteIdPattern, idHelp)
	.describe("The note's ID, exactly as list_notes or create_note returned it");

function reply(text: string) {
	return { content: [{ type: "text" as const, text }] };
}

function failure(text: string) {
	return { ...reply(text), isError: true };
}

function notFound(id: string) {
	return failure(
		`No note has the ID ${id}. It may have been deleted. Use list_notes to find the right ID.`,
	);
}

// The details go to the Worker's logs, not to the model. They could hold
// something private, and the model can't act on them.
function storageFailure(action: string, error: unknown, advice: string) {
	console.error(`Couldn't ${action}:`, error);
	return failure(`The notes storage had a problem, so I couldn't ${action}. ${advice}`);
}
const retryAdvice =
	"Try once more in a minute. If it fails again, tell the user that notes aren't available right now.";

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

// `onChange` runs after a note is saved or deleted, never after a failed try.
export function registerNoteTools(server: McpServer, kv: KVNamespace, onChange: () => void): void {
	server.registerTool(
		"list_notes",
		{
			title: "List customer notes",
			description:
				"List saved customer notes, newest first, with each note's ID, customer, type, date and a short preview. Use this when the user asks to see, find or search their notes, or to find a note's ID. It shows only the start of each note; use get_note for the full text.",
			inputSchema: z.strictObject({
				customer: z
					.string("Give part of a customer's name as text, or leave customer out.")
					.trim()
					.min(1, "Give part of a customer's name, or leave customer out to see all notes.")
					.max(80, "Use 80 characters or fewer. Part of the customer's name is enough.")
					.optional()
					.describe("Show only notes whose customer name contains this text, for example Karachi"),
				type: z
					.enum(noteTypes, `${typeHelp} Leave type out to see all types.`)
					.optional()
					.describe("Show only notes of this type"),
				limit: z
					.number(limitHelp)
					.int(limitHelp)
					.min(1, limitHelp)
					.max(50, limitHelp)
					.default(20)
					.describe("The most notes to return, from 1 to 50"),
			}),
			outputSchema: z.object({ notes: z.array(noteSummarySchema), has_more: z.boolean() }),
			annotations: readOnly,
		},
		async (filter) => {
			try {
				const { notes, hasMore } = await findNotes(kv, filter);
				const structuredContent = { notes, has_more: hasMore };
				if (notes.length === 0) {
					const text =
						filter.customer || filter.type
							? "No notes match. Try a shorter part of the customer's name, or leave out a filter."
							: "There are no notes yet. Use create_note to save one.";
					return { ...reply(text), structuredContent };
				}
				const lines = notes.map(
					(note) =>
						`${note.id} | ${note.created_at} | ${note.type} | ${note.customer} | ${note.preview}`,
				);
				if (hasMore) {
					lines.push("There are more notes. Filter by customer or type, or raise the limit.");
				}
				return { ...reply(lines.join("\n")), structuredContent };
			} catch (error) {
				return storageFailure("list the notes", error, retryAdvice);
			}
		},
	);

	server.registerTool(
		"get_note",
		{
			title: "Read one customer note",
			description:
				"Read the full text of one saved customer note, by its ID. Use this when the user wants to open or read a particular note. If you don't have the ID, find it with list_notes.",
			inputSchema: z.strictObject({ id: idInput }),
			outputSchema: z.object({ note: noteSchema }),
			annotations: readOnly,
		},
		async ({ id }) => {
			try {
				const note = await findNote(kv, id);
				if (!note) {
					return notFound(id);
				}
				return {
					...reply(`${note.type} with ${note.customer} on ${note.created_at}:\n${note.text}`),
					structuredContent: { note },
				};
			} catch (error) {
				return storageFailure("read the note", error, retryAdvice);
			}
		},
	);

	server.registerTool(
		"create_note",
		{
			title: "Save a customer note",
			description:
				"Save a new note about a customer and return its ID. Use this when the user asks to save, add, write down or remember something about a customer, such as a call, a visit or an order. Every call adds a new note; it can't change an existing one.",
			inputSchema: z.strictObject({
				customer: z
					.string(customerHelp)
					.trim()
					.min(1, customerHelp)
					.max(80, "Shorten the customer's name to 80 characters or fewer.")
					.describe("The customer's company or person name, for example Karachi Foods"),
				type: z
					.enum(noteTypes, `${typeHelp} If none fits, use other.`)
					.describe(
						"What the note is about: call (a phone call), visit (a meeting in person), order (an order or a price request with no call or visit), or other",
					),
				text: z
					.string("Give the text of the note.")
					.trim()
					.min(1, "Give the text of the note. It can't be blank.")
					.max(
						1000,
						"Notes can have 1,000 characters at most. Shorten the text, or save it as two notes.",
					)
					.describe(
						"The note in the user's words, for example: Called Ali, wants a price list on Friday",
					),
			}),
			outputSchema: z.object({ note: noteSchema }),
			annotations: addsData,
		},
		async (input) => {
			try {
				const note = await saveNote(kv, input);
				onChange();
				return {
					...reply(`Saved a ${note.type} note for ${note.customer}. Its ID is ${note.id}.`),
					structuredContent: { note },
				};
			} catch (error) {
				return storageFailure(
					"confirm that the note was saved",
					error,
					"Use list_notes to check before you save it again, so it isn't saved twice.",
				);
			}
		},
	);

	server.registerTool(
		"delete_note",
		{
			title: "Delete a customer note",
			description:
				"Permanently delete one saved customer note, by its ID. It can't be undone. Use this only when the user asks to delete or remove a particular note. If you don't have the ID, find it with list_notes.",
			inputSchema: z.strictObject({ id: idInput }),
			outputSchema: z.object({ deleted_id: z.string() }),
			annotations: deletesData,
		},
		async ({ id }) => {
			try {
				const note = await findNote(kv, id);
				if (!note) {
					return notFound(id);
				}
				await removeNote(kv, id);
				onChange();
				return {
					...reply(`Deleted the ${note.type} note for ${note.customer} (${id}).`),
					structuredContent: { deleted_id: id },
				};
			} catch (error) {
				return storageFailure(
					"confirm that the note was deleted",
					error,
					"Use list_notes to check whether it is still there.",
				);
			}
		},
	);
}
