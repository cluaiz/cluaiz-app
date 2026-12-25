/**
 * The row of a spoken answer until the logged one takes its place. It is known by its id, not by `live`: a stopped or
 * finished answer is no longer live, but its row stays until the Engine has logged the answer under another id.
 */
const PREFIX = 'voice-live-';
export const temporaryRowId = () => `${PREFIX}${crypto.randomUUID()}`;

/**
 * The card of an agent from its start until its result is in the chat. The Engine gives it the same id in a chat that
 * only the Engine wrote in. It is no part of the conversation: never saved by the App, and never sent to a model.
 */
const START = 'job-start:';
export const startRowId = (task: string) => `${START}${task}`;
export const isStartRow = (message: { id: string }) => message.id.startsWith(START);

export const isTemporaryRow = (message: { id: string }) => message.id.startsWith(PREFIX) || isStartRow(message);

/** Which row a message took over when it got its own id: the chat goes on with that row and does not draw a new one. */
const rows = new Map<string, string>();
export const rowOf = (id: string): string | undefined => rows.get(id);
export const takeRow = (id: string, before: string): void => { if (id !== before) rows.set(id, rows.get(before) ?? before); };
