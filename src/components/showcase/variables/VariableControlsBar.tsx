import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { CustomDropdown } from '@cluaiz/ui/select';
import { Input } from '@cluaiz/ui/input';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import { Button } from '@cluaiz/ui/button';
import type { VariableControl, VariableValues } from './variableSchema';

interface VariableControlsBarProps {
    controls: readonly VariableControl[];
    values: VariableValues;
    onChange: (next: VariableValues) => void;
    onReset: () => void;
}

/**
 * Themed customization bar built strictly with Cluaiz's own reusable UI primitives
 * (Card, CustomDropdown, Input, ToggleSwitch, Button).
 */
export function VariableControlsBar({ controls, values, onChange, onReset }: VariableControlsBarProps) {
    if (controls.length === 0) return null;

    return (
        <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-md">
                <CardTitle className="text-sm font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                    Customize Variables
                </CardTitle>
                <Button size="sm" variant="ghost" onClick={onReset}>Reset</Button>
            </CardHeader>
            <CardContent className="grid gap-lg sm:grid-cols-2 lg:grid-cols-4">
                {controls.map(ctrl => {
                    const current = values[ctrl.key] ?? ctrl.defaultValue;
                    if (ctrl.kind === 'select') {
                        return (
                            <div key={ctrl.key} className="space-y-1.5">
                                <span className="block text-xs font-medium text-[var(--text-secondary)]">{ctrl.label}</span>
                                <CustomDropdown
                                    value={String(current)}
                                    options={ctrl.options.map(opt => ({ value: opt, label: opt }))}
                                    onChange={(val) => onChange({ ...values, [ctrl.key]: val })}
                                />
                            </div>
                        );
                    }
                    if (ctrl.kind === 'text') {
                        return (
                            <div key={ctrl.key} className="space-y-1.5">
                                <span className="block text-xs font-medium text-[var(--text-secondary)]">{ctrl.label}</span>
                                <Input
                                    sizeVariant="sm"
                                    value={String(current)}
                                    placeholder={ctrl.placeholder}
                                    onChange={(e) => onChange({ ...values, [ctrl.key]: e.target.value })}
                                />
                            </div>
                        );
                    }
                    return (
                        <div key={ctrl.key} className="flex items-center justify-between rounded-lg border border-[var(--border-color)] bg-[var(--bg-primary)] px-md py-sm self-end">
                            <span className="text-sm font-medium text-[var(--text-secondary)]">{ctrl.label}</span>
                            <ToggleSwitch
                                size="sm"
                                active={Boolean(current)}
                                onToggle={() => onChange({ ...values, [ctrl.key]: !current })}
                            />
                        </div>
                    );
                })}
            </CardContent>
        </Card>
    );
}
