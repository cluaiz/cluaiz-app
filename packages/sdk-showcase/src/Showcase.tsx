import React, { useMemo, useState } from 'react';
// Direct file imports (not the barrels) keep unused SDK parts, such as Lottie, out of the bundle.
import { Badge } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { IconButton } from '@cluaiz/ui/button';
import { Sidebar } from '@cluaiz/ui/layout';
import type { SidebarSection } from '@cluaiz/ui/layout';
import * as Lucide from '@cluaiz/ui/icon/lucide';
import { Button } from '@cluaiz/ui/button';
import { Dropdown } from '@cluaiz/ui/select';
import { ColorField } from '@cluaiz/ui/picker';
import { ElasticSlider } from '@cluaiz/ui/choice';
import { CodeBlock } from '@cluaiz/ui/markdown';
import { Tabs } from '@cluaiz/ui/navigation';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { COMPONENT_DOCS, GROUP_ORDER } from './registry';
import { defaultValues } from './controls';
import { SdkOverviewPage } from './SdkOverviewPage';
import './showcase-scale.css';
import type { ComponentDoc, ControlField, ControlValue, ControlValues, ExampleDoc, SectionDoc } from './types';

/** The install line: the @cluaiz packages the page's import line names (the SDK when it names none). */
function installLine(importLine: string): string {
    const names = [...new Set([...importLine.matchAll(/'(@cluaiz\/[a-z-]+)/g)].map(match => match[1]))];
    return `npm i ${(names.length ? names : ['@cluaiz/ui']).join(' ')}`;
}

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

/** The page a fresh showcase opens on: the colour tokens every component is built from. */
const DEFAULT_DOC_ID = COMPONENT_DOCS.some(doc => doc.id === 'foundations-colors') ? 'foundations-colors' : (COMPONENT_DOCS[0]?.id ?? '');

type Viewport = 'desktop' | 'tablet' | 'mobile';

const VIEWPORTS: { id: Viewport; label: string; icon: React.ReactElement; width: string }[] = [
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
        <IconButton size="sm" aria-label={copied ? 'Copied' : 'Copy code'} onClick={copy}>
            {copied ? <Lucide.Check size={14} /> : <Lucide.Copy size={14} />}
        </IconButton>
    );
}

/** Highlighted code: the SDK markdown CodeBlock (highlight.js colours, copy button). */
function Code({ code, language = 'tsx' }: { code: string; language?: string }) {
    return <div className="sc-code"><CodeBlock language={language} value={code} /></div>;
}

/** Preview | Code track tabs, viewport and copy buttons, over the preview card with a reset button. */
function PreviewBlock({ render, code, onReset, fill }: { render: () => React.ReactNode; code: string; onReset?: () => void; fill?: boolean }) {
    const [tab, setTab] = useState<'preview' | 'code'>('preview');
    const [viewport, setViewport] = useState<Viewport>('desktop');
    const [run, setRun] = useState(0);
    const width = VIEWPORTS.find(item => item.id === viewport)?.width ?? '100%';
    return (
        <div className="sc-stack">
            <div className="sc-row">
                <Tabs variant="track" aria-label="View" value={tab} onChange={setTab} items={[
                    { id: 'preview', label: 'Preview', icon: <Lucide.Eye size={14} /> },
                    { id: 'code', label: 'Code', icon: <Lucide.Code size={14} /> },
                ]} />
                {tab === 'preview' && <div className="ui-track">
                    {VIEWPORTS.map(item => (
                        <IconButton key={item.id} size="sm" aria-label={item.label} active={viewport === item.id} onClick={() => setViewport(item.id)}>
                            {item.icon}
                        </IconButton>
                    ))}
                    <IconButton size="sm" aria-label="Reset preview" onClick={() => { setRun(value => value + 1); onReset?.(); }}>
                        <Lucide.RotateCcw size={14} />
                    </IconButton>
                    <CopyButton code={code} />
                </div>}
            </div>
            {tab === 'preview' ? (
                <div className={fill ? 'sc-preview sc-preview-fill' : 'sc-preview'}>
                    <div key={run} className="@container flex w-full min-w-0 flex-wrap items-center justify-center gap-[var(--sc-s3)] overflow-x-auto" style={{ maxWidth: width }}>
                        {render()}
                    </div>
                </div>
            ) : (
                <Code code={code} />
            )}
        </div>
    );
}

/** One class or variable in monospace; a click copies exactly that text. */
function CopyChip({ text }: { text: string }) {
    const [copied, setCopied] = useState(false);
    const copy = () => void navigator.clipboard?.writeText(text).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1200); });
    return (
        <Button variant="bare" className="sc-copy-chip" title={`Copy ${text}`} onClick={copy}>
            <span className="sc-copy-text">{text}</span>
            {copied ? <Lucide.Check size={14} /> : <Lucide.Copy size={14} />}
        </Button>
    );
}

/** The preview card with no Code tab, and under it only what a developer copies: the classes or variables. */
function CopyPreview({ render, copy, onReset }: { render: () => React.ReactNode; copy: string[]; onReset?: () => void }) {
    const [run, setRun] = useState(0);
    return (
        <div className="sc-stack">
            <div className="sc-preview sc-preview-compact">
                <div className="sc-preview-reset">
                    <IconButton size="sm" className="sc-icon" aria-label="Reset preview" onClick={() => { setRun(value => value + 1); onReset?.(); }}>
                        <Lucide.RotateCcw size={14} />
                    </IconButton>
                </div>
                <div key={run} className="flex w-full flex-wrap items-center justify-center gap-[var(--sc-s3)]">{render()}</div>
            </div>
            <div className="sc-copy-bar">
                <span className="sc-copy-label">Copy</span>
                {copy.map(text => <CopyChip key={text} text={text} />)}
            </div>
        </div>
    );
}

function ControlTile({ field, value, onChange }: { field: ControlField; value: ControlValue; onChange: (value: ControlValue) => void }) {
    const id = `showcase-control-${field.name}`;
    const label = <span className="sc-tile-label">{titleCase(field.name)}</span>;
    if (field.kind === 'range') {
        const round = (n: number) => Math.round(n * 1000) / 1000;
        return (
            <ElasticSlider label={titleCase(field.name)} min={field.min} max={field.max} step={field.step ?? 1} value={Number(value)}
                onChange={onChange} formatValue={n => field.unit === '×' ? `× ${round(n)}` : `${round(n)}${field.unit ?? ''}`} />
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
        // The SDK Dropdown's field trigger: the label at the left, the value at the right, one control height.
        return (
            <Dropdown trigger="field" id={id} className="sc-field" label={titleCase(field.name)} value={String(value)} onChange={onChange}
                align="end" options={field.options.map(option => ({ value: option, label: option }))} />
        );
    }
    if (field.kind === 'color') {
        // The SDK ColorField: the same field trigger as the select tile, opening the SDK ColorPicker.
        return <ColorField className="sc-field" label={titleCase(field.name)} value={String(value)} onChange={onChange} />;
    }
    // The SDK Input with an inline label: the same box as the select and slider tiles.
    return <Input id={id} label={titleCase(field.name)} value={String(value)} onChange={event => onChange(event.target.value)} />;
}

function PropsTable({ doc }: { doc: ComponentDoc }) {
    // Foundations pages list CSS variables, not component props.
    const variables = doc.group === 'Foundations';
    return (
        <div className="sc-card overflow-x-auto">
            <table className="sc-table">
                <thead>
                    <tr><th>{variables ? 'Variable' : 'Prop'}</th><th>{variables ? 'Value' : 'Type'}</th><th>{variables ? 'Set by' : 'Default'}</th><th>{variables ? 'Used for' : 'Description'}</th></tr>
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
    if (!controls) return main ? <PreviewBlock fill={doc.fill} render={main.render} code={`${doc.importLine}\n\n${main.code}`} /> : null;
    const reset = () => setValues(defaultValues(controls.fields));
    return (
        <>
            {controls.copy
                ? <CopyPreview render={() => controls.render(values, next => setValues(prev => ({ ...prev, ...next })))} copy={controls.copy(values)} onReset={reset} />
                : <PreviewBlock fill={doc.fill} render={() => controls.render(values, next => setValues(prev => ({ ...prev, ...next })))} code={`${doc.importLine}\n\n${controls.code(values)}`} onReset={reset} />}
            {controls.fields.length > 0 && <section className="sc-stack">
                <div className="sc-row">
                    <h2 className="sc-h2">Customize</h2>
                    <Button variant="bare" className="sc-ghost" onClick={reset}><Lucide.RotateCcw size={14} />Reset</Button>
                </div>
                <div className="sc-card sc-customize">
                    {controls.fields.map(field => (
                        <ControlTile key={field.name} field={field} value={values[field.name]} onChange={value => setValues(prev => ({ ...prev, [field.name]: value }))} />
                    ))}
                </div>
            </section>}
        </>
    );
}

function InstallBlock({ doc }: { doc: ComponentDoc }) {
    const [tab, setTab] = useState<'install' | 'import'>('install');
    return (
        <section className="sc-stack">
            <div className="sc-row">
                <h2 className="sc-h2">Install and import</h2>
                <Tabs variant="track" aria-label="Install or import" value={tab} onChange={setTab} items={[{ id: 'install', label: 'Install' }, { id: 'import', label: 'Import' }]} />
            </div>
            {tab === 'install' ? <Code code={installLine(doc.importLine)} language="bash" /> : <Code code={doc.importLine} />}
        </section>
    );
}

/** The other examples in one block: a track tab per example (extra ones move into More) over one preview. */
function ExamplesBlock({ doc, examples }: { doc: ComponentDoc; examples: ExampleDoc[] }) {
    const [index, setIndex] = useState('0');
    const example = examples[Math.min(Number(index), examples.length - 1)];
    return (
        <section className="sc-stack">
            <div className="sc-row">
                <h2 className="sc-h2">Examples</h2>
                {examples.length > 1 && <Tabs variant="track" aria-label="Example" value={index} onChange={setIndex}
                    items={examples.map((item, i) => ({ id: String(i), label: item.title }))} />}
            </div>
            {example.description && <p className="sc-muted">{example.description}</p>}
            {example.copy
                ? <CopyPreview key={doc.id + example.title} render={example.render} copy={example.copy} />
                : <PreviewBlock fill={doc.fill} key={doc.id + example.title} render={example.render} code={`${doc.importLine}\n\n${example.code}`} />}
        </section>
    );
}

/** Each section on its own: a heading, a line of text, the preview, then only the classes or variables to copy. */
function SectionsBlock({ sections }: { sections: SectionDoc[] }) {
    return (
        <>
            {sections.map((section, i) => (
                <React.Fragment key={section.title}>
                    {section.group && section.group !== sections[i - 1]?.group && <h2 className="sc-h2">{section.group}</h2>}
                    <section className="sc-stack">
                        <h3 className="sc-h3 sc-section-title">{section.title}</h3>
                        {section.description && <p className="sc-muted">{section.description}</p>}
                        <CopyPreview render={section.render} copy={section.copy} />
                    </section>
                </React.Fragment>
            ))}
        </>
    );
}

function ComponentPage({ doc }: { doc: ComponentDoc }) {
    // With controls every example is listed below, since the main preview shows the Customize values.
    const rest = doc.controls ? doc.examples : doc.examples.slice(1);
    return (
        <article className="mx-auto flex w-full min-w-0 max-w-5xl flex-col gap-[var(--sc-s6)] px-[var(--sc-s3)] py-[var(--sc-s6)] sm:gap-[var(--sc-s8)] sm:px-[var(--sc-s6)] sm:py-[var(--sc-s8)] lg:px-[var(--sc-s8)]">
            <header className="flex min-w-0 flex-col gap-[var(--sc-s2)]">
                <div className="flex flex-wrap items-center gap-[var(--sc-s3)]">
                    <h1 className="sc-h1">{doc.title}</h1>
                    <Badge tone="accent">{doc.group}</Badge>
                </div>
                <p className="sc-muted">{doc.description}</p>
            </header>
            {/* A free-form page (Icon) draws its own content; a Foundations page with controls also gets the preview. */}
            {(!doc.page || doc.controls) && <>
            <MainPreview doc={doc} />
            <InstallBlock doc={doc} />
            {rest.length > 0 && <ExamplesBlock doc={doc} examples={rest} />}
            </>}
            {doc.sections && <SectionsBlock sections={doc.sections} />}
            {doc.page && doc.page()}
            {(doc.props.length > 0 || !doc.page) && <section className="sc-stack">
                <h2 className="sc-h2">{doc.group === 'Foundations' ? 'Variables' : 'Props'}</h2>
                <PropsTable doc={doc} />
            </section>}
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
    const [ownId, setOwnId] = useState(initialId ?? DEFAULT_DOC_ID);
    const activeId = controlledId || ownId;
    const select = (id: string) => { setOwnId(id); onSelect?.(id); };
    const docs = useMemo(() => filterDocs(query), [query]);
    const sections = useMemo(() => buildSections(docs), [docs]);
    const active = COMPONENT_DOCS.find(doc => doc.id === activeId);

    return (
        <div className={hideSidebar ? 'sc-root sc-root-flow w-full min-w-0' : 'sc-root flex h-full min-h-0 w-full'}>
            {!hideSidebar && <Sidebar
                sections={sections}
                activeId={activeId}
                onSelect={select}
                collapsed={collapsed}
                onCollapsedChange={setCollapsed}
                aria-label="SDK components"
                header={collapsed ? null : (
                    <div className="flex flex-col gap-sm p-md">
                        <span className="text-base font-semibold">Cluaiz SDK</span>
                        <Input sizeVariant="sm" placeholder="Search components" value={query} onChange={event => setQuery(event.target.value)} leftIcon={<Lucide.Sparkles size={12} />} />
                    </div>
                )}
            />}
            <main className={hideSidebar ? 'w-full min-w-0' : 'min-w-0 flex-1 overflow-y-auto'}>
                {activeId === 'overview' ? (
                    <SdkOverviewPage onOpenComponent={select} />
                ) : active ? (
                    <ComponentPage key={active.id} doc={active} />
                ) : (
                    <p className="p-2xl text-base text-[var(--text-muted)]">No component matches.</p>
                )}
            </main>
        </div>
    );
}
