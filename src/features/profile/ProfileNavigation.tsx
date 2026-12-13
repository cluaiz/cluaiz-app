import * as Icons from '../../../packages/sdk/src/icons/animated/named';
import { Tabs } from '@cluaiz/ui/navigation';
import { showPage } from '../../store/ui/useLayoutStore';
import { create } from 'zustand';
import { useIconHover } from '@animateicons/react';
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
    if (!sidebar) return <Tabs items={visible} value={section} onChange={select} variant="underline" />;

    return (
        <nav aria-label="Profile sections" className="space-y-xs px-md">
            {visible.map(item => (
                <ProfileSectionButton key={item.id} item={item} active={section === item.id}
                    onClick={() => { select(item.id); onNavigate?.(); showPage(); }} />
            ))}
        </nav>
    );
}

function ProfileSectionButton({ item, active, onClick }: {
    item: typeof sections[number]; active: boolean; onClick: () => void;
}) {
    const { ref, triggerProps } = useIconHover();
    const Icon = item.icon;
    return (
        <button type="button" aria-current={active ? 'page' : undefined} onClick={onClick} {...triggerProps}
            className={`flex w-full cursor-pointer items-center gap-md rounded-lg px-md py-2.5 text-left text-base hover:bg-[var(--bg-tertiary)] ${active ? 'bg-[var(--bg-tertiary)] font-semibold text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'}`}>
            <Icon ref={ref} size={17} />
            {item.label}
        </button>
    );
}
