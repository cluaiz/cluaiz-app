export * from './Icon';
// A tool's own icon (SVG, logo URL or first letter) and the theme-aware logo image
export * from './ToolIcon';
// Under the Lucide namespace so the static icons do not clash with the animated icons of the same name.
export * as Lucide from './lucide';
// Animated icons by name: import only the icons you draw, e.g. `import { Folder } from '@cluaiz/ui/icon'`.
export * from './animated/named';
