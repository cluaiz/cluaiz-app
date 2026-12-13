import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Tabs } from '@cluaiz/ui/navigation';
import { showPage } from '../../store/ui/useLayoutStore';
import { create } from 'zustand';
import { useProfileAccess } from './ProfileAccessState';

const sections = [
    { id: 'account', label: 'Account', icon: Icons.CircleUserRound },
    { id: 'users', label: 'Users & API keys', icon: Icons.Users },
    { id: 'chats', label: 'Chats', icon: Icons.MessageSquare },
    { id: 'organizations', label: 'Organizations', icon: Icons.Building2 },
    { id: 'notifications', label: 'Notifications', icon: Icons.Bell },
    { id: 'team', label: 'Team & Access', icon: Icons.Users },
    { id: 'activity', label: 'Activity & Usage', icon: Icons.Activity },
] as const;

type ProfileSection = typeof sections[number]['id'];

export const useProfileSection = create<{ section: ProfileSection; select: (section: ProfileSection) => void }>(set => ({
    section: 'account',
    select: section => set({ section }),
}));

export function ProfileNavigation({ sidebar = false, onNavigate }: { sidebar?: boolean; onNavigate?: () => void }) {
    const { section, select } = useProfileSection();
    const showTeam = useProfileAccess(state => state.showTeam);
    const owner = useProfileAccess(state => state.keyControls);
    const visible = sections.filter(item => item.id === 'users' ? owner :
        showTeam || (item.id !== 'team' && item.id !== 'activity'));
    if (!sidebar) return <Tabs items={visible} value={section} onChange={select} variant="underline" aria-label="Profile sections" />;

    return (
        <Tabs variant="sidebar" activation="manual" aria-label="Profile sections" className="px-md" items={visible} value={section}
            onChange={id => { select(id); onNavigate?.(); showPage(); }} />
    );
}
