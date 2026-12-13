import { createElement as h } from 'react';
import { ChatWindowDemo, type ChatWindowDemoProps } from '../demos/ChatDemos';
import type { ComponentDoc, ControlField } from '../types';

const ANSWER = `Each message is drawn by **@cluaiz/ui/chat**, the same components the App chat renders.

- Your text sits in \`UserMessageBubble\`.
- This answer is \`AssistantMessage\` with the text drawn by \`MarkdownRenderer\`.
- The speed line under it is \`MessageTelemetry\` in \`AssistantMessageFooter\`.

\`\`\`ts
import { ChatComposerContent } from '@cluaiz/ui/chat';
\`\`\``;
const THINKING = 'The user asks which parts draw a message. List the bubble, the answer and the footer.';

const DEFAULTS: ChatWindowDemoProps = {
    answer: ANSWER, thinking: THINKING, streamSpeed: 6,
    showThinking: true, showToolCall: true, showSources: true, showTelemetry: true,
    showAttach: true, showModelSelector: true, showEffort: true, showApproval: true, showSend: true,
    isPrivate: false, placeholder: 'Ask AI...',
};

const fields: ControlField[] = [
    { name: 'answer', kind: 'text', default: ANSWER },
    { name: 'thinking', kind: 'text', default: THINKING },
    { name: 'streamSpeed', kind: 'range', min: 1, max: 40, step: 1, default: 6 },
    ...(['showThinking', 'showToolCall', 'showSources', 'showTelemetry', 'showAttach', 'showModelSelector', 'showEffort', 'showApproval', 'showSend', 'isPrivate'] as const)
        .map(name => ({ name, kind: 'boolean' as const, default: DEFAULTS[name] as boolean })),
    { name: 'placeholder', kind: 'text', default: 'Ask AI...' },
];

const CODE = `import {
  ComposerFrame, ChatComposerContent, InlinePromptInput, ChatAttachMenu, ChatModelSelector,
  ChatEffortPopover, ChatApprovalPicker, AssistantMessage, AssistantMessageText, AssistantMessageFooter,
  ThoughtProcessCard, ToolCallAccordion, SourcesList,
} from '@cluaiz/ui/chat';
import { MarkdownRenderer } from '@cluaiz/ui/markdown';

<AssistantMessage>
  <ThoughtProcessCard thinking={m.thinking} />
  <ToolCallAccordion toolCall={m.tool} />
  <AssistantMessageText><MarkdownRenderer content={m.text} /></AssistantMessageText>
  <SourcesList sources={m.sources} />
  <AssistantMessageFooter telemetry={m.telemetry} time={m.time} />
</AssistantMessage>

<ComposerFrame>
  <ChatComposerContent
    input={<InlinePromptInput ref={input} onTextChange={setText} onSubmit={send} />}
    attachOpen={menuOpen} onToggleAttach={toggleMenu}
    attachMenu={<ChatAttachMenu backendTools={tools} selectedSkills={skills} onToggleSkill={toggle}
      onUpload={pickFile} onClose={closeMenu} thinkMode={mode} onChangeThinkMode={setMode}
      isWebSearchInstalled isDeepResearchInstalled={false} />}
    modelSelector={<ChatModelSelector currentModel={model} local={local} cloud={cloud} onPick={pick}
      isModelOpen={open} onToggleOpen={toggle} onClose={close} />}
    effort={<ChatEffortPopover effort={effort} isOpen={effortOpen} onToggle={toggleEffort}
      onClose={closeEffort} onChooseEffort={setEffort} />}
    approval={<ChatApprovalPicker value={approval} onChange={setApproval} />}
    streaming={streaming} canSend={!!text.trim()} onSend={sendNow} onStop={stop}
  />
</ComposerFrame>`;

const doc: ComponentDoc = {
    id: 'chat-window',
    title: 'Chat window',
    group: 'Chat patterns',
    order: 0,
    description: "The App's chat window, drawn by the same @cluaiz/ui/chat components the App uses. Type and press Enter or Send: the answer streams in with its thinking card, a tool call, Markdown text and sources, then the speed line. The + button opens the App's menu (upload, skills, plugins, connectors, thinking mode), and the model, effort and approval pickers open their own popups. Every part is turned on or off by a prop.",
    importLine: "import { ComposerFrame, ChatComposerContent, ChatAttachMenu, ChatModelSelector, ChatEffortPopover } from '@cluaiz/ui/chat';",
    props: [
        { name: 'ChatComposerContent', type: 'component', description: 'Inside of the input box: staging, prompt field, toolbar. Pass a part (attachMenu, modelSelector, approval, effort, voice) to show it; showAttach and showSend hide the + and Send buttons.' },
        { name: 'ChatAttachMenu', type: 'component', description: 'The + menu: upload, skills, plugins, connectors, thinking mode, chat settings. showUpload, showSkills, showPlugins, showConnectors, showThinkMode, showSettings hide rows.' },
        { name: 'ChatModelSelector / ModelPickerList', type: 'components', description: 'Model picker with Local and Cloud tabs and family groups.' },
        { name: 'ChatEffortPopover', type: 'component', description: 'Reasoning effort button and slider popup.' },
        { name: 'ChatApprovalPicker', type: 'component', description: "This chat's tool approval mode." },
        { name: 'ThoughtProcessCard / ToolCallAccordion / SourcesList', type: 'components', description: 'Thinking, tool calls and web sources of an answer.' },
        { name: 'AssistantMessage / AssistantMessageText / AssistantMessageFooter', type: 'components', description: 'The answer, its text and the footer with MessageTelemetry and time.' },
    ],
    examples: [
        { title: 'Chat', code: CODE, render: () => h(ChatWindowDemo, DEFAULTS) },
    ],
    controls: {
        fields,
        render: v => h(ChatWindowDemo, {
            ...DEFAULTS,
            ...Object.fromEntries(fields.map(f => [f.name, v[f.name]])),
            streamSpeed: Number(v.streamSpeed),
        } as ChatWindowDemoProps),
        code: () => CODE,
    },
};

export default doc;
