import React, { useMemo, useState } from 'react';
// Direct file imports (not the barrels) keep unused SDK parts, such as Lottie, out of the bundle.
import { Badge } from '../../sdk/src/ui/display/Badge';
import { Input } from '../../sdk/src/ui/input/Input';
import { IconButton } from '../../sdk/src/ui/icon-button/IconButton';
import { Sidebar } from '../../sdk/src/layout/sidebar/Sidebar';
import type { SidebarSection } from '../../sdk/src/layout/sidebar/Sidebar';
import * as Lucide from '../../sdk/src/icons/lucide';
import { Button } from '../../sdk/src/ui/button/Button';
import { Select } from '../../sdk/src/ui/select/Select';
import { RangeSlider } from '../../sdk/src/ui/slider/RangeSlider';
import { CodeBlock } from '../../sdk/src/ui/markdown/CodeBlock';
import { SegmentedControl } from '../../sdk/src/ui/segmented-control/SegmentedControl';
import { ToggleSwitch } from '../../sdk/src/ui/choice/ToggleSwitch';
import { COMPONENT_DOCS, GROUP_ORDER } from './registry';
import { defaultValues } from './controls';
import './showcase-scale.css';
import type { ComponentDoc, ControlField, ControlValue, ControlValues, ExampleDoc } from './types';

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
        items: docs.filter(doc => doc.group === group)
            .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || a.title.localeCompare(b.title)).map(doc => ({ id: doc.id, label: doc.title })),
    }));
}

type Viewport = 'desktop' | 'tablet' | 'mobile';

const VIEWPORTS: { id: Viewport; label: string; icon: React.ReactNode; width: string }[] = [
    { id: 'desktop', label: 'Desktop width', icon: <Lucide.Monitor size={14} />, width: '100%' },
    { id: 'tablet', label: 'Tablet width', icon: <Lucide.Tablet size={14} />, width: '768px' },
    { id: 'mobile', label: 'Mobile width', icon: <Lucide.Smartphone size={14} />, width: '375px' },
];

/** "aria-label" -> "Aria Label", "iconSize" -> "Icon Size". */
export function titleCase(name: string): string {
    return name.replace(/([a-z])([A-Z])/g, '$1 $2').split(/[-_\s]+/).filter(Boolean)
        .map(word => word[0].toUpperCase() + word.slice(1)).join(' ');
}

function CopyButton({ code }: { code: string }) {
    const [copied, setCopied] = useState(false);
    const copy = () => {
        void navigator.clipboard?.writeText(code).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 1200);
        });
    };
    return (
        <IconButton size="sm" className="sc-icon" aria-label={copied ? 'Copied' : 'Copy code'} onClick={copy}>
            {copied ? <Lucide.Check size={14} /> : <Lucide.Copy size={14} />}
        </IconButton>
    );
}

/** Highlighted code: the SDK markdown CodeBlock (highlight.js colours, copy button). */
function Code({ code, language = 'tsx' }: { code: string; language?: string }) {
    return <div className="sc-code"><CodeBlock language={language} value={code} /></div>;
}

function PillTabs<T extends string>({ label, value, onChange, options }: {
    label: string; value: T; onChange: (value: NoInfer<T>) => void; options: { value: NoInfer<T>; label: string; icon?: React.ReactNode }[];
}) {
    return <SegmentedControl className="sc-tabs" aria-label={label} value={value} onChange={next => onChange(next as T)} options={options} />;
}

/** Preview | Code pill tabs, viewport and copy buttons, over the preview card with a reset button. */
function PreviewBlock({ render, code, onReset }: { render: () => React.ReactNode; code: string; onReset?: () => void }) {
    const [tab, setTab] = useState<'preview' | 'code'>('preview');
    const [viewport, setViewport] = useState<Viewport>('desktop');
    const [run, setRun] = useState(0);
    const width = VIEWPORTS.find(item => item.id === viewport)?.width ?? '100%';
    return (
        <div className="sc-stack">
            <div className="sc-row">
                <PillTabs label="View" value={tab} onChange={setTab} options={[
                    { value: 'preview', label: 'Preview', icon: <Lucide.Eye size={14} /> },
                    { value: 'code', label: 'Code', icon: <Lucide.Code size={14} /> },
                ]} />
                {tab === 'preview' && <div className="sc-iconbar">
                    {VIEWPORTS.map(item => (
                        <IconButton key={item.id} size="sm" className="sc-icon" aria-label={item.label} active={viewport === item.id} onClick={() => setViewport(item.id)}>
                            {item.icon}
                        </IconButton>
                    ))}
                    <CopyButton code={code} />
                </div>}
            </div>
            {tab === 'preview' ? (
                <div className="sc-preview">
                    <div className="sc-preview-reset">
                        <IconButton size="sm" className="sc-icon" aria-label="Reset preview" onClick={() => { setRun(value => value + 1); onReset?.(); }}>
                            <Lucide.RotateCcw size={14} />
                        </IconButton>
                    </div>
                    <div key={run} className="flex w-full flex-wrap items-center justify-center gap-[var(--sc-s3)]" style={{ maxWidth: width }}>
                        {render()}
                    </div>
                </div>
            ) : (
                <Code code={code} />
            )}
        </div>
    );
}

function ControlTile({ field, value, onChange }: { field: ControlField; value: ControlValue; onChange: (value: ControlValue) => void }) {
    const id = `showcase-control-${field.name}`;
    const label = <span className="sc-tile-label">{titleCase(field.name)}</span>;
    if (field.kind === 'range') {
        const percent = ((Number(value) - field.min) / (field.max - field.min)) * 100;
        return (
            <div className="sc-tile sc-tile-range">
                <span className="sc-range-ticks" aria-hidden="true" />
                <span className="sc-range-fill" aria-hidden="true" style={{ width: `${percent}%` }} />
                {label}
                <span className="sc-tile-value">{String(value)}{field.unit ?? ''}</span>
                <RangeSlider id={id} className="sc-range-input" aria-label={titleCase(field.name)} min={field.min} max={field.max} step={field.step ?? 1}
                    value={Number(value)} onChange={event => onChange(Number(event.target.value))} />
            </div>
        );
    }
    if (field.kind === 'boolean') {
        return (
            <div className="sc-tile" onClick={() => onChange(value !== true)}>
                {label}
                <span onClick={event => event.stopPropagation()}>
                    <ToggleSwitch id={id} size="sm" aria-label={titleCase(field.name)} active={value === true} onToggle={() => onChange(value !== true)} />
                </span>
            </div>
        );
    }
    if (field.kind === 'select') {
        return (
            <div className="sc-tile sc-tile-select">
                {label}
                <Select id={id} className="sc-select" aria-label={titleCase(field.name)} value={String(value)} onChange={onChange}
                    options={field.options.map(option => ({ value: option, label: option }))} />
            </div>
        );
    }
    if (field.kind === 'color') {
        return (
            <label htmlFor={id} className="sc-tile">
                {label}
                <span className="sc-colour">
                    <span className="sc-tile-value">{String(value)}</span>
                    <span className="sc-swatch" style={{ background: String(value) }}>
                        <Input id={id} type="color" variant="bare" aria-label={titleCase(field.name)} value={String(value)} onChange={event => onChange(event.target.value)} />
                    </span>
                </span>
            </label>
        );
    }
    return (
        <label htmlFor={id} className="sc-tile">
            {label}
            <Input id={id} variant="bare" wrapperClassName="min-w-0 flex-1" className="sc-text-input" value={String(value)} onChange={event => onChange(event.target.value)} />
        </label>
    );
}

function PropsTable({ doc }: { doc: ComponentDoc }) {
    return (
        <div className="sc-card overflow-x-auto">
            <table className="sc-table">
                <thead>
                    <tr><th>Prop</th><th>Type</th><th>Default</th><th>Description</th></tr>
                </thead>
                <tbody>
                    {doc.props.map(prop => (
                        <tr key={prop.name}>
                            <td>{prop.name}</td>
                            <td>{prop.type}</td>
                            <td>{prop.default ?? '-'}</td>
                            <td>{prop.description}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** The main preview, driven by the Customize values when the page has controls, else the first example. */
function MainPreview({ doc }: { doc: ComponentDoc }) {
    const controls = doc.controls;
    const [values, setValues] = useState<ControlValues>(() => controls ? defaultValues(controls.fields) : {});
    const main = doc.examples[0];
    if (!controls) return main ? <PreviewBlock render={main.render} code={`${doc.importLine}\n\n${main.code}`} /> : null;
    const reset = () => setValues(defaultValues(controls.fields));
    return (
        <>
            <PreviewBlock render={() => controls.render(values)} code={`${doc.importLine}\n\n${controls.code(values)}`} onReset={reset} />
            <section className="sc-stack">
                <div className="sc-row">
                    <h2 className="sc-h2">Customize</h2>
                    <Button variant="bare" className="sc-ghost" onClick={reset}><Lucide.RotateCcw size={14} />Reset</Button>
                </div>
                <div className="sc-card sc-customize">
                    {controls.fields.map(field => (
                        <ControlTile key={field.name} field={field} value={values[field.name]} onChange={value => setValues(prev => ({ ...prev, [field.name]: value }))} />
                    ))}
                </div>
            </section>
        </>
    );
}

function InstallBlock({ doc }: { doc: ComponentDoc }) {
    const [tab, setTab] = useState<'install' | 'import'>('install');
    return (
        <section className="sc-stack">
            <div className="sc-row">
                <h2 className="sc-h2">Install and import</h2>
                <PillTabs label="Install or import" value={tab} onChange={setTab} options={[{ value: 'install', label: 'Install' }, { value: 'import', label: 'Import' }]} />
            </div>
            {tab === 'install' ? <Code code={INSTALL} language="bash" /> : <Code code={doc.importLine} />}
        </section>
    );
}

/** The other examples in one block: a pill tab per example over one preview. */
function ExamplesBlock({ doc, examples }: { doc: ComponentDoc; examples: ExampleDoc[] }) {
    const [index, setIndex] = useState('0');
    const example = examples[Math.min(Number(index), examples.length - 1)];
    return (
        <section className="sc-stack">
            <div className="sc-row">
                <h2 className="sc-h2">Examples</h2>
                {examples.length > 1 && <PillTabs label="Example" value={index} onChange={setIndex}
                    options={examples.map((item, i) => ({ value: String(i), label: item.title }))} />}
            </div>
            {example.description && <p className="sc-muted">{example.description}</p>}
            <PreviewBlock key={doc.id + example.title} render={example.render} code={`${doc.importLine}\n\n${example.code}`} />
        </section>
    );
}

function ComponentPage({ doc }: { doc: ComponentDoc }) {
    // With controls every example is listed below, since the main preview shows the Customize values.
    const rest = doc.controls ? doc.examples : doc.examples.slice(1);
    return (
        <article className="mx-auto flex max-w-5xl flex-col gap-[var(--sc-s8)] px-[var(--sc-s8)] py-[var(--sc-s8)]">
            <header className="flex flex-col gap-[var(--sc-s2)]">
                <div className="flex items-center gap-[var(--sc-s3)]">
                    <h1 className="sc-h1">{doc.title}</h1>
                    <Badge>{doc.group}</Badge>
                </div>
                <p className="sc-muted max-w-2xl">{doc.description}</p>
            </header>
            {doc.page && doc.page()}
            {doc.page && doc.props.length > 0 && <section className="sc-stack">
                <h2 className="sc-h2">Props</h2>
                <PropsTable doc={doc} />
            </section>}
            {!doc.page && <>
            <MainPreview doc={doc} />
            <InstallBlock doc={doc} />
            {rest.length > 0 && <ExamplesBlock doc={doc} examples={rest} />}
            <section className="sc-stack">
                <h2 className="sc-h2">Props</h2>
                <PropsTable doc={doc} />
            </section>
            </>}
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
        <div className="sc-root flex h-full min-h-0 w-full">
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
