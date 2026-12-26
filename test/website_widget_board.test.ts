import assert from 'node:assert/strict';
import test from 'node:test';
import { WIDGET_PAGES, WIDGET_STUDIO_TABS, useWidgetNavStore } from '../src/features/website-widget/widgetNavStore.ts';
import {
    INBOX_FILTERS,
    canOperatorReply,
    claimConversationRow,
    filterInboxConversations,
    getInboxDraft,
    orderInboxTimeline,
    releaseConversationRow,
    resolvePinnedSessionId,
    sendInboxAction,
    setInboxDraft,
    type InboxConversationRow,
    type InboxDraftMap,
} from '../src/features/website-widget/pages/inboxLogic.ts';
import {
    buildLeadsCsv,
    escapeCsvCell,
    filterLeads,
    type WidgetLeadRow,
} from '../src/features/website-widget/pages/leadsLogic.ts';
import {
    DEFAULT_WIDGET_AI_POLICY,
    mergeWidgetAiPolicy,
} from '../src/features/website-widget/studio/aiPolicy.ts';
import {
    SETTINGS_SECTIONS,
    runVisitorDelete,
    runVisitorExport,
    validateVisitorId,
} from '../src/features/website-widget/pages/settingsLogic.ts';

test('W1: sidebar pages appear in the exact required order', () => {
    assert.deepEqual(
        WIDGET_PAGES.map(p => p.label),
        ['Overview', 'Inbox', 'Leads', 'Analytics', 'Reports', 'Widget Studio', 'Settings'],
    );
    // What the Studio holds has no second home in the sidebar
    const studio = new Set<string>(WIDGET_STUDIO_TABS.map(t => t.label));
    assert.deepEqual([...studio], ['Launcher', 'Chat window', 'Knowledge', 'Behavior', 'Installation']);
    assert.deepEqual(WIDGET_PAGES.filter(p => studio.has(p.label)), []);
});

test('W1: setPage writes wpage to URL and persists page selection', () => {
    const prevWindow = (globalThis as { window?: unknown }).window;
    let href = 'http://localhost:8011/extensions/cluaiz.website-widget/main';
    const fakeHistory = {
        state: null as unknown,
        replaceState(_s: unknown, _t: string, next: string) {
            href = new URL(next, href).toString();
        },
    };
    (globalThis as { window?: unknown }).window = {
        location: {
            get href() { return href; },
            get search() { return new URL(href).search; },
        },
        history: fakeHistory,
        addEventListener() {},
    };
    try {
        useWidgetNavStore.getState().setPage('inbox');
        assert.equal(useWidgetNavStore.getState().page, 'inbox');
        assert.equal(new URL(href).searchParams.get('wpage'), 'inbox');

        useWidgetNavStore.getState().openStudioTab('behavior');
        assert.equal(useWidgetNavStore.getState().page, 'studio');
        assert.equal(useWidgetNavStore.getState().studioTab, 'behavior');
        assert.equal(new URL(href).searchParams.get('wpage'), 'studio');

        useWidgetNavStore.getState().openStudioTab('install');
        assert.equal(useWidgetNavStore.getState().page, 'studio');
        assert.equal(useWidgetNavStore.getState().studioTab, 'install');
    } finally {
        (globalThis as { window?: unknown }).window = prevWindow;
    }
});

const INBOX_ROWS: InboxConversationRow[] = [
    {
        sessionId: 's-handoff',
        widgetId: 'w1',
        visitorId: 'v1',
        visitorName: 'Riya',
        mode: 'handoff',
        status: 'waiting',
        assigneeUserId: null,
        tags: ['pricing'],
        unreadOperatorCount: 2,
        handoffRequestedAt: '2026-12-25T10:00:00.000Z',
        lastActivityAt: '2026-12-25T10:02:00.000Z',
        updatedAt: '2026-12-25T10:02:00.000Z',
        lastMessage: 'Need human help',
    },
    {
        sessionId: 's-mine',
        widgetId: 'w1',
        visitorId: 'v2',
        visitorName: 'Aman',
        mode: 'human',
        status: 'open',
        assigneeUserId: 'op-me',
        assigneeName: 'Me',
        tags: [],
        unreadOperatorCount: 0,
        handoffRequestedAt: null,
        lastActivityAt: '2026-12-25T10:05:00.000Z',
        updatedAt: '2026-12-25T10:05:00.000Z',
        lastMessage: 'Checking invoice',
    },
    {
        sessionId: 's-other',
        widgetId: 'w1',
        visitorId: 'v3',
        visitorName: 'Kiran',
        mode: 'human',
        status: 'open',
        assigneeUserId: 'op-other',
        assigneeName: 'Sam',
        tags: [],
        unreadOperatorCount: 1,
        handoffRequestedAt: null,
        lastActivityAt: '2026-12-25T10:06:00.000Z',
        updatedAt: '2026-12-25T10:06:00.000Z',
        lastMessage: 'Waiting for Sam',
    },
    {
        sessionId: 's-ai',
        widgetId: 'w1',
        visitorId: 'v4',
        visitorName: 'Dev',
        mode: 'ai',
        status: 'open',
        assigneeUserId: null,
        tags: ['docs'],
        unreadOperatorCount: 0,
        handoffRequestedAt: null,
        lastActivityAt: '2026-12-25T10:07:00.000Z',
        updatedAt: '2026-12-25T10:07:00.000Z',
        lastMessage: 'How does setup work?',
    },
    {
        sessionId: 's-closed',
        widgetId: 'w1',
        visitorId: 'v5',
        visitorName: 'Mira',
        mode: 'ai',
        status: 'closed',
        assigneeUserId: null,
        tags: [],
        unreadOperatorCount: 0,
        handoffRequestedAt: null,
        lastActivityAt: '2026-12-25T09:00:00.000Z',
        updatedAt: '2026-12-25T09:00:00.000Z',
        lastMessage: 'Thanks, solved!',
    },
];

test('W2: inbox filters place Needs human first and filter every queue accurately', () => {
    assert.deepEqual(INBOX_FILTERS.map(f => f.label), ['Needs human', 'Mine', 'AI', 'Closed']);
    assert.deepEqual(filterInboxConversations(INBOX_ROWS, 'needs_human', 'op-me').map(r => r.sessionId), ['s-handoff']);
    assert.deepEqual(filterInboxConversations(INBOX_ROWS, 'mine', 'op-me').map(r => r.sessionId), ['s-mine']);
    assert.deepEqual(filterInboxConversations(INBOX_ROWS, 'ai', 'op-me').map(r => r.sessionId), ['s-ai']);
    assert.deepEqual(filterInboxConversations(INBOX_ROWS, 'closed', 'op-me').map(r => r.sessionId), ['s-closed']);
});

test('W2: claim, release, and claimed-by-somebody-else rules are enforced', () => {
    const claimed = claimConversationRow(INBOX_ROWS[0], 'op-me', 'Me', '2026-12-25T10:10:00.000Z');
    assert.equal(claimed.ok, true);
    if (!claimed.ok) return;
    assert.equal(claimed.row.mode, 'human');
    assert.equal(claimed.row.assigneeUserId, 'op-me');
    assert.equal(claimed.row.unreadOperatorCount, 0);
    assert.equal(canOperatorReply(claimed.row, 'op-me').allowed, true);

    // Claimed by somebody else cannot be replied to, claimed, or released by me.
    const otherRow = INBOX_ROWS[2];
    const replyCheck = canOperatorReply(otherRow, 'op-me');
    assert.equal(replyCheck.allowed, false);
    assert.match(replyCheck.reason, /Claimed by somebody else/);
    assert.equal(claimConversationRow(otherRow, 'op-me').ok, false);
    assert.equal(releaseConversationRow(otherRow, 'op-me').ok, false);

    // Unclaimed row cannot be replied to before claim.
    assert.equal(canOperatorReply(INBOX_ROWS[0], 'op-me').allowed, false);

    // Release returns the chat cleanly to AI.
    const released = releaseConversationRow(claimed.row, 'op-me', '2026-12-25T10:15:00.000Z');
    assert.equal(released.ok, true);
    if (!released.ok) return;
    assert.equal(released.row.mode, 'ai');
    assert.equal(released.row.assigneeUserId, null);
});

const LEAD_ROWS: WidgetLeadRow[] = [
    {
        id: 'l1',
        visitorId: 'v1',
        sessionId: 's-1',
        name: 'Asha, Sharma',
        phone: '+91 90000 11111',
        need: 'Wants "Enterprise" plan',
        stage: 'new',
        nextFollowUpAt: '2026-12-28',
        createdAt: '2026-12-25T08:00:00.000Z',
        updatedAt: '2026-12-25T08:00:00.000Z',
    },
    {
        id: 'l2',
        visitorId: 'v2',
        sessionId: 's-2',
        name: '=HYPERLINK("https://evil.example","Click")',
        phone: '+91 90000 22222',
        need: 'Website chat quote',
        stage: 'in_discussion',
        nextFollowUpAt: '2026-12-29',
        createdAt: '2026-12-25T09:00:00.000Z',
        updatedAt: '2026-12-25T09:00:00.000Z',
    },
];

test('W3: leads filter, search, and CSV escaping handle comma, quote, and formula prefix', () => {
    assert.deepEqual(filterLeads(LEAD_ROWS, 'new').map(r => r.id), ['l1']);
    assert.deepEqual(filterLeads(LEAD_ROWS, 'discussion').map(r => r.id), ['l2']);
    assert.deepEqual(filterLeads(LEAD_ROWS, 'all', 'enterprise').map(r => r.id), ['l1']);
    assert.deepEqual(filterLeads(LEAD_ROWS, 'all', '22222').map(r => r.id), ['l2']);

    assert.equal(escapeCsvCell('Asha, Sharma'), '"Asha, Sharma"');
    assert.equal(escapeCsvCell('Wants "Enterprise" plan'), '"Wants ""Enterprise"" plan"');
    assert.equal(
        escapeCsvCell('=HYPERLINK("https://evil.example","Click")'),
        '"\'=HYPERLINK(""https://evil.example"",""Click"")"',
    );
    const csv = buildLeadsCsv(LEAD_ROWS);
    assert.match(csv, /^Name,Phone,Need,Stage,Next follow-up,Chat session ID\r\n/);
    assert.ok(csv.includes('"Asha, Sharma"'));
    assert.ok(csv.includes('"Wants ""Enterprise"" plan"'));
    assert.ok(csv.includes('"\'=HYPERLINK(""https://evil.example"",""Click"")"'));
});

test('W4: old saved replies are preserved and inserted cleanly into the Inbox reply box', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const { insertSavedReplyText } = await import('../src/features/website-widget/pages/inboxLogic.ts');
    const legacySaved = [
        { id: 'rep-old-1', title: 'Refund policy', body: 'Full refund within 30 days.', updatedAt: '2026-12-01T00:00:00.000Z' },
        { id: 'rep-old-2', title: 'Pricing', body: 'Starter is free.', updatedAt: '2026-12-02T00:00:00.000Z' },
    ];
    // Simulate round-trip through widget.json savedReplies field.
    const parsed = JSON.parse(JSON.stringify({ schemaVersion: 1, projectId: 'p1', scriptUrl: '', studioConfig: { window: {} }, savedReplies: legacySaved }));
    assert.deepEqual(parsed.savedReplies, legacySaved);

    // Insert into empty reply draft and non-empty reply draft.
    assert.equal(insertSavedReplyText('', legacySaved[0]), 'Full refund within 30 days.');
    assert.equal(insertSavedReplyText('Hello!', legacySaved[1]), 'Hello!\nStarter is free.');

    // Verify saved replies live inside InboxPage and NOT in LeadsPage.
    const inboxSrc = fs.readFileSync(path.resolve('src/features/website-widget/pages/InboxPage.tsx'), 'utf8');
    const leadsSrc = fs.readFileSync(path.resolve('src/features/website-widget/pages/LeadsPage.tsx'), 'utf8');
    assert.ok(inboxSrc.includes('insertSavedReplyText'));
    assert.ok(inboxSrc.includes('Saved replies'));
    assert.equal(leadsSrc.includes('onSaveReplies'), false);
    assert.equal(leadsSrc.includes('New saved reply'), false);
});

test('W5: AI behaviour policy saves/reloads cleanly and old widget.json without fields still opens', () => {
    // Old widget.json without behavior.ai.policy opens with safe defaults.
    const fromMissing = mergeWidgetAiPolicy(undefined);
    assert.deepEqual(fromMissing, DEFAULT_WIDGET_AI_POLICY);

    // Partial legacy object preserves defaults for omitted keys.
    const fromPartial = mergeWidgetAiPolicy({ askPhone: true, consentText: 'We keep data private.' });
    assert.equal(fromPartial.askName, true);
    assert.equal(fromPartial.askPhone, true);
    assert.equal(fromPartial.askNeed, true);
    assert.equal(fromPartial.consentText, 'We keep data private.');
    assert.equal(fromPartial.officeHoursStart, '09:00');

    // Full save + reload round-trip preserves all 6 requirement groups.
    const saved = {
        askName: true,
        askPhone: true,
        askNeed: false,
        mustNotAnswer: 'Never quote unreleased prices.',
        handoverTrigger: 'When the visitor asks for billing.',
        officeHoursEnabled: true,
        officeHoursStart: '10:00',
        officeHoursEnd: '19:00',
        officeHoursDays: 'Mon-Sat',
        officeHoursTimezone: 'Asia/Kolkata',
        outsideOfficeHoursText: 'Back at 10 AM IST.',
        consentText: 'Agree before sharing phone?',
    };
    const reloaded = mergeWidgetAiPolicy(JSON.parse(JSON.stringify(saved)));
    assert.deepEqual(reloaded, saved);
});

test('FIX1: InboxPage separates reply/note drafts per chat, pins open chat, guards missing/failing handlers, orders timeline, and uses leadStageLabel', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const inboxSrc = fs.readFileSync(path.resolve('src/features/website-widget/pages/InboxPage.tsx'), 'utf8');

    // 1. Separate draft per mode (no shared single draft string).
    assert.equal(/\bconst \[draft,\s*setDraft\]\s*=\s*useState\(['"]['"]\)/.test(inboxSrc), false, 'FIX1-1: shared draft state must be replaced by per-chat per-mode drafts');
    // 2. Per-chat draft map.
    assert.ok(inboxSrc.includes('getInboxDraft') && inboxSrc.includes('setInboxDraft'), 'FIX1-2: must use per-chat, per-mode draft helpers');
    // 3. Pinned open chat (does not silently swap to visibleRows[0] when order changes).
    assert.ok(inboxSrc.includes('resolvePinnedSessionId'), 'FIX1-3: must pin open chat via resolvePinnedSessionId');
    // 4. Missing/failing handlers keep draft and show error.
    assert.ok(inboxSrc.includes('sendInboxAction'), 'FIX1-4: must guard missing/failing handlers via sendInboxAction');
    assert.ok(inboxSrc.includes('catch ('), 'FIX1-4: Claim/Release/Save reply must catch errors and keep state');
    // 5. Messages and private notes ordered chronologically.
    assert.ok(inboxSrc.includes('orderInboxTimeline'), 'FIX1-5: must order messages and private notes by time');
    // 6. Lead stage formatted with leadStageLabel.
    assert.ok(inboxSrc.includes('leadStageLabel('), 'FIX1-6: must render leadStageLabel');
});

test('FIX1 behavioral tests: separate drafts, per-chat drafts, pinned chat, missing/failing handlers, ordered timeline', async () => {
    // 1 & 2: Separate reply and note drafts, isolated per conversation.
    let drafts: InboxDraftMap = {};
    drafts = setInboxDraft(drafts, 's-mine', 'note', 'Internal pricing check');
    drafts = setInboxDraft(drafts, 's-mine', 'reply', 'Hi Aman, checking now');
    drafts = setInboxDraft(drafts, 's-other', 'reply', 'Draft for Kiran');
    assert.equal(getInboxDraft(drafts, 's-mine', 'note'), 'Internal pricing check');
    assert.equal(getInboxDraft(drafts, 's-mine', 'reply'), 'Hi Aman, checking now');
    assert.equal(getInboxDraft(drafts, 's-other', 'reply'), 'Draft for Kiran');
    assert.equal(getInboxDraft(drafts, 's-other', 'note'), '');

    // 3: Pinned chat stays open even when a new conversation arrives first in visibleRows.
    const arrivedFirst: InboxConversationRow = {
        ...INBOX_ROWS[0],
        sessionId: 's-new-top',
        lastActivityAt: '2026-12-25T11:00:00.000Z',
    };
    assert.equal(
        resolvePinnedSessionId('s-mine', [arrivedFirst, ...INBOX_ROWS], [arrivedFirst, INBOX_ROWS[0]]),
        's-mine',
    );
    // Falls back to first visible row only if the pinned chat is removed.
    assert.equal(
        resolvePinnedSessionId('s-deleted', [arrivedFirst, ...INBOX_ROWS], [arrivedFirst, INBOX_ROWS[0]]),
        's-new-top',
    );

    // 4: Missing handlers refuse without clearing draft; failing handler keeps draft and returns error.
    const missingReply = await sendInboxAction({
        active: INBOX_ROWS[1],
        mode: 'reply',
        draft: 'Hello Aman',
        currentUserId: 'op-me',
        readOnly: false,
    });
    assert.equal(missingReply.ok, false);
    if (!missingReply.ok) assert.equal(missingReply.keepDraft, true);

    const missingNote = await sendInboxAction({
        active: INBOX_ROWS[1],
        mode: 'note',
        draft: 'Private note',
        currentUserId: 'op-me',
        readOnly: false,
    });
    assert.equal(missingNote.ok, false);
    if (!missingNote.ok) assert.equal(missingNote.keepDraft, true);

    const failedReply = await sendInboxAction({
        active: INBOX_ROWS[1],
        mode: 'reply',
        draft: 'Keep me on error',
        currentUserId: 'op-me',
        readOnly: false,
        onReply: async () => { throw new Error('Network down'); },
    });
    assert.deepEqual(failedReply, { ok: false, error: 'Network down', keepDraft: true });

    const sentTargets: Array<{ sessionId: string; text: string }> = [];
    const okReply = await sendInboxAction({
        active: INBOX_ROWS[1],
        mode: 'reply',
        draft: 'Sent safely',
        currentUserId: 'op-me',
        readOnly: false,
        onReply: async (sid, text) => { sentTargets.push({ sessionId: sid, text }); },
    });
    assert.deepEqual(okReply, { ok: true, sessionId: 's-mine', mode: 'reply' });
    assert.deepEqual(sentTargets, [{ sessionId: 's-mine', text: 'Sent safely' }]);

    // 5: Messages and private notes are interleaved chronologically by timestamp.
    const timeline = orderInboxTimeline(
        [
            { id: 'm1', role: 'visitor', text: 'First', createdAt: '2026-12-25T10:00:00.000Z' },
            { id: 'm3', role: 'operator', text: 'Third', createdAt: '2026-12-25T10:02:00.000Z' },
        ],
        [
            { id: 'n2', role: 'note', text: 'Second (note)', createdAt: '2026-12-25T10:01:00.000Z' },
        ],
    );
    assert.deepEqual(timeline.map(m => m.id), ['m1', 'n2', 'm3']);
});

test('W6: Reports shows honest empty states and Settings reuses InstallPage and guards privacy actions', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');

    assert.deepEqual(
        SETTINGS_SECTIONS.map(s => s.label),
        ['Install code', 'Team', 'Notifications', 'Privacy'],
    );
    assert.equal(validateVisitorId('   ').ok, false);
    assert.equal(validateVisitorId('vis_123').ok, true);

    const missingExport = await runVisitorExport({ visitorId: 'vis_123', readOnly: false });
    assert.equal(missingExport.ok, false);
    if (!missingExport.ok) assert.match(missingExport.error, /widgets\.visitor_export/);

    const missingDelete = await runVisitorDelete({ visitorId: 'vis_123', readOnly: false });
    assert.equal(missingDelete.ok, false);
    if (!missingDelete.ok) assert.match(missingDelete.error, /widgets\.visitor_delete/);

    const viewerExport = await runVisitorExport({
        visitorId: 'vis_123',
        readOnly: true,
        onExportVisitor: async () => ({ id: 'vis_123' }),
    });
    assert.equal(viewerExport.ok, false);

    const okExport = await runVisitorExport({
        visitorId: 'vis_123',
        readOnly: false,
        onExportVisitor: async id => ({ visitorId: id }),
    });
    assert.deepEqual(okExport, { ok: true, data: { visitorId: 'vis_123' } });

    const okDelete = await runVisitorDelete({
        visitorId: 'vis_123',
        readOnly: false,
        onDeleteVisitor: async () => true,
    });
    assert.deepEqual(okDelete, { ok: true, data: true });

    const reportsSrc = fs.readFileSync(path.resolve('src/features/website-widget/pages/ReportsPage.tsx'), 'utf8');
    const settingsSrc = fs.readFileSync(path.resolve('src/features/website-widget/pages/SettingsPage.tsx'), 'utf8');
    assert.ok(reportsSrc.includes('Chats'));
    assert.ok(reportsSrc.includes('Leads'));
    assert.ok(reportsSrc.includes('Handovers'));
    assert.ok(reportsSrc.includes('Questions without an answer'));
    assert.ok(reportsSrc.includes('widgets.overview'));
    assert.ok(settingsSrc.includes('<InstallPage'));
    assert.ok(settingsSrc.includes('runVisitorExport'));
    assert.ok(settingsSrc.includes('runVisitorDelete'));
});
