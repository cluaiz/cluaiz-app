import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Input, TextArea } from '@cluaiz/ui/input';
import { mergeWidgetAiPolicy, type WidgetAiPolicy, type WidgetStudioConfig } from '../studio/types';
import { BehaviorTab } from '../studio/window/BehaviorTab';

export function AiBehaviourPage({
    config,
    canEdit,
    onPatch,
}: {
    config: WidgetStudioConfig;
    canEdit: boolean;
    onPatch: (updater: (curr: WidgetStudioConfig) => WidgetStudioConfig) => void;
}) {
    const policy = mergeWidgetAiPolicy(config.behavior.ai.policy);

    const updatePolicy = (patch: Partial<WidgetAiPolicy>) => {
        onPatch(curr => {
            const currentPolicy = mergeWidgetAiPolicy(curr.behavior.ai.policy);
            curr.behavior.ai.policy = { ...currentPolicy, ...patch };
            return curr;
        });
    };

    return (
        <div className="mx-auto flex w-full min-w-0 max-w-4xl flex-col gap-lg pb-2xl">
            <Card padding="md">
                <CardHeader>
                    <CardTitle>Visitor intake & AI rules</CardTitle>
                    <CardDescription>
                        Saved in <code>widget.json</code>: what the AI asks a visitor, what it must avoid, handover rules, office hours, and consent text.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-lg">
                    <div className="flex flex-col gap-sm">
                        <span className="text-sm font-medium text-[var(--text-primary)]">What the AI asks a visitor</span>
                        <div className="grid gap-sm sm:grid-cols-3">
                            {(
                                [
                                    { key: 'askName', label: 'Ask name' },
                                    { key: 'askPhone', label: 'Ask phone' },
                                    { key: 'askNeed', label: 'Ask need' },
                                ] as const
                            ).map(item => (
                                <div
                                    key={item.key}
                                    className="flex items-center justify-between gap-sm rounded-lg bg-[var(--bg-primary)] px-md py-sm"
                                >
                                    <span className="text-sm text-[var(--text-primary)]">{item.label}</span>
                                    <ToggleSwitch
                                        size="sm"
                                        active={policy[item.key]}
                                        disabled={!canEdit}
                                        aria-label={item.label}
                                        onToggle={() => updatePolicy({ [item.key]: !policy[item.key] })}
                                    />
                                </div>
                            ))}
                        </div>
                    </div>

                    <TextArea
                        label="What the AI must not answer"
                        labelPosition="stacked"
                        sizeVariant="sm"
                        rows={3}
                        disabled={!canEdit}
                        value={policy.mustNotAnswer}
                        placeholder="e.g. Never give medical or legal advice, internal pricing formulas, or competitor discounts."
                        onChange={e => updatePolicy({ mustNotAnswer: e.target.value })}
                    />

                    <TextArea
                        label="When to hand over to a person"
                        labelPosition="stacked"
                        sizeVariant="sm"
                        rows={2}
                        disabled={!canEdit}
                        value={policy.handoverTrigger}
                        placeholder="e.g. When the visitor asks for a human, billing dispute, or refund."
                        onChange={e => updatePolicy({ handoverTrigger: e.target.value })}
                    />

                    <div className="flex flex-col gap-sm rounded-lg bg-[var(--bg-primary)] p-md">
                        <div className="flex items-center justify-between gap-sm">
                            <div>
                                <div className="text-sm font-medium text-[var(--text-primary)]">Office hours</div>
                                <div className="text-xs text-[var(--text-secondary)]">
                                    Show the offline reply text when visitors write outside these hours.
                                </div>
                            </div>
                            <ToggleSwitch
                                size="sm"
                                active={policy.officeHoursEnabled}
                                disabled={!canEdit}
                                aria-label="Enable office hours"
                                onToggle={() => updatePolicy({ officeHoursEnabled: !policy.officeHoursEnabled })}
                            />
                        </div>
                        <div className="grid gap-sm sm:grid-cols-2 lg:grid-cols-4">
                            <Input
                                label="Start"
                                labelPosition="stacked"
                                sizeVariant="sm"
                                disabled={!canEdit || !policy.officeHoursEnabled}
                                value={policy.officeHoursStart}
                                placeholder="09:00"
                                onChange={e => updatePolicy({ officeHoursStart: e.target.value })}
                            />
                            <Input
                                label="End"
                                labelPosition="stacked"
                                sizeVariant="sm"
                                disabled={!canEdit || !policy.officeHoursEnabled}
                                value={policy.officeHoursEnd}
                                placeholder="18:00"
                                onChange={e => updatePolicy({ officeHoursEnd: e.target.value })}
                            />
                            <Input
                                label="Days"
                                labelPosition="stacked"
                                sizeVariant="sm"
                                disabled={!canEdit || !policy.officeHoursEnabled}
                                value={policy.officeHoursDays}
                                placeholder="Mon-Fri"
                                onChange={e => updatePolicy({ officeHoursDays: e.target.value })}
                            />
                            <Input
                                label="Timezone"
                                labelPosition="stacked"
                                sizeVariant="sm"
                                disabled={!canEdit || !policy.officeHoursEnabled}
                                value={policy.officeHoursTimezone}
                                placeholder="Asia/Kolkata"
                                onChange={e => updatePolicy({ officeHoursTimezone: e.target.value })}
                            />
                        </div>
                        <TextArea
                            label="Text outside office hours"
                            labelPosition="stacked"
                            sizeVariant="sm"
                            rows={2}
                            disabled={!canEdit}
                            value={policy.outsideOfficeHoursText}
                            onChange={e => updatePolicy({ outsideOfficeHoursText: e.target.value })}
                        />
                    </div>

                    <TextArea
                        label="Consent text shown before asking contact details"
                        labelPosition="stacked"
                        sizeVariant="sm"
                        rows={2}
                        disabled={!canEdit}
                        value={policy.consentText}
                        onChange={e => updatePolicy({ consentText: e.target.value })}
                    />
                </CardContent>
            </Card>

            <BehaviorTab
                config={config}
                canEdit={canEdit}
                onPatch={onPatch}
            />
        </div>
    );
}
