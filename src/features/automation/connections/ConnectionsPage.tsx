import { ConnectionField } from '../nodes/http/Connections';

/** n8n's Credentials list: the HTTPS connections saved for the project open in the Engine, by name with "set"; never a secret */
export function ConnectionsPage() {
    return <div className="max-w-2xl space-y-lg">
        <p className="text-base text-[var(--text-secondary)]">Keys for HTTPS APIs. An HTTP request step picks one by name; the Engine adds the key
            when the request goes to the saved address with an allowed method. A saved secret is never shown again.</p>
        <ConnectionField />
    </div>;
}
