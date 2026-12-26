import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

const beside = name => new URL(`../app/src-tauri/${name}`, import.meta.url);

test('the macOS App says what the microphone is for: without this text macOS ends a program that opens it', async () => {
    // Tauri takes Info.plist only from the folder of its settings file
    await access(beside('tauri.conf.json'));
    const plist = await readFile(beside('Info.plist'), 'utf8');
    assert.match(plist, /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<!DOCTYPE plist [^>]+>\s*<plist version="1\.0">\s*<dict>[\s\S]*<\/dict>\s*<\/plist>\s*$/);
    const text = /<key>NSMicrophoneUsageDescription<\/key>\s*<string>([^<]+)<\/string>/.exec(plist)?.[1].trim();
    assert.ok(text && /microphone/.test(text));
    // Name and version come from tauri.conf.json; a second copy here would win over a new version
    assert.doesNotMatch(plist, /CFBundle/);
});
