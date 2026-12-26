import { Check, CheckCheck, Clock } from '../icon/lucide';
import type { ChatDelivery } from './ChatWindowMessages';

/** The sign and the word of how far a message has come: the same in a chat and in the list of chats. */
export const DELIVERY_SIGNS: Record<ChatDelivery, readonly [typeof Clock, string]> = {
    sending: [Clock, 'Sending'],
    sent: [Check, 'Sent'],
    delivered: [CheckCheck, 'Delivered'],
    read: [CheckCheck, 'Read'],
};
