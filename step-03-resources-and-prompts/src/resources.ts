// Publishes each saved note as a resource, so a person or their AI app can
// attach it to a chat. Tools are the model's choice; resources are the app's.
import {
	ProtocolError,
	ProtocolErrorCode,
	ResourceNotFoundError,
	ResourceTemplate,
} from "@modelcontextprotocol/server";
import type { McpServer } from "@modelcontextprotocol/server";
import { findNote, findNotes, noteIdPattern } from "./notes.ts";
import type { NoteSummary } from "./notes.ts";

// Apps often show every listed resource in one menu, so only the newest notes
// are listed. An older note can still be read by its address.
const listLimit = 50;

function describeNote(note: NoteSummary) {
	return {
		uri: `note://${note.id}`,
		name: note.id,
		title: `${note.customer} (${note.type}), ${note.created_at.slice(0, 10)}`,
		description: note.preview,
		mimeType: "text/plain",
		annotations: { lastModified: note.created_at },
	};
}

// The details go to the Worker's logs, not to the app: they could be private.
function storageError(action: string, error: unknown): ProtocolError {
	console.error(`Couldn't ${action}:`, error);
	return new ProtocolError(
		ProtocolErrorCode.InternalError,
		`The notes storage had a problem, so I couldn't ${action}. Try again in a minute.`,
	);
}

export function registerNoteResources(server: McpServer, kv: KVNamespace): void {
	const template = new ResourceTemplate("note://{id}", {
		list: async () => {
			try {
				const { notes } = await findNotes(kv, { limit: listLimit });
				return { resources: notes.map(describeNote) };
			} catch (error) {
				throw storageError("list the notes", error);
			}
		},
	});

	server.registerResource(
		"note",
		template,
		{
			title: "Customer note",
			description: "The full text of one saved customer note, by its ID",
			mimeType: "text/plain",
			// Notes are private to the business, so an app must not share a saved copy
			// between people, and it must ask again each time.
			cacheHint: { ttlMs: 0, cacheScope: "private" },
		},
		async (uri, { id }) => {
			// An address is input like any other, so its ID is checked too.
			if (typeof id !== "string" || !noteIdPattern.test(id)) {
				throw new ResourceNotFoundError(uri.href);
			}
			let note;
			try {
				note = await findNote(kv, id);
			} catch (error) {
				throw storageError("read the note", error);
			}
			// An empty reply could mean "a blank note", so a missing note is an error.
			if (!note) {
				throw new ResourceNotFoundError(uri.href);
			}
			return { contents: [{ uri: uri.href, mimeType: "text/plain", text: note.text }] };
		},
	);
}
