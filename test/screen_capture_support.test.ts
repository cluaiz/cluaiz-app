import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { useCapture } from '../src/features/chat/capture/useCapture.ts';
import { fakeCapture } from './helpers/fakeCapture.ts';

// The App asks once per start what the system can do, so each case is a run of its own: CASE=web|none|failed|pictures
const model = { pictures: true, videoFormats: [] };
const reason = 'This Windows has no media features.';
const wanted: Record<string, string[]> = { web: ['upload'], none: ['upload'], failed: ['upload'], pictures: ['upload', 'capture_screen'] };

test(`rows of the + menu: ${process.env.CASE}`, async () => {
    const kind = process.env.CASE!;
    if (kind !== 'web') {
        const fake = fakeCapture();
        if (kind === 'none') fake.support = { screenshot: false, record: false, formats: [], reason: 'Not on this system.' };
        if (kind === 'pictures') fake.support = { screenshot: true, record: false, formats: [], reason };
        if (kind === 'failed') (globalThis as any).window.__TAURI_INTERNALS__.invoke = async () => { throw 'unknown command'; };
    }
    const view = (React as any).mount(() => useCapture({ current: null }, model));
    for (let i = 0; i < 20; i++) await new Promise(done => setImmediate(done));
    const menu = [{ id: 'upload', label: 'Upload File' }], rows = view.out?.(menu) ?? menu;
    assert.deepEqual(rows.map((row: any) => row.id), wanted[kind]);
    if (kind === 'pictures') assert.deepEqual([rows[1].disabled, rows[1].hint], [false, reason]);
});
