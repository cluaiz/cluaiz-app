# Cluaiz SDK

Connects an independent frontend to an App-issued private extension endpoint.

```ts
import { bootstrapExtension, bindExtensionTheme } from '@cluaiz/sdk';

const connection = await bootstrapExtension();
if (connection) {
    const unbind = bindExtensionTheme(connection.sdk.theme, document.documentElement);
    // The frontend owner retains unbind and connection.close for disposal.
}
```

Build with `npm run build:extensions` at the App root. This entry uses the existing
author guest implementation and declaration graph. The App owns permissions and
transport. Standalone bootstrap returns null. Storage, chat, models and audio keep
their existing guest contracts. The package is private while release work proceeds.

## Pending

The planned CEP call client and per-extension Engine credential lifecycle require
host implementation and real isolated Engine tests before registry release.
