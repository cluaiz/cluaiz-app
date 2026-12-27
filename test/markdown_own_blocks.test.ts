// Bundle as chat_waiting_send.test.ts (see test/README.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ownBlock } from '../src/components/connected/MarkdownRenderer';

test('only a block that the page names is drawn by the page; a language named like a part of every object stays code', () => {
    const reply = (value: string) => value;
    assert.equal(ownBlock({ reply }, 'reply'), reply);
    for (const language of ['constructor', 'toString', 'valueOf', '__proto__', 'hasOwnProperty', 'js', '']) assert.equal(ownBlock({ reply }, language), undefined, language);
});
