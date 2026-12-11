# Cluaiz UI

Imports the App's shared controls and stylesheet from an independent frontend.

```tsx
import { Button, Input, Card } from '@cluaiz/ui';
import '@cluaiz/ui/styles.css';
```

Build from the App root with `npm run build:extensions`. The build uses the same
UI entry and compiled CSS as the existing author package. React 19 is a peer
dependency. An installed isolated frontend includes its compatible React runtime.
App-connected themes arrive over the existing guest bridge. UI imports require no
Engine connection. The package remains private until release checks complete.

## Pending

The local tarball includes the App's Apache-2.0 license. A fresh Windows consumer
installed UI/SDK tarballs offline, passed strict TypeScript and built Button,
Input, Card, CustomDropdown and shared CSS into an extension artifact. The build
tool ran from the checkout in that check. The SDK now packages the author command;
see [SDK author workflow](../sdk/README.md#author-command). Registry release and
cross-platform acceptance are tracked in the SDK plan.
