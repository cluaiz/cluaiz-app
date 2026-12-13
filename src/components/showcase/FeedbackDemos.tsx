import { AlertCircle, AlertTriangle, CheckCircle2, Info } from '../../../packages/sdk/src/icons/animated/named';
import { Button } from '@cluaiz/ui/button';
import { Tooltip } from '@cluaiz/ui/feedback';
import { toast } from '@cluaiz/ui/feedback';
import type { ShowcaseDemoState } from './state';
export function FeedbackDemos(state: ShowcaseDemoState){
const {selectedId}=state;
return <>
{selectedId === 'tooltip' && (
                        <div className="p-xl rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]/50 border border-[var(--border-color)] space-y-lg max-w-md">
                            <div>
                                <h4 className="text-sm font-bold text-[var(--text-primary)]">Floating Hint Tooltip</h4>
                                <p className="text-xs text-[var(--text-muted)]">Hover over the button below to see auto-repositioning tooltip.</p>
                            </div>
                            <div className="pt-sm">
                                <Tooltip title="Direct CUDA Memory Bridge" subtitle="Bypasses CPU bus transfers">
                                    <Button variant="outline" size="sm">
                                        Hover For Tooltip
                                    </Button>
                                </Tooltip>
                            </div>
                        </div>
                    )}
{selectedId === 'toast' && (
                        <div className="p-xl rounded-[var(--radius-lg)] bg-[var(--bg-secondary)]/50 border border-[var(--border-color)] space-y-lg">
                            <div>
                                <h4 className="text-sm font-bold text-[var(--text-primary)]">Live Toast Notification Stack</h4>
                                <p className="text-xs text-[var(--text-muted)]">Click any button below to dispatch live floating notifications:</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-md">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => toast.success('Compilation finished with 0 errors.', { title: 'Cargo Build' })}
                                    className="border-[var(--status-success)]/30 text-[var(--status-success)] hover:bg-[var(--status-success)]/10"
                                >
                                    <CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />
                                    Success Toast
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => toast.error('Out of VRAM: Falling back to System RAM.', { title: 'CUDA Allocation' })}
                                    className="border-[var(--status-error)]/30 text-[var(--status-error)] hover:bg-[var(--status-error)]/10"
                                >
                                    <AlertCircle className="w-3.5 h-3.5 mr-1.5" />
                                    Error Toast
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => toast.warning('High memory pressure detected (>85%).', { title: 'Memory Guard' })}
                                    className="border-[var(--status-warning)]/30 text-[var(--status-warning)] hover:bg-[var(--status-warning)]/10"
                                >
                                    <AlertTriangle className="w-3.5 h-3.5 mr-1.5" />
                                    Warning Toast
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => toast.info('Connected to Cluaiz Gateway daemon on port 8080.', { title: 'Engine Daemon' })}
                                    className="border-[var(--accent-color)]/30 text-[var(--accent-color)] hover:bg-[var(--accent-color)]/10"
                                >
                                    <Info className="w-3.5 h-3.5 mr-1.5" />
                                    Info Toast
                                </Button>
                            </div>
                        </div>
                    )}
</>;
}
