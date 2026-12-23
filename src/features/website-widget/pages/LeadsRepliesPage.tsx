import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';
import { CRM_STAGES, type SavedReply } from '../studio/types';

export type CrmTab = 'leads' | 'replies';

export function LeadsRepliesPage({
    replies,
    readOnly,
    initialTab = 'leads',
    activeTab,
    hideTabs = false,
    onSaveReplies,
}: {
    replies: SavedReply[];
    readOnly: boolean;
    initialTab?: CrmTab;
    activeTab?: CrmTab;
    hideTabs?: boolean;
    onSaveReplies: (next: SavedReply[]) => void | Promise<void>;
}) {
    const [innerTab, setInnerTab] = useState<CrmTab>(initialTab);
    const tab = activeTab ?? innerTab;
    const setTab = setInnerTab;
    const [search, setSearch] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [title, setTitle] = useState('');
    const [body, setBody] = useState('');
    const [notice, setNotice] = useState('');

    const filteredReplies = replies.filter(item => {
        const q = search.trim().toLowerCase();
        return !q || item.title.toLowerCase().includes(q) || item.body.toLowerCase().includes(q);
    });

    const resetForm = () => {
        setEditingId(null);
        setTitle('');
        setBody('');
    };

    const submitReply = async () => {
        const cleanTitle = title.trim();
        const cleanBody = body.trim();
        if (!cleanTitle || !cleanBody || readOnly) return;
        const now = new Date().toISOString();
        const next = editingId
            ? replies.map(item => (item.id === editingId ? { ...item, title: cleanTitle, body: cleanBody, updatedAt: now } : item))
            : [{ id: `rep-${Date.now()}`, title: cleanTitle, body: cleanBody, updatedAt: now }, ...replies];
        await onSaveReplies(next);
        resetForm();
        setNotice(editingId ? 'Saved reply updated.' : 'Saved reply added.');
    };

    const removeReply = async (id: string) => {
        if (readOnly) return;
        await onSaveReplies(replies.filter(item => item.id !== id));
        if (editingId === id) resetForm();
        setNotice('Saved reply removed.');
    };

    const copyReply = async (text: string) => {
        try {
            await navigator.clipboard.writeText(text);
            setNotice('Reply text copied.');
        } catch {
            setNotice('Clipboard unavailable.');
        }
    };

    return (
        <div className="flex flex-col gap-lg">
            {!hideTabs && (
                <Tabs
                    variant="underline"
                    value={tab}
                    onChange={val => setTab(val as CrmTab)}
                    aria-label="CRM sections"
                    items={[
                        { id: 'leads', label: 'Leads pipeline', icon: Icons.Users },
                        { id: 'replies', label: 'Saved replies', icon: Icons.Reply, badge: replies.length },
                    ]}
                />
            )}

            {tab === 'leads' && (
                <div className="flex flex-col gap-lg">
                    <Card padding="md">
                        <CardHeader actions={<Badge tone="neutral">0 leads</Badge>}>
                            <CardTitle>Pipeline stages</CardTitle>
                            <CardDescription>
                                Visitor lead submissions and AI-captured contacts land here when the closed <code>widgets.*</code> Engine extension is connected.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid gap-sm sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
                                {CRM_STAGES.map(stage => (
                                    <div
                                        key={stage.id}
                                        className="flex min-h-36 flex-col gap-sm rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] p-md"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-xs font-semibold text-[var(--text-primary)]">{stage.label}</span>
                                            <Badge tone="neutral" size="sm">0</Badge>
                                        </div>
                                        <div className="flex flex-1 items-center justify-center text-center text-xs text-[var(--text-muted)]">
                                            No leads
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}

            {tab === 'replies' && (
                <div className="grid items-start gap-lg lg:grid-cols-[minmax(0,1fr)_22rem]">
                    <Card padding="md">
                        <CardHeader actions={<Badge tone="neutral">{replies.length}</Badge>}>
                            <CardTitle>Saved replies</CardTitle>
                            <CardDescription>
                                Reusable operator responses stored locally for this workspace and ready for the Inbox.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-md">
                            <Input
                                sizeVariant="sm"
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Search saved replies…"
                                aria-label="Search saved replies"
                            />
                            {filteredReplies.length === 0 ? (
                                <p className="rounded-lg bg-[var(--bg-primary)] p-lg text-center text-sm text-[var(--text-muted)]">
                                    {replies.length === 0 ? 'Add your first saved reply on the right.' : 'No replies match your search.'}
                                </p>
                            ) : (
                                <div className="flex flex-col gap-sm">
                                    {filteredReplies.map(item => (
                                        <div
                                            key={item.id}
                                            className="flex flex-col gap-xs rounded-lg bg-[var(--bg-primary)] p-md"
                                        >
                                            <div className="flex items-center justify-between gap-sm">
                                                <span className="text-sm font-medium text-[var(--text-primary)]">{item.title}</span>
                                                <div className="flex items-center gap-xs">
                                                    <Button variant="ghost" size="sm" onClick={() => void copyReply(item.body)} aria-label={`Copy ${item.title}`}>
                                                        <Icons.Copy size={14} aria-hidden="true" />
                                                    </Button>
                                                    {!readOnly && (
                                                        <>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                aria-label={`Edit ${item.title}`}
                                                                onClick={() => {
                                                                    setEditingId(item.id);
                                                                    setTitle(item.title);
                                                                    setBody(item.body);
                                                                    setNotice('');
                                                                }}
                                                            >
                                                                <Icons.Pencil size={14} aria-hidden="true" />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                aria-label={`Delete ${item.title}`}
                                                                onClick={() => void removeReply(item.id)}
                                                            >
                                                                <Icons.Trash2 size={14} aria-hidden="true" />
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{item.body}</p>
                                        </div>
                                    ))}
                                </div>
                            )}
                            {notice && <p role="status" className="text-xs text-[var(--text-secondary)]">{notice}</p>}
                        </CardContent>
                    </Card>

                    <Card padding="md">
                        <CardHeader>
                            <CardTitle>{editingId ? 'Edit reply' : 'New saved reply'}</CardTitle>
                            <CardDescription>Keep short answers for pricing, onboarding, or refund rules.</CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-md">
                            <Input
                                label="Title"
                                labelPosition="stacked"
                                sizeVariant="sm"
                                value={title}
                                disabled={readOnly}
                                onChange={e => setTitle(e.target.value)}
                                placeholder="e.g. Refund policy"
                            />
                            <TextArea
                                label="Reply text"
                                labelPosition="stacked"
                                sizeVariant="sm"
                                rows={4}
                                value={body}
                                disabled={readOnly}
                                onChange={e => setBody(e.target.value)}
                                placeholder="Write the reusable answer…"
                            />
                            <div className="flex justify-end gap-sm">
                                {editingId && (
                                    <Button variant="ghost" size="sm" onClick={resetForm}>Cancel</Button>
                                )}
                                <Button
                                    size="sm"
                                    disabled={readOnly || !title.trim() || !body.trim()}
                                    onClick={() => void submitReply()}
                                >
                                    {editingId ? 'Update reply' : 'Save reply'}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
