import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const engineRoot = process.env.CLUAIZ_ENGINE_SOURCE || path.resolve(root, '../cluaiz');
const openRpcPath = path.join(engineRoot, 'docs/api/cep/openrpc.json');
const outFile = path.join(root, 'packages/cep/src/generated.ts');

function schemaToTs(schema) {
    if (!schema || typeof schema !== 'object') return 'unknown';
    if (Array.isArray(schema.enum) && schema.enum.length > 0) {
        return schema.enum.map(v => JSON.stringify(v)).join(' | ');
    }
    const rawType = schema.type;
    if (Array.isArray(rawType)) {
        return [...new Set(rawType.map(t => singleTypeToTs(t, schema)))].join(' | ');
    }
    if (typeof rawType === 'string') {
        const parts = rawType.split(/\s+/).filter(Boolean);
        if (parts.length > 1) {
            return [...new Set(parts.map(t => singleTypeToTs(t, schema)))].join(' | ');
        }
        return singleTypeToTs(rawType, schema);
    }
    if (Array.isArray(schema.anyOf) && schema.anyOf.length > 0) {
        return [...new Set(schema.anyOf.map(s => schemaToTs(s)))].join(' | ');
    }
    if (Array.isArray(schema.oneOf) && schema.oneOf.length > 0) {
        return [...new Set(schema.oneOf.map(s => schemaToTs(s)))].join(' | ');
    }
    return 'unknown';
}

function singleTypeToTs(type, schema) {
    switch (type) {
        case 'string': return 'string';
        case 'integer':
        case 'number': return 'number';
        case 'boolean': return 'boolean';
        case 'null': return 'null';
        case 'array': return `${schemaToTs(schema?.items)}[]`;
        case 'object': return 'Record<string, unknown>';
        default: return 'unknown';
    }
}

function safeProp(name) {
    return /^[A-Za-z_$][A-Za-z0-9_$]*$/.test(name) ? name : JSON.stringify(name);
}

function escapeDoc(text) {
    return String(text || '').replace(/\*\//g, '* /').replace(/\r?\n/g, ' ').trim();
}

const raw = JSON.parse(await fs.readFile(openRpcPath, 'utf8'));
const version = String(raw.info?.version ?? '0.0.0');
const methods = Array.isArray(raw.methods) ? raw.methods : [];

const groups = new Map();
const paramsLines = [];
const metaLines = [];

for (const m of methods) {
    const name = String(m.name);
    const dot = name.indexOf('.');
    const group = dot > 0 ? name.slice(0, dot) : 'root';
    const action = dot > 0 ? name.slice(dot + 1) : name;
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push({ name, action, summary: m.summary || '', params: Array.isArray(m.params) ? m.params : [] });

    const params = Array.isArray(m.params) ? m.params : [];
    const hasRequired = params.some(p => p.required === true);
    if (params.length === 0) {
        paramsLines.push(`    ${JSON.stringify(name)}: Record<string, never>;`);
    } else {
        const fields = params.map(p => {
            const opt = p.required === true ? '' : '?';
            return `${safeProp(p.name)}${opt}: ${schemaToTs(p.schema)}`;
        }).join('; ');
        paramsLines.push(`    ${JSON.stringify(name)}: { ${fields} };`);
    }

    const x = m['x-cep'] || {};
    metaLines.push(
        `    ${JSON.stringify(name)}: { group: ${JSON.stringify(group)}, scope: ${JSON.stringify(String(x.scope || 'read'))}, ownerOnly: ${Boolean(x.owner_only)}, execution: ${JSON.stringify(String(x.execution || 'sync'))}, hasRequiredParams: ${hasRequired} },`
    );
}

const groupInterfaceLines = [];
const groupBindingLines = [];

for (const [group, items] of [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    groupInterfaceLines.push(`    ${safeProp(group)}: {`);
    groupBindingLines.push(`        ${safeProp(group)}: {`);
    for (const item of items) {
        const hasRequired = item.params.some(p => p.required === true);
        const paramSig = item.params.length === 0
            ? `params?: Record<string, never>`
            : hasRequired
                ? `params: CepParamsMap[${JSON.stringify(item.name)}]`
                : `params?: CepParamsMap[${JSON.stringify(item.name)}]`;
        if (item.summary) {
            groupInterfaceLines.push(`        /** ${escapeDoc(item.summary)} */`);
        }
        groupInterfaceLines.push(`        ${safeProp(item.action)}<T = unknown>(${paramSig}): Promise<T>;`);
        groupBindingLines.push(
            `            ${safeProp(item.action)}: <T = unknown>(params?: unknown) => call<T>(${JSON.stringify(item.name)}, (params ?? {}) as never),`
        );
    }
    groupInterfaceLines.push(`    };`);
    groupBindingLines.push(`        },`);
}

const output = `// AUTO-GENERATED from Cluaiz Engine openrpc.json (${version}, ${methods.length} methods).
// Do not edit by hand — run: node scripts/generate-cep-client.mjs

export const CEP_CONTRACT_VERSION = ${JSON.stringify(version)} as const;
export const CEP_METHOD_COUNT = ${methods.length} as const;

export interface CepMethodMeta {
    readonly group: string;
    readonly scope: string;
    readonly ownerOnly: boolean;
    readonly execution: string;
    readonly hasRequiredParams: boolean;
}

export interface CepParamsMap {
${paramsLines.join('\n')}
}

export type CepMethodName = keyof CepParamsMap;

export const CEP_METHODS: Readonly<Record<CepMethodName, CepMethodMeta>> = Object.freeze({
${metaLines.join('\n')}
});

export type CepCaller = <T = unknown, M extends CepMethodName = CepMethodName>(
    method: M,
    params?: CepParamsMap[M],
) => Promise<T>;

export interface CepGroupsClient {
${groupInterfaceLines.join('\n')}
}

export function bindCepGroups(call: CepCaller): CepGroupsClient {
    return {
${groupBindingLines.join('\n')}
    };
}
`;

await fs.mkdir(path.dirname(outFile), { recursive: true });
await fs.writeFile(outFile, output, 'utf8');
console.log(`Generated ${outFile} (${methods.length} methods across ${groups.size} groups, Engine ${version}).`);
