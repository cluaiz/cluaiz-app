import { chatApi } from '../../../api';
import { chatRecordsApi } from '../../../api/engine/chat/chatHistory.api';
import { useChatStore } from '../../../store/chat/useChatStore';
import { inferChatTopicAndEmoji } from '../../../utils/topicProber';

const AI_TITLE_TIMEOUT_MS = 20_000;
const RETRY_BUSY_DELAY_MS = 1_200;
const MAX_TITLE_CHARS = 48;

const TRIVIAL_GREETING_RE = /^(hi+|hello+|hey+|hii+|yo+|sup|namaste|test|ok|okay|ping)[\s!?.]*$/i;

const inFlightSessions = new Set<string>();
const provisionalGreetingTitles = new Map<string, string>();
const autoAssignedTitles = new Map<string, string>();

/** Removes thinking blocks, surrounding quotes, markdown markers and line breaks from model output. */
export function sanitizeGeneratedTitle(raw: string): string {
    const withoutThink = (raw || '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/<think>[\s\S]*$/gi, '');
    const firstLine = withoutThink
        .split(/\r?\n/)
        .map((line) => line.trim())
        .find(Boolean) || '';
    let cleaned = firstLine
        .replace(/^(title|chat title)\s*:\s*/i, '')
        .replace(/^[*_#`"'“”‘’\-\s]+|[*_#`"'“”‘’.\s]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();

    if (!cleaned || /^untitled(?:\s+chat)?$/i.test(cleaned) || /^new\s+chat$/i.test(cleaned)) {
        return '';
    }
    if (cleaned.length > MAX_TITLE_CHARS) {
        const sliced = cleaned.slice(0, MAX_TITLE_CHARS);
        const lastSpace = sliced.lastIndexOf(' ');
        cleaned = (lastSpace > 18 ? sliced.slice(0, lastSpace) : sliced).trim();
    }
    return cleaned;
}

function isTrivialGreeting(text: string): boolean {
    const trimmed = (text || '').trim();
    return Boolean(trimmed) && TRIVIAL_GREETING_RE.test(trimmed);
}

function buildFallbackTitle(
    heuristicTitle: string,
    userText: string,
    assistantText: string,
    attachmentNames: string[],
    greetingTurn: boolean
): string {
    if (heuristicTitle && heuristicTitle !== 'New Chat') {
        return heuristicTitle;
    }
    if (attachmentNames.length > 0) {
        const base = attachmentNames[0].replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        const fromFile = sanitizeGeneratedTitle(base);
        if (fromFile) return fromFile;
    }
    if (!greetingTurn) {
        const fromUser = sanitizeGeneratedTitle(userText);
        if (fromUser) return fromUser;
    }
    const fromReply = sanitizeGeneratedTitle(assistantText);
    if (fromReply && !greetingTurn) return fromReply;
    return greetingTurn ? 'Quick Greeting' : 'Quick Chat';
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve) => {
        if (signal?.aborted) {
            resolve();
            return;
        }
        const timer = globalThis.setTimeout(resolve, ms);
        signal?.addEventListener('abort', () => {
            globalThis.clearTimeout(timer);
            resolve();
        }, { once: true });
    });
}

function buildConversationSnippet(userText: string, assistantText: string, attachmentNames: string[]): string {
    const userPart = (userText || '').trim().slice(0, 400);
    const filesPart = attachmentNames.length > 0 ? `\nAttachments: ${attachmentNames.slice(0, 4).join(', ')}` : '';
    const assistantPart = (assistantText || '').trim().slice(0, 450);
    return `User: ${userPart}${filesPart}\nAssistant: ${assistantPart}`.trim();
}

function applySessionTitle(sessionId: string, title: string, isGreetingTurn: boolean): void {
    const store = useChatStore.getState();
    const session = store.sessions[sessionId];
    if (!session || session.isIncognito) return;

    const currentTitle = (session.title || '').trim();
    const lastProvisional = provisionalGreetingTitles.get(sessionId);
    const lastAuto = autoAssignedTitles.get(sessionId);
    // Respect manual user renames: only update when still untitled or holding an auto title.
    if (currentTitle && currentTitle !== lastProvisional && currentTitle !== lastAuto) return;

    if (isGreetingTurn) provisionalGreetingTitles.set(sessionId, title);
    else provisionalGreetingTitles.delete(sessionId);
    autoAssignedTitles.set(sessionId, title);

    store.updateSession(sessionId, (s) => ({ ...s, title }));
    void chatRecordsApi.saveHeader(sessionId, title).catch(() => {});
}

/**
 * Generates and persists a concise title for an untitled chat (or upgrades a
 * greeting-only title once a substantive exchange arrives).
 */
export async function maybeGenerateChatTitle(params: {
    sessionId: string;
    model?: string;
}): Promise<void> {
    const { sessionId, model } = params;
    const session = useChatStore.getState().sessions[sessionId];
    if (!session || session.isIncognito) return;

    const currentTitle = (session.title || '').trim();
    const provisionalTitle = provisionalGreetingTitles.get(sessionId);
    const shouldGenerate = !currentTitle || (Boolean(provisionalTitle) && currentTitle === provisionalTitle);
    if (!shouldGenerate || inFlightSessions.has(sessionId)) return;

    const msgs = session.messages || [];
    const lastUser = [...msgs].reverse().find((m) => m.sender === 'user');
    const lastAssistant = [...msgs].reverse().find((m) => m.sender === 'assistant');
    if (!lastUser) return;

    const userText = lastUser.text || '';
    const attachmentNames = (lastUser.attachments || []).map((a) => a.name).filter(Boolean);
    const greetingTurn = isTrivialGreeting(userText) && attachmentNames.length === 0;
    // Stopped or failed before the first words: named after the question, and again after the next answer
    if (!lastAssistant?.text?.trim() || lastAssistant.finishReason === 'error') {
        if (!currentTitle) applySessionTitle(sessionId, buildFallbackTitle('', userText, '', attachmentNames, greetingTurn), true);
        return;
    }
    const seedPrompt = [userText.trim(), ...attachmentNames].filter(Boolean).join(' ');
    const heuristic = inferChatTopicAndEmoji(seedPrompt, lastAssistant.text);
    const fallbackTitle = buildFallbackTitle(heuristic.title, userText, lastAssistant.text, attachmentNames, greetingTurn);

    // Guarantee every finished untitled chat leaves "Untitled chat" immediately (0ms).
    if (!currentTitle && fallbackTitle) {
        applySessionTitle(sessionId, fallbackTitle, greetingTurn);
    }

    // Offline / unconfigured-model fallback (keeps mocked fetch tests clean too).
    if (!model) {
        if (currentTitle && heuristic.title && heuristic.title !== 'New Chat') {
            applySessionTitle(sessionId, heuristic.title, greetingTurn);
        }
        return;
    }

    inFlightSessions.add(sessionId);
    const controller = new AbortController();
    const timer = globalThis.setTimeout(() => controller.abort(), AI_TITLE_TIMEOUT_MS);

    try {
        const snippet = buildConversationSnippet(userText, lastAssistant.text, attachmentNames);
        const payload = {
            model,
            messages: [
                {
                    role: 'system' as const,
                    content:
                        'Write a concise 2 to 5 word title for this conversation in the same language as the user. Return only the title with no quotes, markdown, or trailing punctuation.',
                },
                { role: 'user' as const, content: snippet },
            ],
            temporary_chat: 'lite' as const,
            history_mode: 'none' as const,
            think_mode: 'off',
            max_tokens: 120,
            temperature: 0.2,
        };

        let response;
        for (let attempt = 0; attempt < 2; attempt++) {
            try {
                response = await chatApi.createCompletion(payload, controller.signal, AI_TITLE_TIMEOUT_MS);
                break;
            } catch (err) {
                const msg = err instanceof Error ? err.message : String(err);
                const isBusy = /\b429\b|busy|rate/i.test(msg);
                if (attempt === 0 && isBusy && !controller.signal.aborted) {
                    await sleep(RETRY_BUSY_DELAY_MS, controller.signal);
                    continue;
                }
                throw err;
            }
        }

        const rawContent = response?.choices?.[0]?.message?.content;
        const aiText = typeof rawContent === 'string' ? rawContent : '';
        const aiTitle = sanitizeGeneratedTitle(aiText);
        if (aiTitle) {
            applySessionTitle(sessionId, aiTitle, greetingTurn);
            return;
        }
    } catch (err) {
        if (!controller.signal.aborted) {
            console.warn('[chatTitleGenerator] AI title generation failed, keeping fallback:', err);
        }
    } finally {
        globalThis.clearTimeout(timer);
        inFlightSessions.delete(sessionId);
    }

    if (fallbackTitle && (!useChatStore.getState().sessions[sessionId]?.title?.trim() || (heuristic.title && heuristic.title !== 'New Chat'))) {
        applySessionTitle(sessionId, fallbackTitle, greetingTurn);
    }
}
