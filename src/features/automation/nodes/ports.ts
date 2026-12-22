/**
 * What each node connects to: how many lines go in, which lines come out, and what can never be drawn. The canvas
 * draws these from the file (`model/flowGraph.ts` outlets) and refuses the rest (`studio/flowActions.ts` `link`); this
 * table is the one written statement of the rules, shown in a node's window and checked against the canvas by
 * `test/automation_ports.test.cjs`. The Engine owns the meaning (`automation/core/src/format/tables.rs`).
 */

export interface Ports {
    /** Lines into it: a trigger takes none */
    in: 0 | 1;
    /** Its outputs, by name; `cases` and `branches` are one per case or branch the step has */
    out: string[];
    /** A run ends here: nothing comes after it (unless a `when` can skip it) */
    ends?: boolean;
    /** Its body goes back to it (`each`, `repeat`) */
    loops?: boolean;
    /** Inputs of its own besides its line (`model/slots.ts`) */
    inputs?: string[];
}

const ONE: Ports = { in: 1, out: ['next'] };

export const STEP_PORTS: Record<string, Ports> = {
    tool: ONE, call: ONE, code: ONE, set: ONE, wait: ONE, run: ONE, emit: ONE,
    ask: { ...ONE, inputs: ['Model', 'Tools', 'Data', 'Answer'] },
    agent: { ...ONE, inputs: ['Model', 'Tools', 'Data', 'Answer'] },
    approve: { ...ONE, inputs: ['Notify'] },
    if: { in: 1, out: ['then', 'else'] },
    switch: { in: 1, out: ['cases', 'default'] },
    parallel: { in: 1, out: ['branches'] },
    each: { in: 1, out: ['each item', 'done'], loops: true },
    repeat: { in: 1, out: ['each round', 'done'], loops: true },
    return: { in: 1, out: [], ends: true },
    fail: { in: 1, out: [], ends: true },
};

/** Every trigger starts the run: no line goes in, one goes to the first step */
export const TRIGGER_PORTS: Ports = { in: 0, out: ['start'] };

/** The rules every node shares, in words */
export const NEVER = [
    'No line goes into a trigger: a trigger starts the run.',
    'No line comes out of Return or Fail: the run ends there.',
    'A line goes back only through a loop (For each, Repeat): any other way back would never end.',
    'A step with "On error: run steps" gets one more output, "on error", for those steps.',
];

/** What a node's window says about its lines */
export function portsText(kind: string, trigger: boolean): string[] {
    if (trigger) return ['No line goes in: this trigger starts the run.', 'One line goes out, to the first step.'];
    const ports = STEP_PORTS[kind];
    if (!ports) return [];
    const out = ports.out.map(name => name === 'cases' ? 'one per case' : name === 'branches' ? 'one per branch' : `"${name}"`);
    return [
        'One line comes in, from the step before it (or several, when it waits for them).',
        ports.ends ? 'No line goes out: the run ends here.' : out.length === 1 && ports.out[0] === 'next' ? 'One line goes out, to the next step.' : `Lines out: ${out.join(', ')}.`,
        ...ports.loops ? ['The last step of its body goes back to it by itself.'] : [],
        ...ports.inputs ? [`Inputs of its own, under the card: ${ports.inputs.join(', ')}.`] : [],
    ];
}
