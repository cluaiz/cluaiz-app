import React, { useEffect, useState } from 'react';
import { useApiStore } from '../../../store/api/useApiStore';
import { ApiDocumentation } from './ApiDocumentation';
import { CodeEditor } from '../../../components/ui/CodeEditor';
import { CustomDropdown } from '@cluaiz/ui/select';
import { FileText, Code2, Braces, Sliders, Check, Copy, Sparkles, RotateCcw } from '../../../../packages/sdk/src/icons/animated/named';

export const RequestTabs: React.FC = () => {
    const {
        activeEndpoint,
        activeTab,
        reqBody,
        reqHeaders,
        reqLanguage,
        installedModels,
        setActiveTab,
        setReqBody,
        setReqHeaders,
        resetPayload
    } = useApiStore();

    const [activeSnippetLang, setActiveSnippetLang] = useState<string>('curl');
    const [copiedSnippet, setCopiedSnippet] = useState(false);
    const [payloadExample, setPayloadExample] = useState('');
    useEffect(() => setPayloadExample(''), [activeEndpoint?.path]);

    const handleCopySnippet = (code: string) => {
        navigator.clipboard.writeText(code);
        setCopiedSnippet(true);
        setTimeout(() => setCopiedSnippet(false), 2000);
    };

    const handleFormatJson = () => {
        try {
            const parsed = JSON.parse(reqBody);
            setReqBody(JSON.stringify(parsed, null, 2));
        } catch {
            // Cannot format invalid JSON
        }
    };

    const examples = activeEndpoint?.examples || [];
    const activeSnippet =
        examples.find((e) => e.language.toLowerCase() === activeSnippetLang.toLowerCase()) ||
        examples[0];

    return (
        <div className="flex flex-col h-full w-full bg-[var(--bg-primary)]">
            {/* Tab Navigation */}
            {/* Phone and tablet: the tabs scroll sideways instead of being cut off */}
            <div className="flex items-center gap-xs px-md pt-sm bg-[var(--bg-secondary)] border-b border-[var(--border-color)] select-none max-lg:overflow-x-auto max-lg:[scrollbar-width:none]">
                <button
                    type="button"
                    onClick={() => setActiveTab('params')}
                    className={`flex items-center gap-1.5 px-md py-1.5 text-sm font-medium border-b-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                        activeTab === 'params'
                            ? 'border-[var(--accent-color)] text-[var(--accent-color)]'
                            : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    <Braces className="w-3.5 h-3.5" />
                    <span>Body Payload</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('headers')}
                    className={`flex items-center gap-1.5 px-md py-1.5 text-sm font-medium border-b-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                        activeTab === 'headers'
                            ? 'border-[var(--accent-color)] text-[var(--accent-color)]'
                            : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    <Sliders className="w-3.5 h-3.5" />
                    <span>Headers</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('docs')}
                    className={`flex items-center gap-1.5 px-md py-1.5 text-sm font-medium border-b-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                        activeTab === 'docs'
                            ? 'border-[var(--accent-color)] text-[var(--accent-color)]'
                            : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Documentation</span>
                </button>

                <button
                    type="button"
                    onClick={() => setActiveTab('snippets')}
                    className={`flex items-center gap-1.5 px-md py-1.5 text-sm font-medium border-b-2 shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                        activeTab === 'snippets'
                            ? 'border-[var(--accent-color)] text-[var(--accent-color)]'
                            : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    <Code2 className="w-3.5 h-3.5" />
                    <span>Code Snippets</span>
                </button>

                {activeTab === 'params' && (
                    <div className="ml-auto flex items-center gap-1.5 shrink-0 max-lg:pl-sm">
                        <button
                            type="button"
                            onClick={resetPayload}
                            className="px-sm py-0.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] border border-[var(--border-color)] rounded-sm transition-colors cursor-pointer flex items-center gap-xs"
                            title="Reset payload to default schema from definition"
                        >
                            <RotateCcw className="w-3 h-3" />
                            <span>Reset Schema</span>
                        </button>
                        <button
                            type="button"
                            onClick={handleFormatJson}
                            className="px-sm py-0.5 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)] border border-[var(--border-color)] rounded-sm transition-colors cursor-pointer"
                        >
                            Beautify JSON
                        </button>
                    </div>
                )}
            </div>

            {/* Tab Contents */}
            <div className="flex-1 overflow-auto p-md custom-scrollbar">
                {/* 1. Body Editor Tab */}
                {activeTab === 'params' && (
                    <div className="h-full flex flex-col">
                        {!!activeEndpoint?.payload_examples?.length && (
                            <div className="flex items-center gap-sm pb-sm">
                                <span className="text-sm text-[var(--text-muted)]">Payload example</span>
                                <CustomDropdown value={payloadExample} placeholder="Choose input type..."
                                    options={activeEndpoint.payload_examples.map(example => ({value: example.id, label: example.title}))}
                                    onChange={id => { useApiStore.getState().applyPayloadExample(id); setPayloadExample(id); }}
                                    floating />
                            </div>
                        )}
                        <div className="flex-1 min-h-0">
                            <CodeEditor
                                value={reqBody}
                                onChange={setReqBody}
                                language={reqLanguage || 'json'}
                                allowLanguageChange={false}
                            />
                        </div>
                    </div>
                )}

                {/* 2. Headers Tab */}
                {activeTab === 'headers' && (
                    <div className="h-full flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-[var(--text-muted)]">
                            Request Headers (JSON Object)
                        </label>
                        <div className="flex-1 min-h-0">
                            <CodeEditor
                                value={reqHeaders}
                                onChange={setReqHeaders}
                                language="json"
                                allowLanguageChange={false}
                            />
                        </div>
                    </div>
                )}

                {/* 3. Documentation Tab */}
                {activeTab === 'docs' && (
                    <div className="h-full pr-sm">
                        {activeEndpoint ? (
                            <div className="space-y-lg">
                                <div>
                                    <h3 className="text-base font-bold text-[var(--text-primary)] font-mono">
                                        {activeEndpoint.method} {activeEndpoint.path}
                                    </h3>
                                    <p className="mt-xs text-sm text-[var(--text-muted)] leading-relaxed">
                                        {activeEndpoint.desc}
                                    </p>
                                </div>

                                {activeEndpoint.params && activeEndpoint.params.length > 0 && (
                                    <div>
                                        <h4 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-sm">
                                            Parameters
                                        </h4>
                                        <div className="overflow-x-auto border border-[var(--border-color)] rounded-lg">
                                            <table className="w-full text-left text-sm">
                                                <thead className="bg-[var(--bg-secondary)] border-b border-[var(--border-color)] text-[var(--text-muted)]">
                                                    <tr>
                                                        <th className="p-sm font-mono">Name</th>
                                                        <th className="p-sm">Type</th>
                                                        <th className="p-sm">Required</th>
                                                        <th className="p-sm">Description</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-[var(--border-color)]">
                                                    {activeEndpoint.params.map((p) => (
                                                        <tr key={p.name} className="hover:bg-[var(--state-hover)]">
                                                            <td className="p-sm font-mono font-medium text-[var(--accent-color)]">
                                                                {p.name}
                                                            </td>
                                                            <td className="p-sm font-mono text-[var(--text-muted)]">
                                                                {p.type}
                                                            </td>
                                                            <td className="p-sm">
                                                                {p.req ? (
                                                                    <span className="text-2xs font-bold text-[var(--status-error)] bg-[var(--status-error)]/10 px-1.5 py-0.5 rounded-sm">
                                                                        Required
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-2xs text-[var(--text-muted)]">
                                                                        Optional
                                                                    </span>
                                                                )}
                                                            </td>
                                                            <td className="p-sm text-[var(--text-muted)] leading-relaxed">
                                                                {p.desc}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}

                                {activeEndpoint.docs_content && (
                                    <div className="pt-sm border-t border-[var(--border-color)]">
                                        <ApiDocumentation content={activeEndpoint.docs_content} />
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="text-sm text-[var(--text-muted)]">
                                Select an endpoint to view documentation.
                            </div>
                        )}
                    </div>
                )}

                {/* 4. Snippets Tab */}
                {activeTab === 'snippets' && (
                    <div className="h-full flex flex-col">
                        {examples.length > 0 ? (
                            <>
                                {/* Snippet Language Pills */}
                                <div className="flex items-center gap-1.5 pb-2.5 mb-sm border-b border-[var(--border-color)]">
                                    {examples.map((ex) => {
                                        const isSelected =
                                            (activeSnippet?.language || '').toLowerCase() ===
                                            ex.language.toLowerCase();

                                        return (
                                            <button
                                                key={ex.language}
                                                type="button"
                                                onClick={() => setActiveSnippetLang(ex.language)}
                                                className={`px-2.5 py-xs text-sm rounded-md font-medium transition-colors cursor-pointer ${
                                                    isSelected
                                                        ? 'bg-[var(--accent-color)] text-[var(--accent-contrast)] shadow-[var(--shadow-sm)]'
                                                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--state-hover)]'
                                                }`}
                                            >
                                                {ex.title}
                                            </button>
                                        );
                                    })}

                                    {activeSnippet && (
                                        <button
                                            type="button"
                                            onClick={() => handleCopySnippet(activeSnippet.code)}
                                            className="ml-auto flex items-center gap-xs px-2.5 py-xs text-sm rounded-md border border-[var(--border-color)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                                        >
                                            {copiedSnippet ? (
                                                <>
                                                    <Check className="w-3.5 h-3.5 text-[var(--status-success)]" />
                                                    <span className="text-[var(--status-success)]">Copied!</span>
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="w-3.5 h-3.5" />
                                                    <span>Copy Code</span>
                                                </>
                                            )}
                                        </button>
                                    )}
                                </div>

                                {/* Code Snippet Pre */}
                                {activeSnippet && (
                                    // The same editor as the request body, read only: real highlighting per language
                                    <div className="flex-1 min-h-0">
                                        <CodeEditor value={activeSnippet.code} readOnly allowLanguageChange={false}
                                            language={/^(curl|shell|bash|sh)$/i.test(activeSnippet.language) ? 'shell' : activeSnippet.language.toLowerCase()} />
                                    </div>
                                )}
                            </>
                        ) : (
                            <div className="text-sm text-[var(--text-muted)]">
                                No code snippets available for this endpoint.
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};
