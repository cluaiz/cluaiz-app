import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { serializeStagedAttachments } from '../src/features/chat/utils/attachmentSerializer';
import { extractSnippetPartText, formatSnippetPart } from '../src/features/chat/utils/pastedSnippet';
import { toWindowMessage } from '../src/features/chat/utils/toWindowMessage';
import { releaseFeatures } from '../src/core/releaseFeatures';

test('serializeStagedAttachments saves UTF-8 previewUrl for pasted snippets and toWindowMessage decodes it', async () => {
    const pasted = 'At each 08:00 and 19:00 run search\nLine 2: हिन्दी पाठ 843 B';
    const name = 'Pasted: "At each 08:00 and 19:00..."';
    const serialized = await serializeStagedAttachments([
        { id: 'snip-1', name, size: new TextEncoder().encode(pasted).length, type: 'text/plain', isPastedText: true, pastedContent: pasted },
    ], 'Cluaiz buyer search');

    assert.equal(serialized.attachmentsMeta.length, 1);
    assert.ok(serialized.attachmentsMeta[0].previewUrl?.startsWith('data:text/plain;base64,'));

    const windowMsg = toWindowMessage({
        id: 'u1',
        sender: 'user',
        text: 'Cluaiz buyer search',
        timestamp: 1,
        parts: serialized.parts,
        attachments: serialized.attachmentsMeta,
    } as any, 0, { streaming: false });

    assert.equal(windowMsg.attachments?.[0]?.pastedContent, pasted);
});

test('toWindowMessage recovers legacy sent pasted snippets that only saved // Snippet text parts', () => {
    const pasted = 'At each 08:00 and 19:00 check leads';
    const name = 'Pasted: "At each 08:00 an..."';
    const parts = [
        { type: 'text' as const, text: formatSnippetPart(name, pasted) },
        { type: 'text' as const, text: 'Cluaiz buyer search' },
    ];
    assert.equal(extractSnippetPartText(parts, name), pasted);

    const windowMsg = toWindowMessage({
        id: 'u-legacy',
        sender: 'user',
        text: 'Cluaiz buyer search',
        timestamp: 1,
        parts,
        attachments: [{ name, size: 843, type: 'text/plain' }],
    } as any, 0, { streaming: false });

    assert.equal(windowMsg.attachments?.[0]?.pastedContent, pasted);
    assert.ok(windowMsg.attachments?.[0]?.previewUrl?.startsWith('data:text/plain;base64,'));
});

test('automation navigation switch is enabled for sidebar and router', () => {
    assert.equal(releaseFeatures.automation, true);
});

test('staged pasted preview is editable only while staged and desktop allows HTML5 drag-drop unpack', () => {
    const root = typeof __dirname === 'string' ? path.resolve(__dirname, '..') : process.cwd();
    const modalSource = fs.readFileSync(path.join(root, 'src/features/library/components/AssetPreviewModal.tsx'), 'utf8');
    const deckSource = fs.readFileSync(path.join(root, 'packages/ui/src/chat/AttachmentStagingDeck.tsx'), 'utf8');
    const tauriConf = JSON.parse(fs.readFileSync(path.join(root, 'app/src-tauri/tauri.conf.json'), 'utf8'));

    assert.match(modalSource, /const canEdit = Boolean\(asset\.staged && asset\.onUpdateContent\);/);
    assert.match(modalSource, /readOnly=\{!canEdit\}/);
    assert.match(deckSource, /onUpdateContent:\s*onRemove && item\.isPastedText \? onUpdateContent : undefined/);
    assert.match(deckSource, /if \(type\?\.startsWith\('text\/'\) \|\| \/\^Pasted:\/i\.test\(name\)\) return 'txt';/);
    assert.equal(tauriConf.app.windows[0].dragDropEnabled, false);
});
