import React from 'react';

/**
 * A small picture of steps joined in order, for a card preview of a workflow or an agent team: each step is a
 * chip, chips are joined by a line, and long labels end in an ellipsis so the chain fits its box. `tone`
 * marks the first step (`start`) or a step that waits for a person (`wait`). It is a picture: the chain is one
 * `img` with the steps in its accessible name, so a screen reader hears "Schedule, then Fetch, then Save".
 */
export interface StepChainStep {
    label: string;
    tone?: 'start' | 'wait';
}

export interface StepChainProps extends React.HTMLAttributes<HTMLDivElement> {
    steps: StepChainStep[];
    /** `row` joins steps left to right (a workflow); `tree` puts the first step over the others (an agent and its own agents). */
    layout?: 'row' | 'tree';
}

const chip = (step: StepChainStep, index: number) =>
    <span key={index} className="ui-step-chain-step" data-tone={step.tone} title={step.label}>{step.label}</span>;

export const StepChain = React.forwardRef<HTMLDivElement, StepChainProps>(
    ({ steps, layout = 'row', className = '', ...props }, ref) => {
        const name = steps.map(step => step.label).join(layout === 'tree' ? ', with ' : ', then ');
        const [first, ...rest] = steps;
        return (
            <div ref={ref} role="img" aria-label={name} className={`ui-step-chain ${className}`} data-layout={layout} {...props}>
                {layout === 'tree' && first
                    ? <>{chip(first, 0)}{rest.length > 0 && <><span aria-hidden="true" className="ui-step-chain-join" /><span className="ui-step-chain-row">{rest.map((step, index) => chip(step, index + 1))}</span></>}</>
                    : steps.map((step, index) => <React.Fragment key={index}>
                        {index > 0 && <span aria-hidden="true" className="ui-step-chain-join" />}{chip(step, index)}
                    </React.Fragment>)}
            </div>
        );
    }
);
StepChain.displayName = 'StepChain';
