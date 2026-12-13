import { Archive, Bot, Calendar as CalendarIcon, Copy, Filter, Heart, MessageSquare, Settings, Sparkles, Trash2 } from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';
import { Calendar, Dropdown } from '@cluaiz/ui/select';
import { toast } from '@cluaiz/ui/feedback';
import type { ShowcaseDemoState } from './state';

/** The gallery's dropdown entries: each one is the SDK Dropdown with different props. */
export function DropdownDemos(state: ShowcaseDemoState) {
    const { selectedId, customDropdownVal, setCustomDropdownVal, selectedFilter, setSelectedFilter, demoDateRange, setDemoDateRange } = state;
    const box = 'p-xl rounded-xl bg-[var(--bg-secondary)]/50 border border-[var(--border-color)] space-y-lg';
    return <>
        {selectedId === 'customdropdown' && (
            <div className={`${box} max-w-md`}>
                <div>
                    <h4 className="text-sm font-bold text-[var(--text-primary)]">Dropdown: select</h4>
                    <p className="text-xs text-[var(--text-muted)] mt-xs">One value from a list; a search box from 10 options.</p>
                </div>
                <Dropdown
                    options={[
                        { value: 'Rust Native', label: 'Rust Native Engine' },
                        { value: 'CUDA Acceleration', label: 'NVIDIA CUDA Kernel' },
                        { value: 'Metal Shaders', label: 'Apple Metal Shaders' },
                        { value: 'Vulkan Compute', label: 'Cross-Vendor Vulkan' },
                    ]}
                    value={customDropdownVal}
                    onChange={setCustomDropdownVal}
                    placeholder="Select Engine Profile..."
                    className="w-60"
                />
                <p className="text-sm text-[var(--text-muted)] font-mono">Selected: <span className="text-[var(--accent-color)]">{customDropdownVal}</span></p>
            </div>
        )}
        {selectedId === 'calendardropdown' && (
            <div className={box}>
                <div className="flex items-center justify-between">
                    <div>
                        <h4 className="text-sm font-bold text-[var(--text-primary)]">Dropdown: calendar</h4>
                        <p className="text-xs text-[var(--text-muted)]">A Calendar as the Dropdown's content: press and drag to pick a range.</p>
                    </div>
                    <Dropdown trigger="chip" icon={CalendarIcon} label="Pick Date Range" size="sm" align="end" popupRole="dialog">
                        <Calendar dateRange={demoDateRange} onDateRangeChange={setDemoDateRange} bookedDates={[new Date()]} filteredChatsCount={12} />
                    </Dropdown>
                </div>
            </div>
        )}
        {selectedId === 'filterdropdown' && (
            <div className={`${box} max-w-sm`}>
                <div className="flex items-center justify-between">
                    <div>
                        <h4 className="text-sm font-bold text-[var(--text-primary)]">Dropdown: filter</h4>
                        <p className="text-xs text-[var(--text-muted)]">Active Filter: <span className="text-[var(--accent-color)] capitalize">{selectedFilter}</span></p>
                    </div>
                    <Dropdown trigger="chip" icon={Filter} label="Filter Menu" size="sm" align="end" badge={selectedFilter === 'all' ? 0 : 1}
                        value={selectedFilter} onChange={next => setSelectedFilter(next === selectedFilter ? 'all' : next)}
                        options={[
                            { type: 'section', label: 'Advanced Filters' },
                            { value: 'Favourites', label: 'Favourites', icon: Heart },
                            { value: 'Archive', label: 'Archive', icon: Archive },
                            { value: 'Unread', label: 'Unread', icon: MessageSquare },
                            { value: 'Assistants', label: 'Assistants', icon: Bot },
                        ]} />
                </div>
            </div>
        )}
        {selectedId === 'actiondropdown' && (
            <div className={`${box} max-w-sm`}>
                <div className="flex items-center justify-between">
                    <div>
                        <h4 className="text-sm font-bold text-[var(--text-primary)]">Dropdown: action menu</h4>
                        <p className="text-xs text-[var(--text-muted)]">Actions under your own button.</p>
                    </div>
                    <Dropdown align="end" trigger={<Button variant="outline" size="sm"><Settings className="w-3.5 h-3.5 mr-1.5" /><span>Actions</span></Button>}
                        options={[
                            { value: 'probe', label: 'Run Memory Prober', icon: Sparkles, onSelect: () => toast.info('Memory Probed') },
                            { value: 'copy', label: 'Copy Configuration', icon: Copy, onSelect: () => toast.success('Config Copied') },
                            { type: 'separator' },
                            { value: 'purge', label: 'Purge KV Cache', icon: Trash2, danger: true, onSelect: () => toast.warning('Cache Purged') },
                        ]} />
                </div>
            </div>
        )}
    </>;
}
