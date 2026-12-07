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

Registry release and independent consumer acceptance are tracked in the SDK plan.
