import type { ControlField, ControlValues } from './types';

// Select and boolean fields are left out at their default (the component's own default); text fields only when empty.
function isSet(field: ControlField, value: string | boolean | undefined): boolean {
    return field.kind === 'text' ? value !== '' : value !== field.default;
}

/** JSX attributes for the chosen values, leaving out unset values. */
export function jsxAttrs(fields: ControlField[], values: ControlValues, skip: string[] = []): string {
    return fields
        .filter(field => !skip.includes(field.name) && isSet(field, values[field.name]))
        .map(field => {
            const value = values[field.name];
            if (typeof value === 'boolean') return value ? ` ${field.name}` : ` ${field.name}={false}`;
            return ` ${field.name}="${value}"`;
        })
        .join('');
}

/** Values without the named keys and without unset values, ready to spread as props. */
export function changedProps(fields: ControlField[], values: ControlValues, skip: string[] = []): ControlValues {
    const out: ControlValues = {};
    for (const field of fields) {
        if (!skip.includes(field.name) && isSet(field, values[field.name])) out[field.name] = values[field.name];
    }
    return out;
}

export function defaultValues(fields: ControlField[]): ControlValues {
    return Object.fromEntries(fields.map(field => [field.name, field.default]));
}
