import { useState } from 'react';
import { profileApi, type Organization, type OrganizationSettings } from '../../api/engine/profile/profile.api';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { CustomDropdown } from '../../components/ui/dropdown/CustomDropdown';
import type { ProfileAction } from './ProfileNotifications';

const sharingOptions = [
    { value: 'owner', label: 'Chat owner and organization admins' },
    { value: 'members', label: 'Selected members' },
    { value: 'org', label: 'Everyone in the organization' },
];

export function ProfileOrganizationSettings({ organization, busy, run, onSaved }: {
    organization: Organization;
    busy: boolean;
    run: ProfileAction;
    onSaved: (message: string) => void;
}) {
    const saved = organization.settings;
    const [sharing, setSharing] = useState(saved?.default_share ?? 'owner');
    const [waitDays, setWaitDays] = useState(String(saved?.delete_after_days ?? 30));
    const changed = sharing !== (saved?.default_share ?? 'owner') || waitDays !== String(saved?.delete_after_days ?? 30);
    return <Card className="space-y-4 p-4 sm:p-5">
        <h3 className="text-base font-semibold">Organization settings</h3>
        <form className="space-y-4" onSubmit={event => {
            event.preventDefault();
            if (!changed || busy) return;
            run(async () => {
                const settings: OrganizationSettings = { ...saved, default_share: sharing, delete_after_days: Number(waitDays) };
                await profileApi.saveOrganizationSettings(organization.id, settings);
                onSaved('Organization settings saved.');
            }, 'Organization settings saved.');
        }}>
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                    <p id="org-default-sharing" className="text-sm">Default access for new chats</p>
                    <div role="group" aria-labelledby="org-default-sharing">
                        <CustomDropdown options={sharingOptions} value={sharing} floating disabled={busy}
                            onChange={value => setSharing(value === 'members' || value === 'org' ? value : 'owner')} />
                    </div>
                </div>
                <label className="block space-y-1 text-sm">
                    <span>Days before scheduled deletion</span>
                    <Input type="number" min={0} max={4294967295} step={1} value={waitDays} disabled={busy} required
                        onChange={event => setWaitDays(event.target.value)} />
                </label>
            </div>
            <Button type="submit" disabled={!changed || busy}>Save organization settings</Button>
        </form>
    </Card>;
}
