import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CALL_GUARD_MS, callClickCounts, composerSlot } from '../packages/ui/src/chat/composerSlot';
import { ComposerSendButton } from '../packages/ui/src/chat/ComposerToolbar';

// Bundle and run as test/README.md says for chat_send.test.ts, with --jsx=automatic.

test('the round button: Stop while streaming, Send with content, Call when empty', () => {
    assert.equal(composerSlot({ canCall: true }), 'call');
    assert.equal(composerSlot({ canCall: true, canSend: true }), 'send');
    assert.equal(composerSlot({ canCall: true, streaming: true }), 'stop');
    assert.equal(composerSlot({ canCall: true, streaming: true, canSend: true }), 'stop');
});

test('without calls the button is what it was: a Send button', () => {
    assert.equal(composerSlot({}), 'send');
    assert.equal(composerSlot({ canSend: true }), 'send');
    const html = renderToStaticMarkup(<ComposerSendButton />);
    assert.match(html, /title="Type a message to send"/);
    assert.match(html, /disabled=""/);
});

test('a click right after the button became Call starts nothing', () => {
    assert.equal(callClickCounts(1000, 1000), false);
    assert.equal(callClickCounts(1000 + CALL_GUARD_MS - 1, 1000), false);
    assert.equal(callClickCounts(1000 + CALL_GUARD_MS, 1000), true);
    assert.equal(callClickCounts(5, null), true);
});

test('the drawn button follows the rule and keeps one size class', () => {
    const draw = (props: React.ComponentProps<typeof ComposerSendButton>) => renderToStaticMarkup(<ComposerSendButton onCall={() => {}} {...props} />);
    const call = draw({}), send = draw({ canSend: true }), stop = draw({ streaming: true });
    assert.match(call, /aria-label="Start a voice call"/);
    assert.doesNotMatch(call, /disabled=""/);
    assert.match(send, /title="Send message"/);
    assert.match(stop, /title="Stop generating"/);
    for (const html of [call, send, stop]) assert.match(html, /ui-chat-icon/);
    assert.match(draw({ callDisabled: true }), /disabled=""/);
});
