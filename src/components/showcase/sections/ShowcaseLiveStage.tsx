import { Icons as AnimatedIcons } from '../../animate-ui/icons';
import { Button } from '../../ui/Button';
import { Badge } from '../../ui/Badge';
import { Tag } from '../../ui/Tag';
import { Input } from '../../ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../../ui/Card';
import { ToggleSwitch } from '../../ui/ToggleSwitch';
import { AlertBanner, type AlertBannerVariant } from '../../ui/AlertBanner';
import type { ComponentId } from '../types';
import type { VariableValues } from '../variables/variableSchema';

const { Sparkles } = AnimatedIcons;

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
                    {withIcon && <Sparkles className={size === 'icon' ? 'h-4 w-4' : 'mr-2 h-4 w-4'} />}
                    {size === 'icon' ? (!withIcon ? label.slice(0, 1) : null) : label}
                </Button>
            );
        }
        case 'badge':
            return (
                <Badge variant={String(values.variant || 'default') as any}>
                    {String(values.label || 'Local Engine')}
                </Badge>
            );
        case 'tag':
            return (
                <Tag
                    active={Boolean(values.active)}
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
        case 'alertbanner':
            return (
                <div className="w-full max-w-md">
                    <AlertBanner
                        variant={(String(values.variant || 'info')) as AlertBannerVariant}
                        title="Status"
                        message={String(values.label || 'Engine is connected and ready.')}
                    />
                </div>
            );
        case 'card':
            return (
                <Card hover={Boolean(values.active)} className="w-full max-w-sm">
                    <CardHeader><CardTitle>{String(values.label || 'Extension Card')}</CardTitle></CardHeader>
                    <CardContent className="text-xs text-[var(--text-secondary)]">
                        Uses Cluaiz surface and text tokens.
                    </CardContent>
                </Card>
            );
        default:
            return null;
    }
}
