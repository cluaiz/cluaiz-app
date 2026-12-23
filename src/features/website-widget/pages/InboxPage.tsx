import { useState } from 'react';
import { Button } from '@cluaiz/ui/button';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import * as Icons from '@cluaiz/ui/icon';
import { Input } from '@cluaiz/ui/input';
import { Tabs } from '@cluaiz/ui/navigation';

type QueueFilter = 'all' | 'waiting' | 'ai' | 'closed';

export function InboxPage({
    projectName,
    onOpenProjectChats,
    onOpenStudio,
    onOpenReplies,
}: {
    projectName?: string;
    onOpenProjectChats?: () => void;
    onOpenStudio: () => void;
    onOpenReplies: () => void;
}) {
    const [filter, setFilter] = useState<QueueFilter>('all');
    const [search, setSearch] = useState('');

    return (
        <div className="grid min-h-[34rem] gap-md lg:grid-cols-[17rem_minmax(0,1fr)_17rem]">
            {/* Left pane: Queue & filters */}
            <Card padding="sm" className="flex flex-col gap-md">
                <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">Conversations</span>
                    <Badge tone="neutral" size="sm">0</Badge>
                </div>
                <Input
                    sizeVariant="sm"
                    value={search}
                    onChange={e => setSearch(e.target.value)}
                    placeholder="Search visitors…"
                    aria-label="Search conversations"
                />
                <Tabs
                    variant="pill"
                    size="sm"
                    value={filter}
                    onChange={val => setFilter(val as QueueFilter)}
                    aria-label="Conversation queue filters"
                    items={[
                        { id: 'all', label: 'All' },
                        { id: 'waiting', label: 'Human' },
                        { id: 'ai', label: 'AI' },
                        { id: 'closed', label: 'Closed' },
                    ]}
                />
                <div className="flex flex-1 flex-col items-center justify-center rounded-lg bg-[var(--bg-primary)] p-lg text-center">
                    <Icons.Inbox size={20} className="mb-sm text-[var(--text-muted)]" aria-hidden="true" />
                    <p className="text-xs font-medium text-[var(--text-primary)]">No live visitor chats</p>
                    <p className="mt-xs text-xs text-[var(--text-muted)]">
                        {search.trim() ? 'No match for this search.' : 'Filter shows live website conversations once connected.'}
                    </p>
                </div>
            </Card>

            {/* Center pane: Active thread & composer */}
            <Card padding="md" className="flex flex-col justify-between gap-md">
                <CardHeader
                    actions={
                        <div className="flex items-center gap-xs">
                            <Button variant="outline" size="sm" disabled>Claim</Button>
                            <Button variant="outline" size="sm" disabled>Release to AI</Button>
                        </div>
                    }
                >
                    <CardTitle>Operator handover inbox</CardTitle>
                    <CardDescription>
                        Visitor conversations appear here for human takeover, AI return, and saved replies.
                    </CardDescription>
                </CardHeader>

                <CardContent className="flex flex-1 flex-col items-center justify-center gap-md rounded-lg bg-[var(--bg-primary)] p-xl text-center">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
                        <Icons.MessageSquare size={18} aria-hidden="true" />
                    </div>
                    <div className="max-w-md space-y-xs">
                        <p className="text-base font-semibold text-[var(--text-primary)]">
                            Widget visitor transport is not connected
                        </p>
                        <p className="text-sm text-[var(--text-secondary)]">
                            Live website chats and human handovers run through the closed <code>widgets.*</code> Engine extension. No placeholder conversations are shown here.
                        </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-sm">
                        <Button size="sm" onClick={onOpenStudio}>
                            Test chat window in Studio
                        </Button>
                        {projectName && onOpenProjectChats && (
                            <Button variant="outline" size="sm" onClick={onOpenProjectChats}>
                                Open {projectName} chats
                            </Button>
                        )}
                        <Button variant="outline" size="sm" onClick={onOpenReplies}>
                            Manage saved replies
                        </Button>
                    </div>
                </CardContent>

                <div className="flex items-center gap-sm rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-sm text-xs text-[var(--text-muted)]">
                    <Icons.Lock size={14} aria-hidden="true" />
                    <span>Select a live visitor conversation to reply or insert a saved reply.</span>
                </div>
            </Card>

            {/* Right pane: Visitor & CRM context */}
            <Card padding="sm" className="flex flex-col gap-md">
                <span className="text-sm font-semibold text-[var(--text-primary)]">Visitor & lead</span>
                <div className="flex flex-col gap-sm rounded-lg bg-[var(--bg-primary)] p-md text-xs">
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                        <span>Mode</span>
                        <span className="text-[var(--text-muted)]">—</span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                        <span>Assignee</span>
                        <span className="text-[var(--text-muted)]">—</span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                        <span>Page URL</span>
                        <span className="text-[var(--text-muted)]">—</span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                        <span>CRM stage</span>
                        <span className="text-[var(--text-muted)]">—</span>
                    </div>
                </div>
                <div className="flex flex-col gap-xs rounded-lg bg-[var(--bg-primary)] p-md">
                    <span className="text-xs font-medium text-[var(--text-secondary)]">Tags</span>
                    <span className="text-xs text-[var(--text-muted)]">No conversation selected.</span>
                </div>
            </Card>
        </div>
    );
}
