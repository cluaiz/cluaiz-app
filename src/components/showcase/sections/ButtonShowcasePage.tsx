import { useState } from 'react';
import { Icons as AnimatedIcons } from '../../animate-ui/icons';
import { Button } from '../../ui/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { Input } from '../../ui/Input';
import { BUTTON_DOCS, type ButtonExampleKind } from '../docs/Button.docs';
import { defaultVariableValues, type VariableValues } from '../variables/variableSchema';
import { VariableControlsBar } from '../variables/VariableControlsBar';
import { PreviewCodeSection } from './PreviewCodeSection';
import { ShowcaseLiveStage } from './ShowcaseLiveStage';

const { Sparkles, ArrowRight } = AnimatedIcons;

function renderButtonExample(kind: ButtonExampleKind) {
    switch (kind) {
        case 'sizes':
            return (
                <div className="flex flex-wrap items-center gap-3">
                    <Button size="sm" variant="outline">Small</Button>
                    <Button size="default" variant="outline">Default</Button>
                    <Button size="lg" variant="outline">Large</Button>
                    <Button size="icon" variant="outline" aria-label="Sparkles">
                        <Sparkles className="h-4 w-4" />
                    </Button>
                </div>
            );
        case 'states':
            return (
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="default">Primary</Button>
                    <Button variant="secondary">Secondary</Button>
                    <Button variant="destructive">Destructive</Button>
                    <Button disabled>Disabled</Button>
                </div>
            );
        case 'with-icon':
            return (
                <div className="flex flex-wrap items-center gap-3">
                    <Button variant="default">
                        <Sparkles className="mr-2 h-4 w-4" />
                        Generate
                    </Button>
                    <Button variant="outline">
                        Continue
                        <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                </div>
            );
        case 'in-form':
            return (
                <div className="flex w-full max-w-md flex-col gap-3">
                    <Input placeholder="Project name..." />
                    <div className="flex justify-end gap-2">
                        <Button variant="outline">Cancel</Button>
                        <Button variant="default">Create Project</Button>
                    </div>
                </div>
            );
    }
}

interface ButtonShowcasePageProps {
    copiedText: string | null;
    onCopy: (text: string) => void;
}

/**
 * Section 4a Button showcase page:
 * Title + description -> Preview | Code + Customize panel -> Stacked Examples -> Install, Import & Props table.
 */
export function ButtonShowcasePage({ copiedText, onCopy }: ButtonShowcasePageProps) {
    const defaultValues = () => defaultVariableValues({
        exports: ['Button'],
        variables: BUTTON_DOCS.controls,
        buildCode: BUTTON_DOCS.buildCode,
        examples: [],
    });

    const [values, setValues] = useState<VariableValues>(defaultValues);
    const liveCode = BUTTON_DOCS.buildCode(values);

    return (
        <div className="space-y-8">
            <header className="space-y-1">
                <h1 className="text-2xl font-black tracking-tight text-[var(--text-primary)]">
                    {BUTTON_DOCS.title}
                </h1>
                <p className="text-sm text-[var(--text-secondary)]">
                    {BUTTON_DOCS.description}
                </p>
            </header>

            <PreviewCodeSection
                preview={<ShowcaseLiveStage id="button" values={values} onChange={setValues} />}
                code={liveCode}
                copiedText={copiedText}
                onCopy={onCopy}
                footer={
                    <VariableControlsBar
                        controls={BUTTON_DOCS.controls}
                        values={values}
                        onChange={setValues}
                        onReset={() => setValues(defaultValues())}
                    />
                }
            />

            <section className="space-y-4">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">Examples</h2>
                <div className="space-y-4">
                    {BUTTON_DOCS.examples.map((example) => (
                        <PreviewCodeSection
                            key={example.id}
                            title={example.title}
                            description={example.description}
                            preview={renderButtonExample(example.kind)}
                            code={example.code}
                            copiedText={copiedText}
                            onCopy={onCopy}
                        />
                    ))}
                </div>
            </section>

            <section className="space-y-4">
                <h2 className="text-lg font-bold text-[var(--text-primary)]">Install and import</h2>
                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm">Package Setup</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-4 py-2.5">
                            <code className="font-mono text-xs text-[var(--text-primary)]">{BUTTON_DOCS.installCommand}</code>
                            <Button size="sm" variant="outline" onClick={() => onCopy(BUTTON_DOCS.installCommand)}>
                                {copiedText === BUTTON_DOCS.installCommand ? 'Copied' : 'Copy'}
                            </Button>
                        </div>
                        <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-color)] bg-[var(--bg-primary)] px-4 py-2.5">
                            <code className="font-mono text-xs text-[var(--text-primary)]">{BUTTON_DOCS.importStatement}</code>
                            <Button size="sm" variant="outline" onClick={() => onCopy(BUTTON_DOCS.importStatement)}>
                                {copiedText === BUTTON_DOCS.importStatement ? 'Copied' : 'Copy'}
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="pb-3">
                        <CardTitle className="text-sm">Props</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="border-b border-[var(--border-color)] text-[var(--text-muted)]">
                                        <th className="py-2 pr-4 font-semibold">Name</th>
                                        <th className="py-2 pr-4 font-semibold">Type</th>
                                        <th className="py-2 pr-4 font-semibold">Default</th>
                                        <th className="py-2 font-semibold">Meaning</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {BUTTON_DOCS.propsTable.map((prop) => (
                                        <tr key={prop.name} className="border-b border-[var(--border-color)]/60 last:border-b-0">
                                            <td className="py-2.5 pr-4 font-mono font-semibold text-[var(--text-primary)]">{prop.name}</td>
                                            <td className="py-2.5 pr-4 font-mono text-[var(--accent-color)]">{prop.type}</td>
                                            <td className="py-2.5 pr-4 font-mono text-[var(--text-secondary)]">{prop.defaultValue}</td>
                                            <td className="py-2.5 text-[var(--text-secondary)]">{prop.meaning}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </CardContent>
                </Card>
            </section>
        </div>
    );
}
