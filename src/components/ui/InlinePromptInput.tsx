import { forwardRef } from 'react';
import {
    InlinePromptInput as UiInlinePromptInput,
    type InlinePromptInputHandle,
    type InlinePromptInputProps,
} from '@cluaiz/ui/chat';
import { ContextChip } from '../connected/ContextChip';

export type { ActiveMountedChip, InlineChipData, InlinePromptInputHandle, InlinePromptInputProps, MentionItem } from '@cluaiz/ui/chat';

/** The chat prompt field from @cluaiz/ui/chat, with the App's ContextChip (hover preview, open in workspace) as its chip. */
export const InlinePromptInput = forwardRef<InlinePromptInputHandle, InlinePromptInputProps>((props, ref) => (
    <UiInlinePromptInput
        ref={ref}
        renderChip={({ id, data, onRemove }) => (
            <ContextChip id={id} type={data.type} name={data.name} rawPath={data.rawPath}
                lineRange={data.lineRange} icon={data.icon} onRemove={onRemove} />
        )}
        {...props}
    />
));

InlinePromptInput.displayName = 'InlinePromptInput';
