import type { ComponentNavGroup } from './types';
export const COMPONENT_GROUPS: ComponentNavGroup[] = [
    {
        group: 'Design Foundations',
        items: [
            { id: 'typography', label: 'Typography & Scale', path: 'src/styles/index.css', description: 'Font stacks, type scale from 32px to 10px, weights, and tracking.', tag: 'Tokens' },
            { id: 'radius', label: 'Border Radius Scale', path: 'src/styles/index.css', description: 'Corner curvature tokens from 0px to 24px and full pills.', tag: 'Tokens' },
            { id: 'colors', label: 'Colors & Surfaces', path: 'src/styles/index.css', description: 'Three-layer background depth, text hierarchy, and status tokens.', tag: 'Tokens' },
            { id: 'themestudio', label: 'Theme Studio', path: 'src/store/ui/useThemeStore.ts', description: 'App theme, accent, typography and radius controls.', tag: 'Live' }
        ]
    },
    {
        group: 'Primitives & Actions',
        items: [
            { id: 'button', label: 'Button', path: 'packages/ui/src/button/Button.tsx', description: '8 visual variants, 4 sizing scales, icons and states.', tag: 'Core' },
            { id: 'badge', label: 'Badge', path: 'packages/ui/src/display/Badge.tsx', description: 'Status, count and category labels in six tones and three variants.', tag: 'Core' },
            { id: 'tag', label: 'Tag', path: 'packages/ui/src/display/Tag.tsx', description: 'Interactive toggle and trending filter tags.' },
            { id: 'card', label: 'Card', path: 'packages/ui/src/display/Card.tsx', description: 'Structured surfaces with headers, bodies, and glassmorphism.' }
        ]
    },
    {
        group: 'Inputs & Controls',
        items: [
            { id: 'input', label: 'Input', path: 'packages/ui/src/input/Input.tsx', description: 'Text input with validation error states and disabled modes.' },
            { id: 'toggleswitch', label: 'ToggleSwitch', path: 'packages/ui/src/choice/ToggleSwitch.tsx', description: 'Controlled boolean switch with loading and disabled states.' },
            { id: 'elasticslider', label: 'ElasticSlider', path: 'packages/ui/src/choice/ElasticSlider.tsx', description: 'Spring physics numeric slider with boundary sigmoid stretch.' }
        ]
    },
    {
        group: 'Dropdowns & Portals',
        items: [
            { id: 'actiondropdown', label: 'Dropdown: action menu', path: 'packages/ui/src/select/Dropdown.tsx', description: 'The SDK Dropdown as a menu of actions under your own button.' },
            { id: 'customdropdown', label: 'Dropdown: select', path: 'packages/ui/src/select/Dropdown.tsx', description: 'The SDK Dropdown picking one value, with a search box from 10 options.' },
            { id: 'calendardropdown', label: 'Dropdown: calendar', path: 'packages/ui/src/select/Calendar.tsx', description: 'A drag-to-select date range Calendar as Dropdown content.' },
            { id: 'filterdropdown', label: 'Dropdown: filter', path: 'packages/ui/src/select/Dropdown.tsx', description: 'The SDK Dropdown as a filter chip with sections, icons and a count.' },
            { id: 'emojipicker', label: 'EmojiPicker', path: 'packages/ui/src/emoji/EmojiPicker.tsx', description: 'Floating reaction emoji picker grid.' }
        ]
    },
    {
        group: 'Modals & Overlays',
        items: [
            { id: 'dialog', label: 'Dialog', path: 'packages/ui/src/overlay/Dialog.tsx', description: 'The one modal window; a destructive confirm is tone="danger".' },
            { id: 'portmodal', label: 'PortConfirmModal', path: 'src/components/ui/modal/PortConfirmModal.tsx', description: 'Engine gateway port reconfiguration dialog.' },
            { id: 'labelmodal', label: 'LabelModal', path: 'packages/ui/src/overlay/LabelModal.tsx', description: 'The dialog that puts labels on a chat and makes new ones.' }
        ]
    },
    {
        group: 'Visual FX & Lighting',
        items: [
            { id: 'borderglow', label: 'BorderGlow', path: 'packages/ui/src/effects/BorderGlow.tsx', description: 'Specular glowing neon edge responsive to cursor proximity.', tag: 'Cyber' },
            { id: 'clickspark', label: 'ClickSpark', path: 'packages/ui/src/effects/ClickSpark.tsx', description: 'Canvas hardware particle explosion on click interaction.', tag: 'Cyber' },
            { id: 'richhovercard', label: 'RichHoverCard', path: 'src/components/connected/RichHoverCard.tsx', description: 'Hover inspect card displaying code ranges & AI prompts.' },
            { id: 'backlight', label: 'Backlight', path: 'packages/ui/src/effects/Backlight.tsx', description: 'SVG Gaussian filter creating ambient diffused illumination.' },
            { id: 'tooltip', label: 'Tooltip', path: 'packages/ui/src/feedback/Tooltip.tsx', description: 'Viewport-aware floating hint tooltip with arrow alignment.' }
        ]
    },
    {
        group: 'Feedback & Timeline',
        items: [
            { id: 'toast', label: 'Toast Notifications', path: 'packages/ui/src/feedback/toast/ToastContainer.tsx', description: 'Stackable notification toasts with timers and action buttons.' },
            { id: 'contextchip', label: 'ContextChip', path: 'src/components/connected/ContextChip.tsx', description: 'Removable draggable file, folder, and skill context chip.' },
            { id: 'datedivider', label: 'DateDivider', path: 'packages/ui/src/display/DateDivider.tsx', description: 'Chat stream calendar timeline divider.' }
        ]
    },
    {
        group: 'Icons & Media Previews',
        items: [
            { id: 'animatedicons', label: 'Animated Icons', path: 'packages/ui/src/icon/animated/', description: '10 physics-driven micro-interaction animated vector icons.', tag: 'Anim' },
            { id: 'binarypreview', label: 'BinaryFileCard', path: 'src/components/preview/BinaryFileCard.tsx', description: 'Fallback preview for tar.gz archives and native binaries.' }
        ]
    }
];
