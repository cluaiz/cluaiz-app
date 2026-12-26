# Agents beside a chat

Agents work for a chat in the Engine (`work.*`, `src/api/engine/work`) while the chat goes on. This folder follows them and shows them in
the chat, in a voice call and without one.

| File | Owns |
|---|---|
| `jobStore.ts` | The list of each chat's jobs, and `JobWatch`, which reads it |
| `jobRows.ts` | The card of an agent in the chat, from its start to its result |
| `jobResults.ts` | Results that no call has told, brought into the chat from the Engine's log |
| `jobText.ts` | The result without the line that the Engine wrote for the model |
| `jobResult.ts` | A chat message with a job as the card the chat view draws |
| `useChatJobs.ts` | What the chat view needs: cards, approvals, stop, answer, next message, and an agent's steps for its row in the list |
| `agentMessages.ts`, `JobDrawer.tsx` | An agent's own conversation |
| `agentPictures.ts` | The pictures of the agents, kept in this browser |

## Decisions

| Decision | Why | Alternative not taken |
|---|---|---|
| `work.list` is the only source of what an agent does | It is right in a call, without a call and after a reload. An event only says that the list must be read now | Build the state from events: a missed one leaves it wrong |
| The list is read every 2 s while an agent works, and not at all otherwise | A chat without agents costs one request | A fixed timer for every chat |
| After a refusal (the method or the right is missing) only something new asks again; other failures are tried again after 2, 5, 10 and 30 s | The Engine says the same again each time. A connection comes back | Ask on; give up |
| One card per agent: the start card, then the result in its place. The start card is never saved and never sent to a model | It is no part of the conversation, and after a reload the list draws it again | A new row for each step |
| What an agent writes and does stands in its own conversation only | Several agents would fill the chat | Their steps in the chat |
| The agents button stays for the whole chat, also after a reload, and nothing in it hides an agent | What an agent did is asked for later. A list that empties itself looks like lost work | Hide finished agents when the list is closed |
| An agent is its session: it counts once, with the job that runs, else its newest (`newestOfEach`) | A new message to an agent starts a new job, but it is the same agent | One row for each job |
| A result comes from the chat's log. Where the App keeps the view it is saved once, with an id made from the log's event | The Engine shows the App's messages only, once there is one. The same id is never there twice | Save the text of `work.list`: two writers of one message |
| The stored text of a result keeps the Engine's first line (`[Background job] …`), and `jobText` leaves it out where the text is shown or exported | The next request sends the text back, and the Engine logs a text that differs from its log as an edited message | Store the shown text |
| A result is known by its place in the log or its job, not by its text (`call/loggedRows.ts`) | The Engine's list of messages leaves the first line out and its log has it, so equal results had different texts and the result was stored twice | Compare the texts |
| A result that the user has deleted stays away | The log says that the App had a record of it | Bring it back at the next look |
| While a call tells a result, the call brings it (`telling` in `call/loggedRows.ts`) | The Engine takes a report back that nobody heard, and tells it later | Both bring it |
| A message that is typed waits up to 2 s for results that belong before it | They stand before it in the log | Send at once: the order differs after a reload |
| A new message to an agent keeps its `request_id` when the reply is lost | The Engine starts one job and not two | A new id for each try |
| An approval that was answered elsewhere or timed out is said, and its card goes | The Engine does not know it any more (-32004) | Show an error on a card that cannot be answered |
| One question at a time can be answered, on the message box and in the list of agents (`useOneQuestion` of the SDK). It stays until it is answered or gone, then the agent that waits longest is next; for half a second after a change its buttons do nothing | A yes must never reach another question than the one that was read | The newest question first: it takes the place of the one under the pointer |
| An answered question is gone from the cards and the list at once | The next list is up to 2 s away, and a second yes would find no question | Wait for the list |
| A list that is the same as before is not stored | It is read every 2 s, and each new list draws the message box again | Store every reply |
| A status this App does not know counts as work that goes on | A newer Engine must not make an agent look finished | Treat it as the end |

An Engine without `work.*`, a sign-in without the right to it, and a private chat show no agents and no error.

## Tests

`test/chat_jobs.test.ts` runs the real hooks and store against `test/helpers/fakeVoiceEngine.ts`: one and four agents in a call, with the
App or the Engine keeping the view; reload; the button after the work and after a reload; one agent with two jobs; approve, reject and no answer in time; the same list again; an error while rows are drawn; stop; the next message to an agent; an older Engine; two
chats; a restart of the Engine; and a user who begins to talk while a report begins, talks over it, or ends the call. How to run: `test/README.md`.

## Pending

| Item | Why it is open |
|---|---|
| A run with real models and four agents at once | The tests use no models |
| The first line of a result after a reload, where only the Engine wrote in the chat | The Engine's list of messages has it no more, so the next typed request sends the text without it and the Engine logs an edit |
| The list pushed by the Engine | `work.*` has no request that waits for a change, so the list is read every 2 s |
