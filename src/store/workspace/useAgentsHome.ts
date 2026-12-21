import { create } from 'zustand';

/** The home the Agents section works in: `null` is Personal (the Engine's default workspace, kept by no
 * project), else an Engine project id. Every automation call names this project (`automationProject`). */
interface AgentsHomeState {
    home: string | null;
    setHome: (home: string | null) => void;
}

export const useAgentsHome = create<AgentsHomeState>(set => ({
    home: null,
    setHome: home => set({ home }),
}));
