import { useState, type ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { Tabs } from '../../ui/Tabs';
import { Button } from '../../ui/Button';

interface PreviewCodeSectionProps {
    title?: string;
    description?: string;
    preview: ReactNode;
    code: string;
    copiedText: string | null;
    onCopy: (text: string) => void;
    footer?: ReactNode;
}

/**
 * Reusable Preview | Code section built with Cluaiz's own Card, Tabs, and Button.
 * Supports multiple stacked sections per component page.
 */
export function PreviewCodeSection({
    title,
    description,
    preview,
    code,
    copiedText,
    onCopy,
    footer,
}: PreviewCodeSectionProps) {
    const [mode, setMode] = useState<'preview' | 'code'>('preview');

    return (
        <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
                <div>
                    {title && <CardTitle className="text-sm">{title}</CardTitle>}
                    {description && <p className="mt-0.5 text-xs text-[var(--text-secondary)]">{description}</p>}
                </div>
                <div className="flex items-center gap-2">
                    <Tabs
                        variant="tags"
                        bordered={false}
                        items={[{ id: 'preview', label: 'Preview' }, { id: 'code', label: 'Code' }]}
                        value={mode}
                        onChange={(v) => setMode(v === 'code' ? 'code' : 'preview')}
                    />
                    <Button size="sm" variant="outline" onClick={() => onCopy(code)}>
                        {copiedText === code ? 'Copied' : 'Copy Code'}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                {mode === 'preview' ? (
                    <div className="flex min-h-[180px] items-center justify-center rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-6">
                        {preview}
                    </div>
                ) : (
                    <pre className="overflow-x-auto rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] p-4 font-mono text-xs leading-relaxed">
                        <code>{code}</code>
                    </pre>
                )}
                {footer}
            </CardContent>
        </Card>
    );
}
