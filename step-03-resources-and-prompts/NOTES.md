# Step 03 notes: Resources and Prompts

## Who decides

Claude chooses tools, users or apps choose resources, and users select prompts.

## Why prompts are rarely used today, and how a skill differs

- With a prompt: I have to find and select it.
- With a skill: Claude recognises my request and loads the skill.
- Benefit: I save time because I don't have to search or remember.

## Tool, resource or prompt?

| Feature | Type | Who decides |
| --- | --- | --- |
| `list_notes`, `get_note`, `create_note`, `delete_note` | Tool | Claude decides |
| A note at `note://{id}` | Resource | The rep decides |
| `summarize_notes` | Prompt | The manager decides |

Without resources, I would lose the option to attach specific notes directly to my questions.

Nothing needs to move. `list_notes` and `get_note` stay as tools, because some apps show only tools.
