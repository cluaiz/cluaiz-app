import { useEffect, type RefObject } from 'react';
import type { ChatWindowComposerHandle } from '@cluaiz/ui/chat';
import type { SendChatOptions } from '../../../core/engine';
import { chatComposerOptions } from '../utils/chatRequest';
import { activeChatControls } from '../../../store/chat/activeChatControls';

export type ChatPreviewOptionsRef = RefObject<(() => SendChatOptions) | null>;

/** Exposes current composer options on demand, without a second state store or network read. */
export function useChatPreviewOptions(
    target: ChatPreviewOptionsRef | undefined,
    composer: RefObject<Pick<ChatWindowComposerHandle, 'getContent'> | null>,
    model: string | null | undefined,
    thinkMode: string,
    effort: string | number,
) {
    useEffect(() => {
        if (!target) return;
        const read = () => chatComposerOptions(model, thinkMode, effort, composer.current?.getContent().skills ?? [], activeChatControls());
        (target as { current: (() => SendChatOptions) | null }).current = read;
        return () => { if (target.current === read) (target as { current: (() => SendChatOptions) | null }).current = null; };
    }, [target, composer, model, thinkMode, effort]);
}
