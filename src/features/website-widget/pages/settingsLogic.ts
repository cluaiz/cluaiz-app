export type PrivacyActionResult<T> =
    | { ok: true; data: T }
    | { ok: false; error: string };

export const SETTINGS_SECTIONS = [
    { id: 'install', label: 'Install code' },
    { id: 'team', label: 'Team' },
    { id: 'notifications', label: 'Notifications' },
    { id: 'privacy', label: 'Privacy' },
] as const;

export type SettingsSectionId = (typeof SETTINGS_SECTIONS)[number]['id'];

export function validateVisitorId(raw: string): { ok: true; visitorId: string } | { ok: false; error: string } {
    const visitorId = raw.trim();
    if (!visitorId) {
        return { ok: false, error: 'Enter a visitor ID first.' };
    }
    if (visitorId.length > 128) {
        return { ok: false, error: 'Visitor ID is too long.' };
    }
    return { ok: true, visitorId };
}

export async function runVisitorExport({
    visitorId,
    readOnly,
    onExportVisitor,
}: {
    visitorId: string;
    readOnly: boolean;
    onExportVisitor?: (visitorId: string) => Promise<Record<string, unknown> | null>;
}): Promise<PrivacyActionResult<Record<string, unknown> | null>> {
    if (readOnly) {
        return { ok: false, error: 'Viewers cannot export visitor data.' };
    }
    const valid = validateVisitorId(visitorId);
    if (!valid.ok) return valid;
    if (!onExportVisitor) {
        return {
            ok: false,
            error: 'Export is not connected yet (requires Engine method widgets.visitor_export).',
        };
    }
    try {
        const data = await onExportVisitor(valid.visitorId);
        return { ok: true, data };
    } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Visitor export failed.' };
    }
}

export async function runVisitorDelete({
    visitorId,
    readOnly,
    onDeleteVisitor,
}: {
    visitorId: string;
    readOnly: boolean;
    onDeleteVisitor?: (visitorId: string) => Promise<boolean>;
}): Promise<PrivacyActionResult<boolean>> {
    if (readOnly) {
        return { ok: false, error: 'Viewers cannot delete visitor data.' };
    }
    const valid = validateVisitorId(visitorId);
    if (!valid.ok) return valid;
    if (!onDeleteVisitor) {
        return {
            ok: false,
            error: 'Delete is not connected yet (requires Engine method widgets.visitor_delete).',
        };
    }
    try {
        const deleted = await onDeleteVisitor(valid.visitorId);
        return { ok: true, data: deleted };
    } catch (err) {
        return { ok: false, error: err instanceof Error ? err.message : 'Visitor deletion failed.' };
    }
}
