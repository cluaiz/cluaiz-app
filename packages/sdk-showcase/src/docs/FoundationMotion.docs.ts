import { createElement as h } from 'react';
import {
    BlurDemo, BounceDemo, CurvesDemo, DropDemo, ExpandDemo, FadeDemo, FadeOutDemo, FocusDemo, HoverDemo, MOTION_VARS,
    MotionFeel, PingDemo, PopDemo, PopOutDemo, PressDemo, PulseDemo, RotateDemo, ShakeDemo, ShimmerDemo, SlideDemo,
    SpeedsDemo, SpinDemo, StaggerDemo, WidthDemo,
} from '../foundations/MotionPage';
import type { ComponentDoc, SectionDoc } from '../types';


const slide = (from: 'left' | 'right' | 'bottom'): SectionDoc => ({
    group: 'Slide and resize',
    title: `Slide from ${from}`,
    description: `${from === 'right' ? 'Right drawer and side panels' : from === 'left' ? 'Left drawer on small screens' : 'Bottom sheet'}. Slides in when it appears. Press Play.`,
    copy: [from === 'bottom' ? 'animate-slide-up' : `animate-slide-${from}`],
    render: () => h(SlideDemo, { from }),
});

const sections: SectionDoc[] = [
    {
        group: 'Speed and curve',
        title: 'Three durations',
        description: `Every motion on this page uses one of these durations (${MOTION_VARS.filter(item => item.name.startsWith('--motion')).map(item => item.value).join(', ')}). The motion classes below already use them; for any other transition add one speed and one curve, for example transition-colors duration-fast ease-standard. Press Play to compare the speeds.`,
        copy: ['duration-fast', 'duration-normal', 'duration-slow'],
        render: () => h(SpeedsDemo),
    },
    {
        group: 'Speed and curve',
        title: 'Three curves',
        description: 'Standard for things that appear or move, exit for things that leave, spring for press and toggles. Press Play: the three dots take the same time, only the curve differs.',
        copy: ['ease-standard', 'ease-exit', 'ease-spring'],
        render: () => h(CurvesDemo),
    },
    {
        group: 'Appear and disappear',
        title: 'Fade',
        description: 'Tooltips and overlays (15 uses). Fades in when it appears. Press Play.',
        copy: ['animate-fade'],
        render: () => h(FadeDemo),
    },
    {
        group: 'Appear and disappear',
        title: 'Pop',
        description: 'Menus, popovers and dialogs (25 uses). Fades in and grows from 0.95 when it appears. Press Play.',
        copy: ['animate-pop'],
        render: () => h(PopDemo),
    },
    {
        group: 'Appear and disappear',
        title: 'Blur in',
        description: 'Answer text appearing (1 use). Fades in, unblurs and rises when it appears. Press Play.',
        copy: ['animate-blur'],
        render: () => h(BlurDemo),
    },
    {
        group: 'Appear and disappear',
        title: 'Fade out',
        description: 'Toasts and tooltips leaving. Faster than fading in and speeds up as it goes; remove the element on animationend. Press Play.',
        copy: ['animate-fade-out'],
        render: () => h(FadeOutDemo),
    },
    {
        group: 'Appear and disappear',
        title: 'Pop out',
        description: 'Menus and dialogs closing: shrinks back to 0.95 and fades, faster than opening. Remove the element on animationend. Press Play.',
        copy: ['animate-pop-out'],
        render: () => h(PopOutDemo),
    },
    {
        group: 'Appear and disappear',
        title: 'Drop down',
        description: 'Dropdowns under their button, such as the model picker: falls a little from the top edge. Press Play.',
        copy: ['animate-slide-down'],
        render: () => h(DropDemo),
    },
    {
        group: 'Appear and disappear',
        title: 'One after another',
        description: 'Lists: put stagger-1 to stagger-5 next to any animate-* class and the rows appear one after another, about 37ms apart. Press Play.',
        copy: ['stagger-1', 'stagger-2', 'stagger-3', 'stagger-4', 'stagger-5'],
        render: () => h(StaggerDemo),
    },
    slide('right'),
    slide('left'),
    slide('bottom'),
    {
        group: 'Slide and resize',
        title: 'Expand',
        description: 'Accordions and settings groups (2 uses). Switch grid-rows-[0fr] (closed) and grid-rows-[1fr] (open); the child gets overflow-hidden.',
        copy: ['motion-expand'],
        render: () => h(ExpandDemo),
    },
    {
        group: 'Slide and resize',
        title: 'Width',
        description: 'Sidebar and right panel opening and closing: any width change animates.',
        copy: ['motion-width'],
        render: () => h(WidthDemo),
    },
    {
        group: 'Respond to a touch',
        title: 'Hover',
        description: 'Rows and menu items move to the next surface colour. Point at the rows.',
        copy: ['motion-hover'],
        render: () => h(HoverDemo),
    },
    {
        group: 'Respond to a touch',
        title: 'Press',
        description: 'The click feel, the same spring as ToggleSwitch: the button squashes a little while held and springs back on release. Hold the button down.',
        copy: ['motion-press'],
        render: () => h(PressDemo),
    },
    {
        group: 'Respond to a touch',
        title: 'Rotate',
        description: 'Chevrons on accordions and dropdowns: add rotate-180 when open. Press Play.',
        copy: ['motion-rotate rotate-180'],
        render: () => h(RotateDemo),
    },
    {
        group: 'Respond to a touch',
        title: 'Focus ring',
        description: 'Keyboard users: the 1px accent ring closes in around the focused button. The browser shows it for Tab only, so a mouse click or hover shows nothing. Press Play, or click the empty space in the preview and press Tab. data-focus-visible shows the ring without real focus, for lists moved with the arrow keys.',
        copy: ['motion-focus', 'data-focus-visible'],
        render: () => h(FocusDemo),
    },
    {
        group: 'Respond to a touch',
        title: 'Shake',
        description: 'Wrong input, such as a wrong password or an empty required field: a short left-right shake. Press Play.',
        copy: ['animate-shake'],
        render: () => h(ShakeDemo),
    },
    {
        group: 'Waiting',
        title: 'Spin',
        description: 'Loading icons (73 uses).',
        copy: ['animate-spin'],
        render: () => h(SpinDemo),
    },
    {
        group: 'Waiting',
        title: 'Skeleton pulse',
        description: 'Grey lines in place of content while it loads (23 uses).',
        copy: ['animate-pulse'],
        render: () => h(PulseDemo),
    },
    {
        group: 'Waiting',
        title: 'Skeleton shimmer',
        description: 'Grey lines with a soft light moving across, for longer loads such as the model list. The line needs no background of its own.',
        copy: ['animate-shimmer'],
        render: () => h(ShimmerDemo),
    },
    {
        group: 'Waiting',
        title: 'Bounce',
        description: 'Typing dots while the model answers (6 uses).',
        copy: ['animate-bounce'],
        render: () => h(BounceDemo),
    },
    {
        group: 'Waiting',
        title: 'Ping',
        description: 'A live dot: the model is running (1 use).',
        copy: ['animate-ping'],
        render: () => h(PingDemo),
    },
];

const doc: ComponentDoc = {
    id: 'foundations-motion',
    title: 'Motion',
    group: 'Foundations',
    order: 10,
    description: 'Every kind of motion the App uses, each in its own block with its preview and one short class to copy. Three durations and three curves drive them all.',
    importLine: "import '@cluaiz/ui/theme/tokens.css';",
    props: MOTION_VARS.map(item => ({ name: item.name, type: item.value, default: 'tokens.css', description: item.use })),
    examples: [],
    sections,
    page: () => h(MotionFeel),
};

export default doc;
