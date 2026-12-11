import React, { useMemo, useState } from 'react';
// Direct file imports (not the barrels) keep unused SDK parts, such as Lottie, out of the bundle.
import { Badge } from '../../sdk/src/ui/display/Badge';
import { Input } from '../../sdk/src/ui/input/Input';
import { IconButton } from '../../sdk/src/ui/icon-button/IconButton';
import { Card } from '../../sdk/src/layout/page/Card';
import { Tabs } from '../../sdk/src/layout/tabs/Tabs';
import { Sidebar } from '../../sdk/src/layout/sidebar/Sidebar';
import type { SidebarSection } from '../../sdk/src/layout/sidebar/Sidebar';
import * as Lucide from '../../sdk/src/icons/lucide';
import { Button } from '../../sdk/src/ui/button/Button';
import { SegmentedControl } from '../../sdk/src/ui/segmented-control/SegmentedControl';
import { ToggleSwitch } from '../../sdk/src/ui/choice/ToggleSwitch';
import { COMPONENT_DOCS, GROUP_ORDER } from './registry';
import { defaultValues } from './controls';
import type { ComponentDoc, ControlField, ControlValues, ControlsDoc, ExampleDoc } from './types';

const INSTALL = 'npm i @cluaiz/sdk';

function groupRank(group: string): number {
    const index = GROUP_ORDER.indexOf(group);
    return index < 0 ? GROUP_ORDER.length : index;
}

/** Components whose title or description contains `query` (case ignored); all when it is empty. */
export function filterDocs(query: string): ComponentDoc[] {
    const q = query.trim().toLowerCase();
    return q ? COMPONENT_DOCS.filter(doc => doc.title.toLowerCase().includes(q) || doc.description.toLowerCase().includes(q)) : COMPONENT_DOCS;
}

/** The sidebar groups (in GROUP_ORDER) with one item per component, for a host that draws its own list. */
export function buildSections(docs: ComponentDoc[] = COMPONENT_DOCS): SidebarSection[] {
    const groups = [...new Set(docs.map(doc => doc.group))]
        .sort((a, b) => groupRank(a) - groupRank(b) || a.localeCompare(b));
    return groups.map(group => ({
        id: group,
        title: group,
        items: docs.filter(doc => doc.group === group).map(doc => ({ id: doc.id, label: doc.title })),
    }));
}

function CodeBlock({ code }: { code: string }) {
    const [copied, setCopied] = useState(false);
    const copy = () => {
        void navigator.clipboard?.writeText(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
        });
    };
    return (
        <div className="relative">
            <pre className="m-0 overflow-x-auto rounded-[var(--radius-btn)] bg-[var(--bg-primary)] p-4 pr-12 text-xs leading-relaxed text-[var(--text-primary)] font-mono">
                <code>{code}</code>
            </pre>
            <div className="absolute right-2 top-2">
                <IconButton size="sm" aria-label={copied ? 'Copied' : 'Copy code'} onClick={copy}>
                    <Lucide.Copy size={14} />
                </IconButton>
            </div>
        </div>
    );
}

function ExampleBlock({ example }: { example: ExampleDoc }) {
    const [tab, setTab] = useState<'preview' | 'code'>('preview');
    return (
        <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h3 className="m-0 text-sm font-semibold text-[var(--text-primary)]">{example.title}</h3>
                    {example.description && <p className="m-0 mt-1 text-xs text-[var(--text-muted)]">{example.description}</p>}
                </div>
                <Tabs items={[{ id: 'preview', label: 'Preview' }, { id: 'code', label: 'Code' }]} value={tab} onChange={setTab} />
            </div>
            {tab === 'preview' ? (
                <Card className="flex min-h-32 flex-wrap items-center justify-center gap-3 p-6">{example.render()}</Card>
            ) : (
                <CodeBlock code={example.code} />
            )}
        </section>
    );
}

function PropsTable({ doc }: { doc: ComponentDoc }) {
    return (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-[var(--border-color)]">
            <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-[var(--bg-secondary)] text-[var(--text-secondary)]">
                    <tr>
                        <th className="p-3 font-semibold">Prop</th>
                        <th className="p-3 font-semibold">Type</th>
                        <th className="p-3 font-semibold">Default</th>
                        <th className="p-3 font-semibold">Description</th>
                    </tr>
                </thead>
                <tbody>
                    {doc.props.map(prop => (
                        <tr key={prop.name} className="border-t border-[var(--border-color)] align-top">
                            <td className="p-3 font-mono text-[var(--text-primary)]">{prop.name}</td>
                            <td className="p-3 font-mono text-[var(--text-secondary)]">{prop.type}</td>
                            <td className="p-3 font-mono text-[var(--text-muted)]">{prop.default ?? '-'}</td>
                            <td className="p-3 text-[var(--text-secondary)]">{prop.description}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

function ControlInput({ field, value, onChange }: { field: ControlField; value: string | boolean; onChange: (value: string | boolean) => void }) {
    const id = `showcase-control-${field.name}`;
    let input: React.ReactNode;
    if (field.kind === 'boolean') {
        input = <ToggleSwitch id={id} size="sm" active={value === true} onToggle={() => onChange(value !== true)} />;
    } else if (field.kind === 'select') {
        input = <SegmentedControl size="sm" aria-label={field.name} options={field.options.map(option => ({ value: option, label: option }))} value={String(value)} onChange={onChange} />;
    } else {
        input = <Input id={id} sizeVariant="sm" value={String(value)} onChange={event => onChange(event.target.value)} />;
    }
    return (
        <div className="flex flex-wrap items-center gap-3">
            <label htmlFor={id} className="w-24 shrink-0 font-mono text-xs text-[var(--text-secondary)]">{field.name}</label>
            <div className="min-w-0 flex-1">{input}</div>
        </div>
    );
}

/** Customize: edit a few props of the page's component and see the preview and code change live. */
function CustomizePanel({ controls }: { controls: ControlsDoc }) {
    const [values, setValues] = useState<ControlValues>(() => defaultValues(controls.fields));
    return (
        <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
                <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Customize</h2>
                <Button variant="ghost" size="sm" onClick={() => setValues(defaultValues(controls.fields))}>Reset</Button>
            </div>
            <Card className="flex min-h-32 flex-wrap items-center justify-center gap-3 p-6">{controls.render(values)}</Card>
            <Card className="flex flex-col gap-3 p-4">
                {controls.fields.map(field => (
                    <ControlInput key={field.name} field={field} value={values[field.name]} onChange={value => setValues(prev => ({ ...prev, [field.name]: value }))} />
                ))}
            </Card>
            <CodeBlock code={controls.code(values)} />
        </section>
    );
}

function ComponentPage({ doc }: { doc: ComponentDoc }) {
    const [main, ...rest] = doc.examples;
    return (
        <article className="mx-auto flex max-w-4xl flex-col gap-8 p-8">
            <header className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                    <h1 className="m-0 text-2xl font-semibold text-[var(--text-primary)]">{doc.title}</h1>
                    <Badge>{doc.group}</Badge>
                </div>
                <p className="m-0 text-sm text-[var(--text-secondary)]">{doc.description}</p>
            </header>
            {main && <ExampleBlock key={doc.id + main.title} example={main} />}
            {doc.controls && <CustomizePanel controls={doc.controls} />}
            <section className="flex flex-col gap-3">
                <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Install and import</h2>
                <CodeBlock code={INSTALL} />
                <CodeBlock code={doc.importLine} />
            </section>
            {rest.length > 0 && (
                <section className="flex flex-col gap-6">
                    <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Examples</h2>
                    {rest.map(example => <ExampleBlock key={doc.id + example.title} example={example} />)}
                </section>
            )}
            <section className="flex flex-col gap-3">
                <h2 className="m-0 text-base font-semibold text-[var(--text-primary)]">Props</h2>
                <PropsTable doc={doc} />
            </section>
        </article>
    );
}

export interface ShowcaseProps {
    /** Id of the page to open first. Default: the first component. */
    initialId?: string;
    /** Open page, when the host controls navigation. */
    activeId?: string;
    /** Called when the built-in sidebar picks a page. */
    onSelect?: (id: string) => void;
    /** Leave out the built-in sidebar; the host draws the list (see buildSections / filterDocs). */
    hideSidebar?: boolean;
}

/** The SDK component docs: a sidebar with one entry per component and the component's page beside it. */
export function Showcase({ initialId, activeId: controlledId, onSelect, hideSidebar = false }: ShowcaseProps) {
    const [query, setQuery] = useState('');
    const [collapsed, setCollapsed] = useState(false);
    const [ownId, setOwnId] = useState(initialId ?? COMPONENT_DOCS[0]?.id ?? '');
    const activeId = controlledId || ownId;
    const select = (id: string) => { setOwnId(id); onSelect?.(id); };
    const docs = useMemo(() => filterDocs(query), [query]);
    const sections = useMemo(() => buildSections(docs), [docs]);
    const active = COMPONENT_DOCS.find(doc => doc.id === activeId);

    return (
        <div className="flex h-full min-h-0 w-full bg-[var(--bg-primary)] text-[var(--text-primary)] font-[family-name:var(--font-family)]">
            {!hideSidebar && <Sidebar
                sections={sections}
                activeId={activeId}
                onSelect={select}
                collapsed={collapsed}
                onCollapsedChange={setCollapsed}
                aria-label="SDK components"
                header={collapsed ? null : (
                    <div className="flex flex-col gap-2 p-3">
                        <span className="text-sm font-semibold">Cluaiz SDK</span>
                        <Input sizeVariant="sm" placeholder="Search components" value={query} onChange={event => setQuery(event.target.value)} leftIcon={<Lucide.Sparkles size={12} />} />
                    </div>
                )}
            />}
            <main className="min-w-0 flex-1 overflow-y-auto">
                {active ? <ComponentPage key={active.id} doc={active} /> : (
                    <p className="p-8 text-sm text-[var(--text-muted)]">No component matches.</p>
                )}
            </main>
        </div>
    );
}
