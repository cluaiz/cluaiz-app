import React from 'react';
import { AlertCircle, ChevronDown, FileText, Globe, Search, Terminal, Wand2 } from '../icon/lucide';
import { Button } from '../button';
import { Spinner } from '../feedback/Spinner';
import { formatDuration } from './formatters';
import { stepKind, stepWords } from './agentTools';
import type { ToolCallData } from './ToolCallAccordion';

/** So many of the last steps are shown; the earlier ones fold into one line. */
const SHOWN = 6;
const PICTURE = { search: Search, page: Globe, file: FileText, command: Terminal, other: Wand2 };
/** Shorter times say nothing in a list; they stand in the details. */
const LONG_MS = 1000;

const detail = 'mt-xs p-sm rounded-[var(--radius-sm)] bg-[var(--bg-secondary)] font-mono text-xs text-[var(--text-primary)] whitespace-pre-wrap break-words max-h-48 overflow-y-auto custom-scrollbar select-text';

function Step({ step }: { step: ToolCallData }) {
    const [open, setOpen] = React.useState(false);
    const running = step.status === 'running', failed = step.status === 'failed', Picture = PICTURE[stepKind(step.name)];
    return <li data-agent-step={step.status}>
        <Button variant="bare" type="button" aria-expanded={open} title={open ? 'Hide the details' : 'Show the details'} onClick={() => setOpen(value => !value)}
            className={`group/step w-full flex items-center gap-sm rounded-[var(--radius-md)] px-sm py-1.5 text-left text-base cursor-pointer transition-colors hover:bg-[var(--state-hover)] ${running ? 'bg-[var(--bg-tertiary)]' : ''}`}>
            <span className="w-5 flex justify-center shrink-0">{running ? <Spinner size="sm" className="text-[var(--accent-color)]" aria-hidden="true" />
                : failed ? <AlertCircle className="w-4 h-4 text-[var(--status-error)]" aria-hidden="true" /> : <Picture className="w-4 h-4 text-[var(--text-secondary)]" aria-hidden="true" />}</span>
            <span className={`flex-1 min-w-0 truncate ${running ? 'text-[var(--text-primary)] font-medium' : 'text-[var(--text-secondary)] group-hover/step:text-[var(--text-primary)]'}`}>{stepWords(step.name, step.arguments, step.status)}</span>
            {!running && (step.latencyMs ?? 0) >= LONG_MS ? <span className="text-xs tabular-nums text-[var(--text-secondary)] shrink-0">{formatDuration(step.latencyMs)}</span> : null}
            <ChevronDown className={`w-3.5 h-3.5 shrink-0 text-[var(--text-secondary)] transition-transform duration-normal ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
        </Button>
        {open && <div className="animate-slide-down pl-9 pr-sm pb-sm text-xs text-[var(--text-secondary)]">
            <p>Tool: <span className="font-mono text-[var(--text-primary)]">{step.name}</span>{!running && step.latencyMs ? ` · ${formatDuration(step.latencyMs)}` : null}</p>
            {step.arguments && <pre className={detail}>{step.arguments}</pre>}
            {step.result && <pre className={detail}>{step.result}</pre>}
        </div>}
    </li>;
}

/** What an agent did and does, one plain line for each step. The tool's name, its arguments and its result are one click away. */
export function ChatAgentSteps({ steps }: { steps: ToolCallData[] }) {
    const [all, setAll] = React.useState(false);
    const hidden = all ? 0 : Math.max(0, steps.length - SHOWN);
    return <ul aria-label="Steps" className="flex flex-col gap-0.5 -mx-sm">
        {hidden > 0 && <li><Button variant="bare" type="button" onClick={() => setAll(true)} className="py-1.5 pl-9 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer">Show {hidden} earlier {hidden === 1 ? 'step' : 'steps'}</Button></li>}
        {steps.slice(hidden).map(step => <Step key={step.id} step={step} />)}
    </ul>;
}
