import React, { useState } from 'react';
import { Badge } from '../../../sdk/src/ui/display/Badge';
import { Button } from '../../../sdk/src/ui/button/Button';
import { Card } from '../../../sdk/src/layout/page/Card';
import { CodeBlock } from '../../../sdk/src/ui/markdown/CodeBlock';
import { Input } from '../../../sdk/src/ui/input/Input';
import { ToggleSwitch } from '../../../sdk/src/ui/choice/ToggleSwitch';

const CONNECT = `import { cluaiz, bindExtensionTheme } from '@cluaiz/sdk';

// Inside the App: connect, then follow the App theme on <html>.
const connection = await cluaiz.connect();
const unbind = bindExtensionTheme(connection.sdk.theme, document.documentElement);

// When the screen closes:
unbind();
cluaiz.close();`;

const SCREEN = `import { useState } from 'react';
import { Badge, Button, Card, Input, ToggleSwitch, cluaiz } from '@cluaiz/sdk';

export function NotesSettings() {
  const [name, setName] = useState('Daily notes');
  const [sync, setSync] = useState(true);
  return (
    <Card className="flex w-full max-w-md flex-col gap-[var(--space-4)] p-[var(--space-6)]">
      <div className="flex items-center gap-[var(--space-2)]">
        <h2 className="m-0 text-[length:var(--text-lg)] font-semibold">Notes</h2>
        <Badge>Extension</Badge>
      </div>
      <Input value={name} onChange={event => setName(event.target.value)} />
      <div className="flex items-center justify-between text-[length:var(--text-sm)]">
        Sync with the App
        <ToggleSwitch active={sync} onToggle={() => setSync(!sync)} />
      </div>
      <Button onClick={() => cluaiz.app.storage.set('notes', { name, sync })}>Save</Button>
    </Card>
  );
}`;

const CSS = `/* Your own CSS: read the tokens, never set them. */
.notes-row {
  padding: var(--space-3) var(--space-4);
  border: var(--border-w-1) solid var(--border-color);
  border-radius: var(--radius-card);
  background: var(--bg-secondary);
  color: var(--text-primary);
  transition: background-color var(--motion-fast) var(--ease-standard);
}
.notes-row:hover { background: var(--bg-tertiary); }`;

/** The example screen from SCREEN, drawn live (saving is left out, since the showcase has no App connection). */
function NotesSettings() {
    const [name, setName] = useState('Daily notes');
    const [sync, setSync] = useState(true);
    return (
        <Card className="flex w-full max-w-md flex-col gap-[var(--space-4)] p-[var(--space-6)]">
            <div className="flex items-center gap-[var(--space-2)]">
                <h2 className="m-0 text-[length:var(--text-lg)] font-semibold">Notes</h2>
                <Badge>Extension</Badge>
            </div>
            <Input value={name} onChange={event => setName(event.target.value)} />
            <div className="flex items-center justify-between text-[length:var(--text-sm)]">
                Sync with the App
                <ToggleSwitch active={sync} onToggle={() => setSync(!sync)} />
            </div>
            <Button>Save</Button>
        </Card>
    );
}

function Step({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
    return (
        <section className="sc-stack">
            <h2 className="sc-h2">{title}</h2>
            <p className="sc-muted">{text}</p>
            <div className="sc-code">{children}</div>
        </section>
    );
}

export function UsingSdkPage() {
    return (
        <div className="flex flex-col gap-[var(--sc-s8)]">
            <Step title="1. Install" text="Add the SDK to your extension project.">
                <CodeBlock language="bash" value="npm i @cluaiz/sdk" />
            </Step>
            <Step title="2. Connect and follow the theme" text="bindExtensionTheme applies the App theme now and on every later change, and returns its own cleanup function.">
                <CodeBlock language="ts" value={CONNECT} />
            </Step>
            <Step title="3. Build a screen from SDK parts" text="Components read the theme tokens, so the screen matches the App in every theme.">
                <CodeBlock language="tsx" value={SCREEN} />
            </Step>
            <section className="sc-stack">
                <h2 className="sc-h2">Result</h2>
                <div className="sc-preview"><NotesSettings /></div>
            </section>
            <Step title="4. Tokens in your own CSS" text="Use var(--token) for every colour, size, radius and duration. Settings change the tokens, so your CSS follows them.">
                <CodeBlock language="css" value={CSS} />
            </Step>
        </div>
    );
}
