import { useEffect, useState } from 'react';
import { ToastContainer } from '../ui/toast/ToastContainer';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { useShowcaseState } from './state';
import { useShowcaseSelection } from './selection';
import { FoundationDemos } from './FoundationDemos';
import { PrimitiveDemos } from './PrimitiveDemos';
import { DropdownDemos } from './DropdownDemos';
import { OverlayDemos } from './OverlayDemos';
import { EffectDemos } from './EffectDemos';
import { FeedbackDemos } from './FeedbackDemos';
import { MediaDemos } from './MediaDemos';
import { ComponentReference } from './ComponentReference';
import { ButtonShowcasePage } from './sections/ButtonShowcasePage';
import { PreviewCodeSection } from './sections/PreviewCodeSection';
import { ShowcaseLiveStage } from './sections/ShowcaseLiveStage';
import { VariableControlsBar } from './variables/VariableControlsBar';
import { COMPONENT_SHOWCASE_SPECS, defaultVariableValues, type VariableValues } from './variables/variableSchema';

export function ShowcaseShell() {
    const state = useShowcaseState();
    const { selectedId, copiedText, copyToClipboard, activeItem } = state;
    const { searchQuery, setSearchQuery } = useShowcaseSelection();
    const spec = COMPONENT_SHOWCASE_SPECS[selectedId];
    const [varValues, setVarValues] = useState<VariableValues>(() => defaultVariableValues(spec));

    useEffect(() => {
        setVarValues(defaultVariableValues(spec));
    }, [selectedId, spec]);

    const liveCode = spec ? spec.buildCode(varValues) : `import '@cluaiz/ui/styles.css';\n// Source: ${activeItem.path}`;

    return (
        <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--bg-primary)] font-sans text-[var(--text-primary)]">
            <ToastContainer />

            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] bg-[var(--bg-secondary)]/30 px-6 py-3">
                <div className="flex items-center gap-2.5">
                    <span className="text-sm font-black tracking-tight text-[var(--text-primary)]">@cluaiz/sdk</span>
                    <Badge variant="outline">UI Showcase</Badge>
                </div>
                <div className="flex items-center gap-3">
                    <div className="w-56 sm:w-72">
                        <Input
                            sizeVariant="sm"
                            placeholder="Search SDK components..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                    <Badge variant="secondary">Theme: App</Badge>
                </div>
            </header>

            <main className="flex-1 overflow-y-auto">
                {state.copyError && <p role="alert" className="p-3 text-sm text-[var(--text-primary)]">{state.copyError}</p>}

                <div className="max-w-5xl space-y-6 p-8">
                    {selectedId === 'button' ? (
                        <ButtonShowcasePage copiedText={copiedText} onCopy={copyToClipboard} />
                    ) : (
                        <>
                            <div className="flex flex-col justify-between gap-3 border-b border-[var(--border-color)] pb-5 md:flex-row md:items-center">
                                <div>
                                    <div className="flex flex-wrap items-center gap-2.5">
                                        <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
                                            {activeItem.label}
                                        </h1>
                                        <Badge variant="outline">{activeItem.path}</Badge>
                                    </div>
                                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                                        {activeItem.description}
                                    </p>
                                </div>
                                <Button variant="outline" size="sm" onClick={() => copyToClipboard(activeItem.path)}>
                                    {copiedText === activeItem.path ? 'Copied Path!' : 'Copy Path'}
                                </Button>
                            </div>

                            {spec && (
                                <PreviewCodeSection
                                    title="Interactive Preview"
                                    description="Toggle Preview or Code, and customize variables below."
                                    preview={<ShowcaseLiveStage id={selectedId} values={varValues} onChange={setVarValues} />}
                                    code={liveCode}
                                    copiedText={copiedText}
                                    onCopy={copyToClipboard}
                                    footer={
                                        <VariableControlsBar
                                            controls={spec.variables}
                                            values={varValues}
                                            onChange={setVarValues}
                                            onReset={() => setVarValues(defaultVariableValues(spec))}
                                        />
                                    }
                                />
                            )}

                            <div className="space-y-4">
                                <FoundationDemos {...state} />
                                <PrimitiveDemos {...state} />
                                <DropdownDemos {...state} />
                                <OverlayDemos {...state} />
                                <EffectDemos {...state} />
                                <FeedbackDemos {...state} />
                                <MediaDemos {...state} />
                            </div>

                            <ComponentReference id={selectedId} onCopy={copyToClipboard} copiedText={copiedText} />
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
