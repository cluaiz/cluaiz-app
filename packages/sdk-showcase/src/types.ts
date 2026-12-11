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
}
