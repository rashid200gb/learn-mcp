# A bad tool beside a good one

Both tools save a customer note. The bad one is `process_data` in [examples/bad-tool.ts](examples/bad-tool.ts). The good one is `create_note` in [src/tools.ts](src/tools.ts). The live server offers only the good one.

The model never reads our code. It sees a tool's name, description, input rules and annotations, and it chooses from those.

## What the model sees

| Part        | Bad: `process_data`                  | Good: `create_note`                                    | Why the good one works better                                                                                                                                 |
| ----------- | ------------------------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Name        | Could mean anything                  | Says the action and the thing                          | It shares the word "note" with a request such as "save a note about Ali". Some AI apps search tools by the user's words, so `process_data` may never be found |
| Description | None                                 | Says what it does, when to use it and what it can't do | The model can tell it apart from `list_notes` and `get_note`                                                                                                  |
| Fields      | `data`, `type`, `info`, all optional | `customer`, `type`, `text`, all required               | The model knows what to fill in, and can ask the user for what is missing                                                                                     |
| `type`      | Any text                             | `call`, `visit`, `order` or `other`                    | Every note uses the same words, so filtering by type works                                                                                                    |
| Annotations | None                                 | Adds data, doesn't destroy any                         | The AI app can decide when to ask the user first                                                                                                              |
| Reply       | `ok`                                 | The saved note and its ID                              | The model can open or delete the note next                                                                                                                    |

## What happened when both got the same bad calls

I sent three wrong calls to each tool on 28 December 2026, on a local test server.

| Call                                             | `process_data`                      | `create_note`                                     |
| ------------------------------------------------ | ----------------------------------- | ------------------------------------------------- |
| No fields at all                                 | `ok`: saved an empty note           | Refused, and listed all three missing fields      |
| "Called Ali", with a made-up field `kind: phone` | `ok`: dropped `kind` without a word | Refused, and named the unknown field              |
| A text of 5,000 characters                       | `ok`: saved it all                  | Refused, and said to shorten it or save two notes |

The bad tool never failed, and that is the problem: the model tells the user "saved" when the note is empty or incomplete.

## What this does and doesn't show

These calls show how each tool handles a wrong call. They don't measure how often a model picks each tool. The five test prompts in Claude and ChatGPT check that for the good tools.
