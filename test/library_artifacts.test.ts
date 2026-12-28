// Bundle as chat_waiting_send.test.ts (see test/README.md).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { artifactParts, firstOf, folderOfPath } from '../src/features/library/artifactList';
import type { LibraryAsset } from '../src/features/library/types';

const asset = (id: string, group: LibraryAsset['group'], latestTimestamp: number, project_id: string | null = null, pinned = false) =>
    ({ id, group, latestTimestamp, pinned, item: { project_id } }) as unknown as LibraryAsset;

test('websites and apps stand apart, the files by project; the newest is first, a pinned one before it', () => {
    const { apps, groups } = artifactParts([asset('a', 'pages', 1), asset('b', 'pages', 3, 'p'), asset('c', 'pages', 2, null, true), asset('d', 'documents', 5, 'p'), asset('e', 'pictures', 9), asset('f', 'other', 7, 'p'), asset('g', 'data', 1, null, true)]);
    assert.deepEqual(apps.map(({ id }) => id), ['c', 'b', 'a']);
    assert.deepEqual(groups.map(({ projectId, assets }) => [projectId, ...assets.map(({ id }) => id)]), [[null, 'g', 'e'], ['p', 'f', 'd']]);
    assert.deepEqual(artifactParts([]), { apps: [], groups: [] });
});

test('only the first files are drawn, over all groups', () => {
    const { groups } = artifactParts([asset('a', 'data', 9, 'p'), asset('b', 'data', 8, 'p'), asset('c', 'data', 7), asset('d', 'data', 1, 'q')]);
    const first = (most: number) => firstOf(groups, most).map(({ assets }) => assets.map(({ id }) => id).join(''));
    assert.deepEqual([first(1), first(2), first(3), first(9), first(0)], [['a'], ['ab'], ['ab', 'c'], ['ab', 'c', 'd'], []]);
});

test('the folder of a file on every system', () => {
    assert.deepEqual(['C:\\Users\\a\\artifacts\\Plan\\Plan.md', '\\\\?\\C:\\a\\b.md', '\\\\?\\UNC\\server\\a\\b.md', '/home/a/artifacts/plan/plan.md', '/plan.md'].map(folderOfPath),
        ['C:\\Users\\a\\artifacts\\Plan', 'C:\\a', '\\\\server\\a', '/home/a/artifacts/plan', '/plan.md']);
});
