# `@cluaiz/ui`

Shared design system, semantic CSS theme tokens, and accessible UI components for the Cluaiz App and Cluaiz extensions.

**Live interactive docs:** https://cluaiz.com/docs/cluaiz-app/sdk/foundations-colors

## What it is

`@cluaiz/ui` gives you the core visual building blocks used across the Cluaiz App: semantic CSS variables, dark and light theme helpers, buttons, inputs, forms, choice controls, dropdowns, dialogs, drawers, tabs, feedback banners, toasts, and page skeletons.

## Why use it

- **Automatic theme matching:** every component reads semantic CSS variables (`--bg-primary`, `--bg-secondary`, `--text-primary`, `--border-color`, `--accent-color`). When a user switches themes, accent colors, fonts, or compact density, your UI updates automatically.
- **Consistent sizing and spacing:** one control scale (40px default controls, 28px compact toolbar buttons, matched radii) keeps custom views aligned with the host App.
- **Lightweight base install:** heavy optional peers (Monaco, Lottie, Mermaid, highlight.js) are marked optional, so installing `@cluaiz/ui` alone stays fast.

## How it works

```text
Active Theme / Settings
  -> @cluaiz/ui/theme/tokens.css  (semantic CSS variables)
  -> @cluaiz/ui/*                 (Button, Card, Input, Dialog, Tabs, Skeleton)
  -> Theme-matched UI
```

## What it can and cannot do

| Can do | Cannot do |
| --- | --- |
| Render accessible controls that follow host themes | Talk to the Cluaiz Engine on its own (use `@cluaiz/cep` or `@cluaiz/connect`) |
| Provide dialogs, drawers, dropdowns, tabs, toasts, and page skeletons | Bundle React for you (`react` and `react-dom` are peer dependencies) |

## Install

```bash
npm i @cluaiz/ui@alpha react react-dom
# or install all 11 SDK packages together:
npm i @cluaiz/sdk@alpha react react-dom
```

## Quick start

```tsx
import '@cluaiz/ui/styles.css';
import { Button } from '@cluaiz/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@cluaiz/ui/display';
import { Input } from '@cluaiz/ui/input';
import { PageSkeleton } from '@cluaiz/ui/feedback';

export function SettingsCard({ loading }: { loading?: boolean }) {
  if (loading) return <PageSkeleton variant="cards" count={4} label="Loading" />;
  return (
    <Card>
      <CardHeader><CardTitle>Connection</CardTitle></CardHeader>
      <CardContent>
        <Input placeholder="https://example.com" />
        <Button>Save</Button>
      </CardContent>
    </Card>
  );
}
```

## Subpath exports

- `@cluaiz/ui`, `@cluaiz/ui/styles.css`, `@cluaiz/ui/theme`, `@cluaiz/ui/theme/tokens.css`
- `@cluaiz/ui/button`, `@cluaiz/ui/input`, `@cluaiz/ui/form`, `@cluaiz/ui/choice`, `@cluaiz/ui/select`
- `@cluaiz/ui/display`, `@cluaiz/ui/feedback`, `@cluaiz/ui/layout`, `@cluaiz/ui/navigation`, `@cluaiz/ui/overlay`, `@cluaiz/ui/menu`
- `@cluaiz/ui/effects`, `@cluaiz/ui/motion`, `@cluaiz/ui/hooks`, `@cluaiz/ui/utils`

For icons, emoji, pickers, editor, content, preview, file helpers, chat, connect, and CEP, install the dedicated `@cluaiz/*` package.
