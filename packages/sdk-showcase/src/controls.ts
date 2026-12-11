import type { ControlField, ControlValue, ControlValues } from './types';

// Select, boolean, range and colour fields are left out at their default (the component's own default); text fields only when empty.
function isSet(field: ControlField, value: ControlValue | undefined): boolean {
    return field.kind === 'text' ? value !== '' : value !== field.default;
}

/** JSX attributes for every Customize field, so the code shows the full usage; only empty text fields are left out. */
export function jsxAttrs(fields: ControlField[], values: ControlValues, skip: string[] = []): string {
    return fields
        .filter(field => !skip.includes(field.name) && !(field.kind === 'text' && values[field.name] === ''))
        .map(field => {
            const value = values[field.name];
            if (typeof value === 'boolean') return value ? ` ${field.name}` : ` ${field.name}={false}`;
            if (typeof value === 'number') return ` ${field.name}={${value}}`;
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
