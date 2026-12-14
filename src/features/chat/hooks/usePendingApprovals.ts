import { useMemo } from 'react';
import { useChatStore } from '../../../store/chat/useChatStore';
import { messageApprovals, type ChatApproval } from '../approvals';

/** The calls of the open chat that wait for the user's yes or no (drawn by the SDK composer as ChatApprovalCards). */
export function usePendingApprovals(): ChatApproval[] {
    const sessionId = useChatStore(s => s.activeSessionId);
    const messages = useChatStore(s => (s.activeSessionId ? s.sessions[s.activeSessionId]?.messages : undefined));
    return useMemo(() => !sessionId || !messages ? [] : messages.flatMap(messageApprovals).flatMap(request =>
        request.status === 'pending'
            ? [{ sessionId, requestId: request.requestId, toolName: request.toolName, category: request.category, parameters: request.parameters }]
            : []), [sessionId, messages]);
}
