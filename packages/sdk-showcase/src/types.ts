import type React from 'react';

/** One row of a component's props table. */
export interface PropDoc {
    name: string;
    type: string;
    default?: string;
    description: string;
}

/** A live example: the code string is shown under Code, render() draws the same thing under Preview. */
export interface ExampleDoc {
    title: string;
    description?: string;
    code: string;
    render: () => React.ReactNode;
}

/** The content of one `<Name>.docs.ts` file. Each file becomes one page in the showcase sidebar. */
export interface ComponentDoc {
    /** Unique page id, used in the sidebar. */
    id: string;
    title: string;
    /** Sidebar group, for example "UI" or "Layout". */
    group: string;
    description: string;
    importLine: string;
    props: PropDoc[];
    /** The first example is the page's main preview. */
    examples: ExampleDoc[];
    /** Optional Customize panel for this page. */
    controls?: ControlsDoc;
    /** Place in its sidebar group (lower first); pages without it follow in title order. */
    order?: number;
    /** A free-form page (the Foundations pages): drawn under the title instead of preview, install and props. */
    page?: () => React.ReactNode;
}

/** One editable prop in the Customize panel. */
export type ControlField =
    | { name: string; kind: 'select'; options: string[]; default: string }
    | { name: string; kind: 'boolean'; default: boolean }
    | { name: string; kind: 'text'; default: string }
    /** A number slider. `unit` is shown after the value only (for example "px"); the prop gets the number. */
    | { name: string; kind: 'range'; min: number; max: number; step?: number; unit?: string; default: number }
    /** A CSS colour: a hex value or a theme variable such as "var(--accent-color)". */
    | { name: string; kind: 'color'; default: string };

export type ControlValue = string | boolean | number;
export type ControlValues = Record<string, ControlValue>;

/** Optional Customize panel: the fields to edit, plus a live render and the matching code for the chosen values. */
export interface ControlsDoc {
    fields: ControlField[];
    render: (values: ControlValues) => React.ReactNode;
    code: (values: ControlValues) => string;
}
