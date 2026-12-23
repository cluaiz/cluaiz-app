import type { ReactNode } from 'react';
import { SchemaForm, type Schema } from '@cluaiz/ui/form';
import { Input, TextArea } from '@cluaiz/ui/input';
import { Dropdown } from '@cluaiz/ui/select';
import { Tabs } from '@cluaiz/ui/navigation';
import type { FlowNodeRef } from '../../../../api/engine/automation';
import { setValue } from '../../model/flowDoc';
import type { WebNode } from '../../model/webNodes';
import { Row, Section, YamlPart } from '../fields';
import { ConnectionField } from '../http/Connections';
import { Rows } from './Rows';
import type { NodeContext } from '../types';
import { useEditorHome } from '../../studio/editorHome';
import { asksApproval, BODIES, bodyChanges, bodyOf, fieldKept, fieldRowsOf, fieldsAllowed, fieldsValue, FORMATS, isWrite, keepFields, MAX_FIELD_NAME,
    MAX_FIELDS, methodChanges, METHODS, pairsOf, pairsValue, type Body, type FieldRow, type Pair } from './webFields';

type Input = Record<string, unknown>;
const object = (value: unknown): value is Input => value !== null && typeof value === 'object' && !Array.isArray(value);
const str = (value: unknown) => typeof value === 'string' ? value : '';

/** The fields each node draws in its sections; the tool's other fields follow in "Options", from its own schema */
const DRAWN: Record<WebNode, string[]> = {
    http: ['method', 'url', 'connection', 'query', 'json', 'text', 'form', 'file'],
    page: ['url', 'selector', 'attribute', 'format', 'fields', 'exclude'],
    links: ['discover_url'], crawl: ['crawl_url', 'sitemap_url', 'depth', 'max_pages'],
    browser: [], sql: ['sql'], mongo: ['connectionId', 'database', 'collection', 'filter', 'documents'],
};
/** Tools with more than one operation: a picker over the functions the Engine lists for them */
const OPERATIONS: Partial<Record<WebNode, (node: FlowNodeRef) => boolean>> = {
    browser: node => node.ref.startsWith('mcp:browser/'),
    mongo: node => node.ref.startsWith('mcp:mongodb/') || node.ref.startsWith('mcp:mongodb-write/'),
};
const SQL_MODES = [{ id: 'mcp:sql-database/execute_sql', label: 'Read' }, { id: 'mcp:sql-database-write/execute_sql', label: 'Write' }];

/**
 * The Input of a web node in n8n's sections (HTTP Request V3 `Description.ts`, the HTML node's Extraction Values),
 * over the tool's own input; what a section does not draw still shows under "Options" from the tool's schema.
 */
export function WebInput({ ctx, node, schema, step }: { ctx: NodeContext; node: WebNode; schema: Schema | null;
    /** The step's own fields besides its kind (a tool step's per-call `settings`), shown in the same Options */
    step: { names: string[]; properties: Record<string, unknown>; resolve: (part: Schema) => Schema } }) {
    const home = useEditorHome();
    const input: Input = object(ctx.value.with) ? ctx.value.with : {};
    const put = (name: string, next: unknown) => ctx.set(['with', name], next);
    /** Several fields as one change (one undo step) */
    const putMany = (changes: [string, unknown][]) => ctx.edit(file => changes.forEach(([name, next]) => setValue([...ctx.path, 'with', name], next)(file)));
    const text = (name: string, label: string, placeholder = '') => <Row label={label}>
        <Input sizeVariant="sm" aria-label={label} value={str(input[name])} placeholder={placeholder} onChange={event => put(name, event.target.value || undefined)} />
    </Row>;
    const number = (name: string, label: string) => <Row label={label}>
        <Input sizeVariant="sm" type="number" aria-label={label} wrapperClassName="w-32" value={input[name] === undefined ? '' : String(input[name])}
            onChange={event => put(name, event.target.value === '' ? undefined : Number(event.target.value))} />
    </Row>;
    const ops = OPERATIONS[node];
    const current = str(ctx.value.tool);
    const operation = ops && <Row label="Operation" hint={ctx.nodes.some(ops) ? undefined : 'An MCP tool lists its operations after it has started once.'}>
        <Dropdown size="sm" searchable aria-label="Operation" value={current} placeholder="Pick an operation"
            options={[...ctx.nodes.filter(ops).map(item => ({ value: item.ref, label: item.title || item.ref.split('/').pop() || item.ref, description: item.description })),
                ...(current && !ctx.nodes.some(item => item.ref === current) ? [{ value: current, label: current.split('/').pop() || current, description: current }] : [])]}
            onChange={ref => ctx.edit(file => { setValue([...ctx.path, 'tool'], ref)(file);
                setValue([...ctx.path, 'with'], keepFields(input, ctx.nodes.find(item => item.ref === ref)?.input_schema, ref))(file); })} />
    </Row>;

    const sections: ReactNode[] = [];
    if (node === 'http') {
        const body = bodyOf(input);
        sections.push(<Section key="request" title="Request" hint={asksApproval(input) ? 'Asks for your approval when it runs: you see the method, address, connection and body size first.' : undefined}>
            <div className="flex items-end gap-sm">
                <Row label="Method"><Dropdown size="sm" aria-label="Method" value={str(input.method) || 'GET'} options={METHODS.map(m => ({ value: m, label: m }))}
                    onChange={method => putMany(methodChanges(input, method))} /></Row>
                <div className="min-w-0 flex-1">{text('url', 'URL', 'https://api.example.com/items')}</div>
            </div>
        </Section>,
        <Section key="auth" title="Connection" hint="A saved key for this address. Every request that uses a connection asks for your approval.">
            <ConnectionField value={input.connection} onChange={ref => put('connection', ref)} />
        </Section>,
        <Section key="query" title="Query"><Rows<Pair> rows={pairsOf(input.query)} empty={{ name: '', value: '' }} max={64}
            columns={[{ key: 'name', label: 'Name' }, { key: 'value', label: 'Value' }]} onChange={rows => put('query', pairsValue(rows))} /></Section>);
        if (isWrite(input)) sections.push(<Section key="body" title="Body">
            <Dropdown size="sm" aria-label="Body type" value={body} options={BODIES} onChange={next => putMany(bodyChanges(input, next as Body, home ?? undefined))} />
            {body === 'json' && <YamlPart value={input.json} height={140} onChange={next => put('json', next)} />}
            {body === 'text' && <TextArea sizeVariant="sm" aria-label="Body text" rows={4} value={str(input.text)} onChange={event => put('text', event.target.value)} />}
            {body === 'form' && <Rows<Pair> rows={pairsOf(input.form)} empty={{ name: '', value: '' }} max={64}
                columns={[{ key: 'name', label: 'Name' }, { key: 'value', label: 'Value' }]} onChange={rows => put('form', pairsValue(rows) ?? [])} />}
            {body === 'file' && <Row label="File" hint="project_id, path inside the project, sha256 of the file; field for a multipart upload.">
                <YamlPart value={input.file} height={110} onChange={next => put('file', next)} /></Row>}
        </Section>);
    }
    if (node === 'page') sections.push(<Section key="page" title="Page">{text('url', 'URL', 'https://example.com/pricing')}</Section>,
        <Section key="what" title="What to read" hint="Empty: the whole page. A CSS selector reads only what it picks, in page order.">
            {text('selector', 'CSS selector', 'article, #price, nav a')}
            {text('attribute', 'Attribute (optional)', 'href')}
            <Row label="Format"><Dropdown size="sm" aria-label="Format" value={str(input.format) || 'text'} options={FORMATS.map(f => ({ value: f, label: f }))} onChange={f => put('format', f)} /></Row>
        </Section>,
        <Section key="fields" title="Fields" hint={fieldsAllowed(input) ? `Named values from each row the selector picks (up to ${MAX_FIELDS}).`
            : 'Pick a row selector, the text or CSV format and no attribute to read named fields.'}>
            {!fieldsAllowed(input) && (input.fields !== undefined || input.exclude !== undefined)
                && <p role="alert" className="text-xs text-[var(--status-warning)]">The tool refuses Fields and Leave out with this selector, format or attribute. Change them back, or remove the rows.</p>}
            {(fieldsAllowed(input) || input.fields !== undefined || input.exclude !== undefined) && <>
                <Rows<FieldRow> rows={fieldRowsOf(input.fields)} empty={{ name: '', selector: '', attribute: '' }} max={MAX_FIELDS} keep={fieldKept}
                    columns={[{ key: 'name', label: 'Name', maxLength: MAX_FIELD_NAME }, { key: 'selector', label: 'Selector' }, { key: 'attribute', label: 'Attribute' }]} onChange={rows => put('fields', fieldsValue(rows))} />
                {text('exclude', 'Leave out (CSS)', '.ad, script')}
            </>}
        </Section>);
    if (node === 'links') sections.push(<Section key="links" title="Page">{text('discover_url', 'URL', 'https://example.com')}</Section>);
    if (node === 'crawl') sections.push(<Section key="start" title="Start" hint="For a big site, put this step in a Repeat and pass the result's continuation back each round.">
        {text('crawl_url', 'Start URL', 'https://example.com')}{text('sitemap_url', 'Sitemap (optional)', 'https://example.com/sitemap.xml')}
        <div className="flex gap-sm">{number('depth', 'Depth')}{number('max_pages', 'Max pages')}</div>
    </Section>);
    if (node === 'browser') sections.push(<Section key="op" title="Operation">{operation}</Section>);
    if (node === 'sql') sections.push(<Section key="sql" title="Query" hint={current.includes('-write/') ? 'A write asks for your approval when it runs.' : 'Read only, at most 100 rows.'}>
        <Tabs variant="track" size="sm" aria-label="Read or write" items={SQL_MODES} value={current} onChange={ref => ctx.set(['tool'], ref)} />
        <TextArea sizeVariant="sm" aria-label="SQL" rows={5} className="font-mono" value={str(input.sql)} placeholder="SELECT id, name FROM customers LIMIT 10" onChange={event => put('sql', event.target.value || undefined)} />
    </Section>);
    if (node === 'mongo') sections.push(<Section key="mongo" title="Collection" hint={current.includes('-write/') ? 'An insert asks for your approval when it runs.' : undefined}>
        {operation}{text('database', 'Database', 'shop')}{text('collection', 'Collection', 'orders')}
        <Row label={current.includes('-write/') ? 'Documents' : 'Filter'}>
            <YamlPart value={current.includes('-write/') ? input.documents : input.filter} height={120} onChange={next => put(current.includes('-write/') ? 'documents' : 'filter', next)} />
        </Row>
    </Section>);
    const drawn = DRAWN[node];
    const rest = schema && object(schema.properties) ? Object.keys(schema.properties).filter(name => !drawn.includes(name)) : [];
    // One list for both: the step's own fields go by `step.<name>` so they cannot meet a tool field of the same name
    const STEP = 'step.';
    const titled = (name: string) => { const part = step.properties[name]; return object(part) ? { title: name[0].toUpperCase() + name.slice(1), ...part } : part; };
    const options = { ...Object.fromEntries(rest.map(name => [name, (schema!.properties as Input)[name]])), ...Object.fromEntries(step.names.map(name => [STEP + name, titled(name)])) };
    return <div className="space-y-6">
        {sections}
        {Object.keys(options).length > 0 && <Section title="Options">
            <SchemaForm schema={{ ...(schema ?? { type: 'object' }), required: [], properties: options }} resolve={step.resolve}
                value={{ ...input, ...Object.fromEntries(step.names.map(name => [STEP + name, ctx.value[name]])) }}
                onChange={(name, next) => name.startsWith(STEP) ? ctx.set([name.slice(STEP.length)], next) : put(name, next)} />
        </Section>}
    </div>;
}
