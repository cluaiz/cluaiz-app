import { createElement as h } from 'react';
import { MessageTelemetry } from '@cluaiz/ui/chat';
import type { ComponentDoc, ControlField } from '../types';

const fields: ControlField[] = [
    { name: 'tps', kind: 'text', default: '42.5' },
    { name: 'elapsed', kind: 'text', default: '3.2' },
    { name: 'ttft', kind: 'text', default: '0.4' },
    { name: 'tokens', kind: 'text', default: '136' },
];
const row = (p: { tps: string; elapsed: string; ttft: string; tokens: string }) =>
    h('div', { className: 'flex items-center gap-sm text-xs text-[var(--text-muted)]' }, h(MessageTelemetry, p));

const doc: ComponentDoc = {
    id: 'message-telemetry',
    title: 'MessageTelemetry',
    group: 'Chat patterns',
    description: "The speed line under an answer in the App chat: tokens per second, total time, time to first token and token count. Put it in a flex row.",
    importLine: "import { MessageTelemetry } from '@cluaiz/ui/chat';",
    props: [
        { name: 'tps', type: 'number | string', description: 'Required. Tokens per second.' },
        { name: 'elapsed', type: 'string', description: 'Required. Total seconds, already formatted.' },
        { name: 'ttft', type: 'string', description: 'Required. Seconds to first token, already formatted.' },
        { name: 'tokens', type: 'number | string', description: 'Required. Tokens generated.' },
    ],
    examples: [
        { title: 'Default', code: '<MessageTelemetry tps={42.5} elapsed="3.2" ttft="0.4" tokens={136} />', render: () => row({ tps: '42.5', elapsed: '3.2', ttft: '0.4', tokens: '136' }) },
    ],
    controls: {
        fields,
        render: v => row({ tps: String(v.tps), elapsed: String(v.elapsed), ttft: String(v.ttft), tokens: String(v.tokens) }),
        code: v => `<MessageTelemetry tps={${v.tps}} elapsed="${v.elapsed}" ttft="${v.ttft}" tokens={${v.tokens}} />`,
    },
};

export default doc;
