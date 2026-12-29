// Saves and reads notes in Workers KV. This file knows nothing about MCP.
import { z } from "zod";

export const noteTypes = ["call", "visit", "order", "other"] as const;

// The short version of a note, kept as KV metadata so that a list needs no
// extra read for each note. Cloudflare allows 1,024 bytes of metadata per key.
const summarySchema = z.object({
	customer: z.string(),
	type: z.enum(noteTypes),
	preview: z.string(),
	created_at: z.string(),
});

export const noteSchema = z.object({
	id: z.string(),
	customer: z.string(),
	type: z.enum(noteTypes),
	text: z.string(),
	created_at: z.string(),
});

export const noteSummarySchema = summarySchema.extend({ id: z.string() });

export type Note = z.infer<typeof noteSchema>;
export type NoteSummary = z.infer<typeof noteSummarySchema>;
export type NewNote = Pick<Note, "customer" | "type" | "text">;

export interface NoteFilter {
	customer?: string | undefined;
	type?: Note["type"] | undefined;
	limit: number;
}

// 13 digits, a dash and 8 characters, for example 8201543826999-3f9a1c2e.
export const noteIdPattern = /^\d{13}-[0-9a-f]{8}$/;

const keyPrefix = "note:";
const previewLength = 80;

// KV lists keys in alphabetical order. Counting down from a large number gives
// newer notes smaller IDs, so the newest note comes first.
function createId(now: number): string {
	const countdown = String(9_999_999_999_999 - now).padStart(13, "0");
	return `${countdown}-${crypto.randomUUID().slice(0, 8)}`;
}

// One line, without control characters, cut to a fixed number of characters.
function createPreview(text: string): string {
	const characters = Array.from(text.replaceAll(/[\s\p{C}]+/gu, " ").trim());
	return characters.length > previewLength
		? `${characters.slice(0, previewLength - 1).join("")}…`
		: characters.join("");
}

export async function saveNote(kv: KVNamespace, input: NewNote): Promise<Note> {
	const now = new Date();
	const note: Note = { id: createId(now.getTime()), ...input, created_at: now.toISOString() };
	const metadata = {
		customer: note.customer,
		type: note.type,
		preview: createPreview(note.text),
		created_at: note.created_at,
	};
	await kv.put(keyPrefix + note.id, JSON.stringify(note), { metadata });
	return note;
}

export async function findNote(kv: KVNamespace, id: string): Promise<Note | null> {
	const value = await kv.get(keyPrefix + id, "json");
	return value === null ? null : noteSchema.parse(value);
}

export async function removeNote(kv: KVNamespace, id: string): Promise<void> {
	await kv.delete(keyPrefix + id);
}

// Returns up to `limit` notes, newest first, and whether more notes match.
export async function findNotes(
	kv: KVNamespace,
	{ customer, type, limit }: NoteFilter,
): Promise<{ notes: Array<NoteSummary>; hasMore: boolean }> {
	const wanted = customer?.toLowerCase();
	const notes: Array<NoteSummary> = [];
	let cursor: string | null = null;

	for (;;) {
		// Each page depends on the cursor of the page before it.
		const page: KVNamespaceListResult<unknown> = await kv.list({ prefix: keyPrefix, cursor });
		for (const key of page.keys) {
			const summary = summarySchema.parse(key.metadata);
			if (type && summary.type !== type) {
				continue;
			}
			if (wanted && !summary.customer.toLowerCase().includes(wanted)) {
				continue;
			}
			if (notes.length === limit) {
				return { notes, hasMore: true };
			}
			notes.push({ id: key.name.slice(keyPrefix.length), ...summary });
		}
		if (page.list_complete) {
			return { notes, hasMore: false };
		}
		cursor = page.cursor;
	}
}
