import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildContractPatch, resolveContractFields } from '../src/features/settings/EngineContractSettings';

test('resolveContractFields keeps nullable embeddings and ops fields when Engine returns null', () => {
    const embeddingFields = resolveContractFields('embeddings', {
        enabled: true,
        model: null,
        sources: { note: { enabled: false, model: null } },
    });
    assert.deepEqual(
        embeddingFields.map(f => ({ path: f.path, kind: f.kind, nullable: Boolean(f.nullable), value: f.value })),
        [
            { path: 'enabled', kind: 'boolean', nullable: false, value: true },
            { path: 'model', kind: 'string', nullable: true, value: null },
            { path: 'sources.note.enabled', kind: 'boolean', nullable: false, value: false },
            { path: 'sources.note.model', kind: 'string', nullable: true, value: null },
        ]
    );

    const opsFields = resolveContractFields('ops', { metrics_enabled: false, usage_max_days: 30, backup_dir: null });
    assert.equal(opsFields.find(f => f.path === 'backup_dir')?.value, null);
});

test('buildContractPatch updates nullable strings and clears non-null values back to null without spurious diffs', () => {
    const fields = resolveContractFields('embeddings', {
        enabled: true,
        model: null,
        sources: { note: { enabled: false, model: 'old-note-model' } },
    });
    const inputs: Record<string, string> = {
        enabled: 'true',
        model: ' bge-m3 ',
        'sources.note.enabled': 'false',
        'sources.note.model': '   ',
    };
    assert.deepEqual(buildContractPatch(fields, path => inputs[path]), {
        model: 'bge-m3',
        sources: { note: { model: null } },
    });

    const unchanged = resolveContractFields('ops', { metrics_enabled: true, usage_max_days: 14, backup_dir: null });
    assert.deepEqual(buildContractPatch(unchanged, path => ({
        metrics_enabled: 'true', usage_max_days: '14', backup_dir: '',
    } as Record<string, string>)[path]), {});
});
