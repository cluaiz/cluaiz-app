import { Sparkles } from '@cluaiz/ui/icon';
import { Button } from '@cluaiz/ui/button';
import { Badge } from '@cluaiz/ui/display';
import { Tag } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { ToggleSwitch } from '@cluaiz/ui/choice';
import type { ComponentId } from '../types';
import type { VariableValues } from '../variables/variableSchema';


/** Renders the live interactive component controlled by VariableControlsBar. */
export function ShowcaseLiveStage({
    id,
    values,
    onChange,
}: {
    id: ComponentId;
    values: VariableValues;
    onChange: (next: VariableValues) => void;
}) {
    switch (id) {
        case 'button': {
            const size = String(values.size || 'default') as 'default' | 'sm' | 'lg' | 'icon';
            const withIcon = Boolean(values.icon);
            const label = String(values.label || 'Run Action');
            return (
                <Button
                    variant={String(values.variant || 'default') as any}
                    size={size}
                    disabled={Boolean(values.disabled)}
                    aria-label={size === 'icon' ? label : undefined}
                >
                    {withIcon && <Sparkles className={size === 'icon' ? 'h-4 w-4' : 'mr-sm h-4 w-4'} />}
                    {size === 'icon' ? (!withIcon ? label.slice(0, 1) : null) : label}
                </Button>
            );
        }
        case 'badge':
            return (
                <Badge variant={(['soft', 'solid', 'outline'].includes(String(values.variant)) ? values.variant : 'soft') as 'soft' | 'solid' | 'outline'}>
                    {String(values.label || 'Local Engine')}
                </Badge>
            );
        case 'tag':
            return (
                <Tag
                    selected={Boolean(values.active)}
                    onClick={() => onChange({ ...values, active: !values.active })}
                >
                    {String(values.label || 'Favourite')}
                </Tag>
            );
        case 'input':
            return (
                <div className="w-full max-w-sm">
                    <Input
                        sizeVariant={String(values.sizeVariant || 'default') as any}
                        placeholder={String(values.label || 'Enter prompt...')}
                        disabled={Boolean(values.disabled)}
                    />
                </div>
            );
        case 'toggleswitch':
            return (
                <ToggleSwitch
                    size={values.size === 'sm' ? 'sm' : 'md'}
                    active={Boolean(values.active)}
                    disabled={Boolean(values.disabled)}
                    onToggle={() => onChange({ ...values, active: !values.active })}
                />
            );
        case 'card':
            return (
                <Card interactive={Boolean(values.active)} className="w-full max-w-sm">
                    <CardHeader><CardTitle>{String(values.label || 'Extension Card')}</CardTitle></CardHeader>
                    <CardContent className="text-sm text-[var(--text-secondary)]">
                        Uses Cluaiz surface and text tokens.
                    </CardContent>
                </Card>
            );
        default:
            return null;
    }
}
