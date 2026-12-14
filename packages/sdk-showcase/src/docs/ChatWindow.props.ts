import type { PropDoc } from '../types';

type Row = [name: string, type: string, def: string | undefined, description: string];
const fn = 'function';
const node = 'ReactNode';
const items = (args: string) => `ChatMenuItem[] | ((defaults: ChatMenuItem[]${args}) => ChatMenuItem[])`;

/**
 * Every prop of ChatWindow, including the ones it passes to its children (header, message view, menus, composer).
 * "Shown with X" is the show rule (chatPart in @cluaiz/ui/chat): the part is drawn when its show prop is not false
 * and X is given; leave X out and the part hides (or, where it says so, is disabled) on its own.
 */
export const ROWS: Row[] = [
    // Window
    ['background', 'string', 'var(--bg-primary)', 'Any CSS background for the window.'],
    ['className / style', 'string / CSSProperties', undefined, 'On the window element.'],
    ['overlay', node, undefined, 'Drawn over the window (popups, side panels).'],
    // Header
    ['showHeader', 'boolean', 'true', 'The top bar.'],
    ['header', node, undefined, 'Your own header in place of ChatWindowHeader.'],
    ['modelPlacement', "'header' | 'composer' | 'none'", "'header'", 'Where the model selector sits.'],
    ['models', 'ChatWindowModels', undefined, 'currentModel, currentLogo, local, cloud, logos, loading, error, onRetry, onPick, onOpenModelsPage. Selector shown with models; disabled when local and cloud are both empty (and not loading, no error).'],
    ['modelSelector', node, undefined, 'Your own selector in place of ChatModelSelector.'],
    ['modelStatus', node, undefined, 'Next to the model (a loaded-model line or Unload).'],
    ['showSearch', 'boolean', 'true', 'Search this chat (menu row, Ctrl+F, the field). Shown with messages (or your own messageList).'],
    ['showFilters', 'boolean', 'true', 'The filter menu of the search field (what a message holds, starred, reactions, date).'],
    ['showSearchHighlight', 'boolean', 'true', 'Marks every hit of the search words in the shown messages.'],
    ['searchShortcut', 'boolean', 'true', 'Ctrl+F opens and closes the search while it is shown.'],
    ['showMenu', 'boolean', 'true', 'The ... menu; hidden while it has no rows.'],
    ['menuItems', 'ChatWindowMenuItem[] | ((defaults) => ChatWindowMenuItem[])', '[]', 'Rows of the ... menu: a list added after Search, or a function of the built-in rows (search) to hide, reorder or add.'],
    ['showPrivateToggle / onPrivateChange', 'boolean / (isPrivate: boolean) => void', 'true / -', 'The private-chat (ghost) button; shown with onPrivateChange. It reads isPrivate.'],
    ['privateToggleWhen', "'new-chat' | 'always'", "'new-chat'", 'The private toggle shows only on a chat with no messages (or while private), or always.'],
    ['headerEnd', node, undefined, 'After the ... menu.'],
    ['showPaneToggle / paneOpen / paneSide / paneLabel / onPaneToggle', "boolean / boolean / 'left' | 'right' / string / function", "false / false / 'right' / 'project files' / -", 'A side-pane toggle; shown when showPaneToggle is true and onPaneToggle is given.'],
    ['showClose / onClose', 'boolean / function', 'true / -', 'The close button; shown with onClose.'],
    // List
    ['messages', 'ChatWindowMessage[]', '[]', 'id, role, text, time, date, attachments, thinking, thinkingDuration, toolCalls, sources, telemetry, streaming, waitingLabel, starred, pinned, reactions, replyTo, failed, onRetry, modelLoad, approvals, highlights, compaction. A part left out of a message is not drawn.'],
    ['messageList', node, undefined, 'Your own list (it then owns scrolling and the scroll button).'],
    ['renderMessage', '(message, index, row) => ReactNode', undefined, 'Draw each message yourself; row has the menu and selection handlers.'],
    ['renderMarkdown', '(text: string) => ReactNode', 'MarkdownRenderer', 'Draws message text.'],
    ['listTop', node, undefined, 'Over the list (replaces the built-in sound bar).'],
    ['listRef / listEndRef', 'Ref<HTMLDivElement>', undefined, 'The scrolling element and the empty element after the last message.'],
    ['onListScroll / onListContextMenu', fn, undefined, 'Scroll and right-click on the list.'],
    ['showMinimap / minimapId / minimapMessages / loadPreview', 'boolean / string | null / ChatMinimapMessage[] / function', 'true', 'The minimap rail beside the scrollbar, its bookmark key, its messages and file previews.'],
    ['showEmptyState / emptyState', 'boolean / ReactNode', 'no messages / DynamicGreeting', 'The empty view with the floating composer: the App greeting (PrivateGreeting while private), or your own node. The ... menu and close show only once the chat has messages.'],
    ['showScrollToBottom / scrollButton', 'boolean / { show, unreadCount?, onClick }', 'true', 'The scroll-to-bottom button, built in or driven by you.'],
    // Message parts
    ['showAttachments', 'boolean', 'true', 'File cards of a message; shown with message.attachments.'],
    ['showThinking', 'boolean', 'true', 'The thought card; shown with message.thinking.'],
    ['showTools', 'boolean', 'true', 'Tool call rows; shown with message.toolCalls.'],
    ['showSources', 'boolean', 'true', 'Sources under a finished answer; shown with message.sources.'],
    ['showTelemetry', 'boolean', 'true', 'The speed line; shown with message.telemetry.'],
    ['showTime', 'boolean', 'true', 'The time; shown with message.time.'],
    ['showReactions', 'boolean', 'true', 'Reactions under a message; shown with message.reactions.'],
    ['showSpeaker / onSpeak / speakingId', 'boolean / (message) => void / string', 'true', 'Read aloud under an answer; shown with onSpeak, or the browser speechSynthesis when the sound bar is built in.'],
    ['showAudioDeck / audio', 'boolean / ChatAudioDeckProps & { messageId }', 'true', 'The sound bar over the list after Read aloud; audio drives it from your own TTS.'],
    ['showModelLoad', 'boolean', 'true', 'ModelLoadCard; shown with message.modelLoad (steps or plan).'],
    ['showApprovals', 'boolean', 'true', 'PermissionApprovalCard per tool call; shown with message.approvals.'],
    ['showCompaction', 'boolean', 'true', 'CompactionCard row; shown with message.compaction.'],
    ['onPreviewAttachment', '(asset) => void', undefined, 'A file card (message or staged) was clicked.'],
    // Menus
    ['showMessageMenu', 'boolean', 'true', 'Right-click on a message opens its menu.'],
    ['messageMenuItems', items(', message, index'), undefined, 'Rows of both message menus: hide, reorder or add.'],
    ['userMessageMenuItems', items(', message, index'), undefined, 'Rows of the menu on your own messages (after messageMenuItems): Edit, Reply, Copy, Pin, Star, Select, Delete. No reactions.'],
    ['assistantMessageMenuItems', items(', message, index'), undefined, 'Rows of the menu on answers (after messageMenuItems): Reply, Copy, Read aloud, Retry, Pin, Star, Select, Delete.'],
    ['showMessageMenuReactions / onMessageReact', 'boolean / (emoji, message, index) => void', 'true / -', 'The reactions row, on answers only; shown with onMessageReact.'],
    ['onMessageAction', '(action, message, index) => void', undefined, 'Edit, Reply, Pin, Star and Delete rows; shown with it. Copy and Select work on their own.'],
    ['canEditMessage', '(message, index) => boolean', undefined, 'Edit on your own message when it returns true.'],
    ['readOnly', 'boolean', 'false', 'Only Copy and Select in the message menu; no reactions, no Reply, no Delete.'],
    ['showChatMenu / onChatAction / chatMenu', 'boolean / (action) => void / { isArchived, isPrivateChat, allowArchive }', 'true', 'Right-click outside a message: AI Memory, Conversation Memory, Context Diagnostics, Archive, Close chat. Shown with onChatAction or chatMenuItems.'],
    ['chatMenuItems', items(''), undefined, 'Rows of the chat menu.'],
    ['showSelectionPopover / onReplySelection', 'boolean / function', 'true', 'Copy and Reply over selected text; Reply shown with onReplySelection.'],
    ['selectionMenuItems', items(', text, messageIndex'), undefined, 'Buttons of the selection popover.'],
    ['showSelectionBar / selecting / onSelectingChange / selectedIndices / onSelectedIndicesChange', 'boolean / boolean / function / number[] / function', 'true', 'Selection mode and the "N Selected" bar, controlled or own state.'],
    ['onDeleteMessages', '(indices) => void', undefined, 'Delete in the selection bar; shown with it.'],
    // Composer
    ['showComposer / composer', 'boolean / ReactNode', 'true', 'The composer, or your own.'],
    ['placeholder', 'string', "'Ask AI...'", 'Prompt field placeholder.'],
    ['onSend / onStop / streaming / disabled', 'function / function / boolean / boolean', '- / - / false / false', 'Send is disabled without onSend; Stop shows while streaming.'],
    ['isPrivate', 'boolean', 'false', 'Private chat: dashed composer border; the private toggle reads it.'],
    ['mentionItems', 'MentionItem[]', 'the tools', 'The @ list in the field; by default the skills, plugins and connectors of tools.'],
    ['showAttach / attachMenu', 'boolean / ReactNode', 'true', 'The + button; shown when the menu has anything (upload, a tools list, thinking mode, settings, attachMenuItems) or with your own attachMenu.'],
    ['attachMenuItems', items(''), undefined, 'Rows of the + menu (upload, skills, plugins, mcp, think_mode, settings). A built-in row passed back keeps its submenu.'],
    ['tools', '{ skills?, plugins?, mcp? }', undefined, 'Each + menu section shows only with its list.'],
    ['onUpload', fn, undefined, 'Upload File row with your own picker; shown with it.'],
    ['onFiles', '(files: File[]) => void', undefined, 'Upload File row with the built-in picker; gets the picked or dropped files.'],
    ['accept', 'string', 'every file', "File types the built-in picker allows: 'image/*', 'video/*', '.pdf'."],
    ['multiple', 'boolean', 'true', 'More than one file per pick.'],
    ['modelInputs', '{ isCloud?, vision?, inputs?, maxFileBytes?, pdfLimitBytes?, fileInputDocs?, docs? }', undefined, "What the chosen model reads. Sets the picker's file types (unless accept is given), drops files it cannot read or over maxFileBytes, and fills the Upload row: inputs, file limit, docs links, Docs only."],
    ['showUploadInfo', 'boolean', 'true', 'The Upload row info from modelInputs; false keeps only the Upload File row.'],
    ['onFilesRejected', "(files, reason: 'type' | 'size') => void", undefined, 'Files left out by modelInputs, to tell the user.'],
    ['onPasteLargeText', '(text) => boolean', undefined, 'A long paste becomes a pasted-text file; return true when you took it.'],
    ['textOnly', 'boolean | string', 'false', 'The + button is disabled, with this title.'],
    ['toolLogo', '(id, iconSvg, fallback) => ReactNode', 'section icon', 'A tool logo in the + menu, the @ list and the skill chip.'],
    ['attachMode', "'menu' | 'picker'", "'menu'", "'picker': the + button opens the file picker straight away, no menu."],
    ['onBrowseTools', "(section: 'skills' | 'plugins' | 'mcp') => void", undefined, 'Browse rows in the submenus.'],
    ['thinkMode / onThinkModeChange', "'auto' | 'on' | 'off' / function", "own state 'auto'", 'Thinking Mode in the + menu; shown with onThinkModeChange.'],
    ['showSettings / onOpenSettings / chatSettings / onChatSettingsChange', 'boolean / function / ChatSamplingSettings / function', 'true', 'Chat settings row and the effort popover button; shown with onOpenSettings (your screen) or onChatSettingsChange (ChatSettingsDialog).'],
    ['showApproval / approval / onApprovalChange', 'boolean / ChatApprovalMode / function', 'true', 'The approval picker; shown with onApprovalChange.'],
    ['showEffort / effort / onEffortChange', 'boolean / string | number / function', "true / own 'medium'", 'The effort popover; shown with onEffortChange.'],
    ['showVoice / voice / voiceActive / voiceLevel / onVoiceStart / onVoiceStop', 'boolean / ReactNode / boolean / number / function / function', 'true', 'Voice input; shown with your voice node or onVoiceStart.'],
    ['showSend', 'boolean', 'true', 'The Send / Stop button.'],
    ['attachments / onRemoveAttachment / onExpandPastedText / onDropFiles', 'StagedAttachment[] / function', '[]', 'The staging deck above the field (shown with files); drop files on the box with onDropFiles.'],
    ['approvals', node, undefined, 'Cards on top of the box for calls waiting for approval.'],
    ['editing / onCancelEdit', '{ messageIndex, text } | null / function', 'null', 'Edit card on top of the box.'],
    ['replyingTo / onCancelReply / onJumpToReplyTarget', '{ text, messageIndex, type? } | null / function', 'null', 'Reply card on top of the box.'],
    ['queue / onSteer / onEditQueued / onRemoveQueued', 'ChatQueuedPrompt[] / function', '[]', 'Queued prompt cards.'],
    ['offline', '{ loading?, message?, onRetry } | null', 'null', 'Engine offline line with Retry over the field.'],
    // Bottom
    ['showContext / context / contextMeter', 'boolean / ChatContextMeterProps / ReactNode', 'true', 'The context line under the composer; shown with context (or your own contextMeter).'],
    ['showContextDetails / contextDetails', 'boolean / ContextWindowPopoverProps', 'true', 'The context popup; shown with contextDetails.'],
    ['bottomBar', node, undefined, 'Replaces the whole bottom area.'],
];

export const CHAT_WINDOW_PROPS: PropDoc[] = ROWS.map(([name, type, def, description]) => ({ name, type, default: def, description }));
