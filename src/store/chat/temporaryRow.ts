/**
 * The row of a spoken answer until the logged one takes its place. It is known by its id, not by `live`: a stopped or
 * finished answer is no longer live, but its row stays until the Engine has logged the answer under another id.
 */
const PREFIX = 'voice-live-';
export const temporaryRowId = () => `${PREFIX}${crypto.randomUUID()}`;
export const isTemporaryRow = (message: { id: string }) => message.id.startsWith(PREFIX);
