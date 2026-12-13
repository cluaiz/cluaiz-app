import { useState, type ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Tabs } from '@cluaiz/ui/navigation';
import { Button } from '@cluaiz/ui/button';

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
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-md pb-md">
                <div>
                    {title && <CardTitle className="text-base">{title}</CardTitle>}
                    {description && <p className="mt-0.5 text-sm text-[var(--text-secondary)]">{description}</p>}
                </div>
                <div className="flex items-center gap-sm">
                    <Tabs
                        variant="pill"
                        size="sm"
                        aria-label="Preview or code"
                        items={[{ id: 'preview', label: 'Preview' }, { id: 'code', label: 'Code' }]}
                        value={mode}
                        onChange={(v) => setMode(v === 'code' ? 'code' : 'preview')}
                    />
                    <Button size="sm" variant="outline" onClick={() => onCopy(code)}>
                        {copiedText === code ? 'Copied' : 'Copy Code'}
                    </Button>
                </div>
            </CardHeader>
            <CardContent className="space-y-lg">
                {mode === 'preview' ? (
                    <div className="flex min-h-[180px] items-center justify-center rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-xl">
                        {preview}
                    </div>
                ) : (
                    <pre className="overflow-x-auto rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-primary)] p-lg font-mono text-sm leading-relaxed">
                        <code>{code}</code>
                    </pre>
                )}
                {footer}
            </CardContent>
        </Card>
    );
}
