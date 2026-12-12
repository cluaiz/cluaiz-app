import { createElement as h } from 'react';
import { LottieEmoji } from '../../../sdk/src/ui/overlay/context-menu/LottieEmoji';
import { EmojiMeta } from '../../../sdk/src/ui/pickers/emojiMeta';
import { jsxAttrs } from '../controls';
import type { ComponentDoc, ControlField, ControlValues } from '../types';

const EMOJI: Record<string, string> = { rocket: '1f680', fire: '1f525', party: '1f973', heart: '2764_fe0f' };
const pathOf = (key: string) => EmojiMeta[EMOJI[key]]?.path ?? EmojiMeta[EMOJI[key].replace('_fe0f', '')]?.path ?? '';

const fields: ControlField[] = [
    { name: 'emoji', kind: 'select', options: Object.keys(EMOJI), default: 'rocket' },
    { name: 'size', kind: 'range', min: 24, max: 128, step: 8, unit: 'px', default: 64 },
    { name: 'playOnHover', kind: 'boolean', default: true },
    { name: 'autoplay', kind: 'boolean', default: false },
    { name: 'loop', kind: 'boolean', default: false },
];

function Demo({ values }: { values: ControlValues }) {
    const { emoji, size, ...rest } = values;
    return h('div', { style: { width: size as number, height: size as number } },
        h(LottieEmoji, { key: `${emoji}-${rest.autoplay}-${rest.loop}`, path: pathOf(emoji as string), alt: emoji as string, style: { width: '100%', height: '100%' }, ...rest }));
}

const doc: ComponentDoc = {
    id: 'lottie-emoji',
    title: 'LottieEmoji',
    group: 'Icons',
    description: 'One animated emoji from a Lottie JSON file. Files are cached after the first load, and it falls back to alt text when the file is missing. AnimatedEmoji uses it with the emoji picker artwork.',
    importLine: "import { LottieEmoji } from '@cluaiz/sdk';",
    props: [
        { name: 'path', type: 'string', description: 'Required. URL of the Lottie JSON.' },
        { name: 'alt', type: 'string', description: 'Text shown while loading or when the file fails.' },
        { name: 'playOnHover', type: 'boolean', default: 'true', description: 'Plays when the pointer enters.' },
        { name: 'autoplay / loop', type: 'boolean / boolean | number', description: 'Passed to lottie-react.' },
        { name: 'shouldPreload', type: 'boolean', default: 'false', description: 'Fetch the file before it is shown.' },
        { name: 'style', type: 'CSSProperties', description: 'Size the box; the animation fills it.' },
    ],
    examples: [],
    controls: {
        fields,
        render: values => h(Demo, { values }),
        code: values => `<div style={{ width: ${values.size}, height: ${values.size} }}>\n    <LottieEmoji path="${pathOf(values.emoji as string)}" alt="${values.emoji}" style={{ width: '100%', height: '100%' }}${jsxAttrs(fields, values, ['emoji', 'size'])} />\n</div>`,
    },
};

export default doc;
