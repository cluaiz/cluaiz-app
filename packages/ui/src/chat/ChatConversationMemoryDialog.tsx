import { useEffect, useId, useState } from 'react';
import { Cpu, Download, History, RefreshCw, Search, ShieldAlert } from '../icon/lucide';
import { Dialog } from '../overlay';
import { Button } from '../button';
import { Input } from '../input';
import { Badge } from '../display';
import { useToastWhen } from '../feedback';
import { Tabs } from '../navigation';
import { Dropdown } from '../select';
import type {
  ConversationEvent, ConversationExportResponse, ConversationIndexResponse, ConversationItemResponse,
  ConversationSearchHit, ConversationSearchResponse, ConversationSearchScope, ConversationToolGrant,
} from './conversationMemory.types';

/** One search request of the Conversation Memory dialog. */
export interface ChatConversationSearch {
  query: string;
  scope?: ConversationSearchScope;
  within_hours?: number;
  from?: string;
  to?: string;
}

/** What the Conversation Memory dialog shows and does; the App fills it from the Engine (`sessions.*`, useConversationMemory). */
export interface ChatConversationMemoryData {
  index: ConversationIndexResponse | null;
  events: ConversationEvent[];
  eventsTotal: number;
  skippedLines: number;
  nextFromSeq: number | null;
  grants: ConversationToolGrant[];
  searchResult: (Omit<ConversationSearchResponse, 'results'> & { results: Array<ConversationSearchHit & { scoreKind?: 'keyword' }> }) | null;
  activeItem: ConversationItemResponse | null;
  lastExport: ConversationExportResponse | null;
  loading: boolean;
  searching: boolean;
  itemLoading: boolean;
  pending: boolean;
  error: string | null;
  searchError: string | null;
  message: string | null;
  /** Changes when the connection changes; the dialog's fields reset. */
  connection?: string;
  refresh(): Promise<unknown> | void;
  loadMoreEvents(): Promise<unknown> | void;
  runSearch(search: ChatConversationSearch): Promise<unknown> | void;
  inspectItem(ref: string): Promise<unknown> | void;
  clearActiveItem(): void;
  /** No tool: revoke every grant. Resolves true when it worked. */
  revokeGrant(tool?: string): Promise<boolean>;
  /** Resolves the export, which the dialog downloads as JSON; null when it failed. */
  exportConversation(): Promise<ConversationExportResponse | null>;
}

export interface ChatConversationMemoryDialogProps {
  open: boolean;
  onClose: () => void;
  chatId?: string | null;
  /** Private chats read no conversation memory. */
  privateChat?: boolean;
  /** Shows the "Context diagnostics" button in the header. */
  onOpenContextDiagnostics?: () => void;
  memory: ChatConversationMemoryData;
}

type TabKey = 'search' | 'map' | 'events' | 'grants';

/** Inspects Engine conversation memory (`sessions.*`): search, source item, chat map, event log, tool grants, and export. */
export function ChatConversationMemoryDialog({ open, onClose, chatId, privateChat = false, onOpenContextDiagnostics, memory: conv }: ChatConversationMemoryDialogProps) {
  useToastWhen(conv.error);
  useToastWhen(conv.searchError, 'error', { title: 'Search failed' });
  const [tab, setTab] = useState<TabKey>('search');
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<ConversationSearchScope>('chat');
  const [withinHours, setWithinHours] = useState('0');
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const titleId = useId();

  useEffect(() => {
    setTab('search');
    setQuery('');
    setScope('chat');
    setWithinHours('0');
    setConfirmRevokeAll(false);
  }, [open, chatId, privateChat, conv.connection]);

  const busy = conv.loading || conv.pending || conv.searching || conv.itemLoading;

  const handleExport = async () => {
    const exported = await conv.exportConversation();
    if (!exported || typeof URL.createObjectURL !== 'function') return;
    try {
      const blob = new Blob([JSON.stringify(exported, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `cluaiz-chat-${exported.session_id}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      // Browser environment without download support still renders conv.lastExport summary in-panel.
    }
  };

  return (
    <Dialog open={open} onClose={onClose} size="lg" icon={<History />} title="Conversation Memory"
        headerExtra={<div className="flex items-center gap-xs">
            {onOpenContextDiagnostics && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label="Open context diagnostics"
                title="Context & Indexer Diagnostics"
                onClick={onOpenContextDiagnostics}
              >
                <Cpu size={14} className="mr-xs" /> Context
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Refresh conversation memory"
              title="Refresh conversation memory"
              disabled={busy || privateChat || !chatId}
              onClick={() => void conv.refresh()}
            >
              <RefreshCw size={15} />
            </Button>
          </div>}>
      <div className="space-y-lg">
          {privateChat ? (
            <p className="text-sm text-[var(--text-secondary)]"><strong className="font-semibold text-[var(--text-primary)]">Private chat.</strong> Engine conversation memory, event logs, and exports are disabled in private chats.</p>
          ) : !chatId ? (
            <p className="text-sm text-[var(--text-secondary)]"><strong className="font-semibold text-[var(--text-primary)]">No active saved chat.</strong> Send a message in a saved chat to inspect its Engine conversation map, search history, tool permissions, or export.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-sm text-sm text-[var(--text-secondary)]">
                <span>Chat ID: <code className="font-mono text-[var(--text-primary)]">{chatId}</code></span>
                <span>
                  {conv.index
                    ? `${conv.index.cards.length} cards · ${conv.index.episodes.length} episodes · ${conv.index.tasks.length} tasks · ${conv.eventsTotal} events`
                    : 'Loading summary…'}
                </span>
              </div>

              {conv.message && (
                <p role="status" className="text-sm text-[var(--accent-color)]">
                  {conv.message}
                </p>
              )}

              <Tabs variant="underline" size="sm" aria-label="Conversation memory sections" value={tab} onChange={setTab} items={[
                { id: 'search', label: 'Search & Source' },
                { id: 'map', label: 'Chat Map' },
                { id: 'events', label: `Event Log (${conv.eventsTotal})` },
                { id: 'grants', label: `Permissions & Export (${conv.grants.length})` },
              ]} />

              {tab === 'search' && (
                <div className="space-y-md" data-testid="conv-tab-search">
                  <form
                    className="space-y-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] p-md"
                    onSubmit={event => {
                      event.preventDefault();
                      if (!query.trim()) return;
                      const hours = Number(withinHours);
                      void conv.runSearch({
                        query,
                        scope,
                        ...(hours > 0 ? { within_hours: hours } : {}),
                      });
                    }}
                  >
                    <label className="block text-sm font-semibold" htmlFor={titleId + '-search'}>
                      Search Engine conversation recall
                    </label>
                    <div className="flex gap-sm">
                      <Input
                        id={titleId + '-search'}
                        aria-label="Conversation search query"
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                        placeholder="Keywords, files, tools, or decisions…"
                        sizeVariant="sm"
                      />
                      <Button type="submit" size="sm" disabled={conv.searching || !query.trim()}>
                        <Search size={14} className="mr-xs" />
                        {conv.searching ? 'Searching…' : 'Search'}
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-sm pt-xs">
                      <div role="group" aria-label="Conversation search scope">
                        <Dropdown
                          value={scope}
                          onChange={val => setScope(val as ConversationSearchScope)}
                          options={[
                            { value: 'chat', label: 'This chat (cards + BM25)' },
                            { value: 'workspace', label: 'This workspace (cross-chat)' },
                            { value: 'all', label: 'All chats (cross-chat)' },
                          ]}
                        />
                      </div>
                      <div role="group" aria-label="Conversation search time window">
                        <Dropdown
                          value={withinHours}
                          onChange={setWithinHours}
                          options={[
                            { value: '0', label: 'Any time' },
                            { value: '24', label: 'Last 24 hours' },
                            { value: '168', label: 'Last 7 days' },
                            { value: '720', label: 'Last 30 days' },
                          ]}
                        />
                      </div>
                    </div>
                    <p className="text-xs text-[var(--text-muted)]">
                      References like <code>m:0</code> are Engine message positions in this chat, not local UI message IDs. Engine hits show BM25 scores; extra keyword matches show local scores. Neither is a confidence percentage.
                    </p>
                  </form>


                  {conv.activeItem && (
                    <div className="space-y-sm rounded-[var(--radius-lg)] border border-[var(--accent-color)]/50 bg-[var(--bg-secondary)] p-md" data-testid="conv-active-item">
                      <div className="flex items-center justify-between gap-sm">
                        <div className="flex items-center gap-1.5">
                          <Badge>{conv.activeItem.ref}</Badge>
                          <Badge variant="outline">{conv.activeItem.card.role}</Badge>
                          {conv.activeItem.card.tokens !== undefined && (
                            <span className="text-sm text-[var(--text-muted)]">{conv.activeItem.card.tokens} tokens</span>
                          )}
                        </div>
                        <Button type="button" size="sm" variant="ghost" onClick={conv.clearActiveItem}>
                          Close source
                        </Button>
                      </div>
                      <pre className="max-h-48 overflow-y-auto whitespace-pre-wrap break-words rounded-sm border border-[var(--border-color)] bg-[var(--bg-primary)] p-2.5 text-sm">
                        {conv.activeItem.text}
                      </pre>
                    </div>
                  )}

                  {conv.searchResult ? (
                    <div className="space-y-sm" data-testid="conv-search-results">
                      {conv.searchResult.scope !== 'chat' ? (
                        <div className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md">
                          <p className="mb-xs text-sm font-semibold">
                            Cross-chat recall ({conv.searchResult.scope})
                          </p>
                          <pre className="whitespace-pre-wrap break-words text-sm text-[var(--text-secondary)]">
                            {conv.searchResult.text || 'No matching messages found across chats.'}
                          </pre>
                        </div>
                      ) : conv.searchResult.results.length === 0 ? (
                        <p role="status" className="text-sm text-[var(--text-secondary)]">
                          No messages in this chat matched "{conv.searchResult.query}".
                        </p>
                      ) : (
                        <ul className="space-y-sm" aria-label="Conversation search hits">
                          {conv.searchResult.results.map(hit => (
                            <li
                              key={hit.ref}
                              data-testid={`conv-search-hit-${hit.ref}`}
                              className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-md space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-sm">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge>{hit.ref}</Badge>
                                  <Badge variant="outline">{hit.card.role}</Badge>
                                  <span className="text-sm text-[var(--text-muted)]">
                                    {hit.scoreKind === 'keyword' ? 'Local keyword score' : 'BM25 score'}: {hit.score.toFixed(2)}
                                  </span>
                                </div>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={conv.itemLoading}
                                  onClick={() => void conv.inspectItem(hit.ref)}
                                >
                                  View message ({hit.ref})
                                </Button>
                              </div>
                              {hit.card.keywords?.length ? (
                                <p className="text-sm font-medium text-[var(--text-primary)]">
                                  Keywords: {hit.card.keywords.join(', ')}
                                </p>
                              ) : null}
                              {hit.card.enrichment?.title && (
                                <p className="text-sm font-semibold">{hit.card.enrichment.title}</p>
                              )}
                              {hit.card.enrichment?.summary && (
                                <p className="text-sm text-[var(--text-secondary)]">{hit.card.enrichment.summary}</p>
                              )}
                              {hit.why.length > 0 && (
                                <p className="text-xs text-[var(--text-muted)]">
                                  Matched: {hit.why.join(', ')}
                                </p>
                              )}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  ) : conv.index && conv.index.cards.length > 0 ? (
                    <div className="space-y-sm" data-testid="conv-recent-cards">
                      <h4 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                        Indexed Messages ({conv.index.cards.length})
                      </h4>
                      <ul className="space-y-1.5 max-h-60 overflow-y-auto pr-xs">
                        {conv.index.cards.map(card => {
                          const ref = `m:${card.pos}`;
                          return (
                            <li key={ref} className="flex items-center justify-between gap-sm rounded-sm border border-[var(--border-color)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-sm">
                              <div className="min-w-0 flex-1 truncate">
                                <span className="font-mono font-semibold">{ref}</span> · <span className="capitalize">{card.role}</span>
                                {card.tokens !== undefined ? ` · ${card.tokens} tok` : ''}
                                {card.keywords?.length ? ` · ${card.keywords.join(', ')}` : ''}
                                {card.enrichment?.title ? ` (${card.enrichment.title})` : ''}
                              </div>
                              <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                disabled={conv.itemLoading}
                                onClick={() => void conv.inspectItem(ref)}
                              >
                                View message
                              </Button>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : null}
                </div>
              )}

              {tab === 'map' && (
                <div className="space-y-lg" data-testid="conv-tab-map">
                  {conv.loading ? (
                    <p role="status">Reading conversation index…</p>
                  ) : !conv.index ? (
                    <p className="text-sm text-[var(--text-secondary)]">Conversation index is unavailable.</p>
                  ) : (
                    <>
                      <div className="space-y-sm">
                        <h4 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                          Tasks ({conv.index.tasks.length})
                        </h4>
                        {conv.index.tasks.length === 0 ? (
                          <p className="text-sm text-[var(--text-secondary)]">No indexed tasks yet.</p>
                        ) : (
                          <ul className="space-y-sm">
                            {conv.index.tasks.map(task => (
                              <li key={task.id} className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5 text-sm space-y-xs">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge>{task.stage}</Badge>
                                  <Badge variant="outline">m:{task.from_pos}–m:{task.to_pos}</Badge>
                                  <span className="font-semibold">{task.title}</span>
                                </div>
                                {task.checkpoint && <p className="text-[var(--text-secondary)]">Checkpoint: {task.checkpoint}</p>}
                                <p className="text-xs text-[var(--text-muted)]">
                                  Source: {task.source}
                                  {task.files.length ? ` · Files: ${task.files.join(', ')}` : ''}
                                  {task.tools.length ? ` · Tools: ${task.tools.join(', ')}` : ''}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="space-y-sm">
                        <h4 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                          Episodes ({conv.index.episodes.length})
                        </h4>
                        {conv.index.episodes.length === 0 ? (
                          <p className="text-sm text-[var(--text-secondary)]">No episodes grouped yet.</p>
                        ) : (
                          <ul className="space-y-sm">
                            {conv.index.episodes.map(ep => (
                              <li key={ep.id} className="rounded-[var(--radius-lg)] border border-[var(--border-color)] bg-[var(--bg-secondary)] p-2.5 text-sm space-y-xs">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <Badge>{ep.id}</Badge>
                                  <Badge variant="outline">m:{ep.first_pos}–m:{ep.last_pos} ({ep.messages} msgs)</Badge>
                                  <span className="font-semibold">{ep.summary?.title || ep.title}</span>
                                </div>
                                {ep.summary?.summary && <p className="text-[var(--text-secondary)]">{ep.summary.summary}</p>}
                                {ep.keywords.length > 0 && (
                                  <p className="text-xs text-[var(--text-muted)]">Keywords: {ep.keywords.join(', ')}</p>
                                )}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      <div className="space-y-sm">
                        <h4 className="text-sm font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                          Message Cards ({conv.index.cards.length}) · Graph ({conv.index.graph.nodes?.length ?? 0} nodes, {conv.index.graph.edges?.length ?? 0} edges)
                        </h4>
                        {conv.index.cards.length === 0 ? (
                          <p className="text-sm text-[var(--text-secondary)]">No message cards indexed yet.</p>
                        ) : (
                          <ul className="space-y-1.5 max-h-56 overflow-y-auto pr-xs">
                            {conv.index.cards.map(card => {
                              const ref = `m:${card.pos}`;
                              return (
                                <li key={ref} className="flex items-center justify-between gap-sm rounded-sm border border-[var(--border-color)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-sm">
                                  <div className="min-w-0 flex-1 truncate">
                                    <span className="font-mono font-semibold">{ref}</span> · <span className="capitalize">{card.role}</span>
                                    {card.tokens !== undefined ? ` · ${card.tokens} tok` : ''}
                                    {card.keywords?.length ? ` · ${card.keywords.join(', ')}` : ''}
                                    {card.enrichment?.title ? ` (${card.enrichment.title})` : ''}
                                  </div>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setTab('search');
                                      void conv.inspectItem(ref);
                                    }}
                                  >
                                    Inspect
                                  </Button>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {tab === 'events' && (
                <div className="space-y-md" data-testid="conv-tab-events">
                  <div className="flex flex-wrap items-center justify-between gap-sm text-sm text-[var(--text-secondary)]">
                    <span>
                      Showing {conv.events.length} of {conv.eventsTotal} events
                      {conv.skippedLines > 0 ? ` (${conv.skippedLines} corrupted lines skipped)` : ''}
                    </span>
                    {conv.nextFromSeq !== null && (
                      <Button type="button" size="sm" variant="outline" disabled={conv.loading} onClick={() => void conv.loadMoreEvents()}>
                        Load more (from #{conv.nextFromSeq})
                      </Button>
                    )}
                  </div>
                  {conv.events.length === 0 ? (
                    <p className="text-sm text-[var(--text-secondary)]">No events recorded in the Engine log for this chat.</p>
                  ) : (
                    <ul className="space-y-1.5 max-h-72 overflow-y-auto pr-xs" aria-label="Conversation event log">
                      {conv.events.map(ev => (
                        <li
                          key={ev.seq}
                          data-testid={`conv-event-${ev.seq}`}
                          className="rounded-sm border border-[var(--border-color)] bg-[var(--bg-secondary)] px-2.5 py-1.5 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-sm">
                            <div className="flex items-center gap-1.5">
                              <Badge variant="outline">#{ev.seq}</Badge>
                              <Badge>{ev.kind}</Badge>
                              {typeof ev.role === 'string' && <span className="text-[var(--text-secondary)]">{ev.role}</span>}
                              {typeof ev.tool === 'string' && <code className="font-mono text-xs">{ev.tool}</code>}
                            </div>
                            {ev.ts && <span className="text-xs text-[var(--text-muted)]">{new Date(ev.ts).toLocaleTimeString()}</span>}
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {tab === 'grants' && (
                <div className="space-y-lg" data-testid="conv-tab-grants">
                  <div className="space-y-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] p-md">
                    <div className="flex items-center justify-between gap-sm">
                      <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                        <ShieldAlert size={14} /> Remembered Tool Approvals ({conv.grants.length})
                      </h4>
                      {conv.grants.length > 0 && !confirmRevokeAll && (
                        <Button type="button" size="sm" variant="outline" disabled={conv.pending} onClick={() => setConfirmRevokeAll(true)}>
                          Revoke all
                        </Button>
                      )}
                    </div>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Tools granted temporary "remember in this chat" approval (`sessions.grants`). Revoking forces the Engine to ask again before running the tool.
                    </p>
                    {confirmRevokeAll && (
                      <div className="flex items-center justify-between gap-sm rounded-sm border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm text-sm">
                        <span>Revoke all remembered tool approvals for this chat?</span>
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={conv.pending}
                            onClick={async () => {
                              if (await conv.revokeGrant()) setConfirmRevokeAll(false);
                            }}
                          >
                            Confirm revoke all
                          </Button>
                          <Button type="button" size="sm" variant="ghost" onClick={() => setConfirmRevokeAll(false)}>
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                    {conv.grants.length === 0 ? (
                      <p className="text-sm text-[var(--text-muted)] italic">No active remembered tool approvals for this chat.</p>
                    ) : (
                      <ul className="space-y-1.5" aria-label="Remembered tool approvals">
                        {conv.grants.map(grant => (
                          <li
                            key={grant.tool}
                            data-testid={`conv-grant-${grant.tool}`}
                            className="flex items-center justify-between gap-sm rounded-sm border border-[var(--border-color)] bg-[var(--bg-secondary)] px-md py-sm text-sm"
                          >
                            <div>
                              <code className="font-mono font-semibold">{grant.tool}</code>
                              <span className="ml-sm text-[var(--text-muted)]">{grant.minutes_left} min remaining</span>
                            </div>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              disabled={conv.pending}
                              onClick={() => void conv.revokeGrant(grant.tool)}
                            >
                              Revoke
                            </Button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="space-y-sm rounded-[var(--radius-lg)] border border-[var(--border-color)] p-md">
                    <div className="flex items-center justify-between gap-sm">
                      <h4 className="flex items-center gap-1.5 text-sm font-semibold">
                        <Download size={14} /> Export Engine Conversation Log
                      </h4>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        data-testid="conv-export-btn"
                        disabled={conv.pending}
                        onClick={() => void handleExport()}
                      >
                        {conv.pending ? 'Exporting…' : 'Export JSON'}
                      </Button>
                    </div>
                    <p className="text-sm text-[var(--text-secondary)]">
                      Exports the Engine's verified <code>cluaiz-session-export</code> (v1) event log and indexed cards for this chat. External attachment blobs, model weights, saved disk KV caches, and global notes are not included.
                    </p>
                    {conv.lastExport && (
                      <div className="rounded-sm border border-[var(--border-color)] bg-[var(--bg-secondary)] p-sm text-sm" data-testid="conv-export-summary">
                        Exported <code>{conv.lastExport.format}</code> v{conv.lastExport.version} for <code>{conv.lastExport.session_id}</code>: {conv.lastExport.events.length} events and {conv.lastExport.cards.length} cards.
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
    </Dialog>
  );
}
