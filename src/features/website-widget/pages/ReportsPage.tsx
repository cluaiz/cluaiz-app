import { Badge, Card, CardContent, CardDescription, CardHeader, CardStat, CardTitle } from '@cluaiz/ui/display';
import { EmptyState } from '@cluaiz/ui/feedback';
import { Lucide } from '@cluaiz/ui/icon';

export interface WidgetReportMetrics {
    chats: number;
    leads: number;
    handovers: number;
    unansweredQuestions: number;
}

export function formatReportValue(connected: boolean, value: number | undefined): string {
    if (!connected || typeof value !== 'number' || !Number.isFinite(value)) {
        return '—';
    }
    return String(Math.max(0, Math.floor(value)));
}

export function hasReportData(connected: boolean, metrics?: WidgetReportMetrics): boolean {
    if (!connected || !metrics) return false;
    return (
        metrics.chats > 0 ||
        metrics.leads > 0 ||
        metrics.handovers > 0 ||
        metrics.unansweredQuestions > 0
    );
}

export function ReportsPage({
    connected = false,
    metrics,
}: {
    connected?: boolean;
    metrics?: WidgetReportMetrics;
}) {
    const showData = hasReportData(connected, metrics);

    return (
        <div className="flex flex-col gap-lg pb-2xl">
            <Card padding="md">
                <CardHeader
                    actions={
                        <Badge tone={connected ? 'success' : 'neutral'} size="sm">
                            {connected ? 'Live' : 'Not connected'}
                        </Badge>
                    }
                >
                    <CardTitle>Reports</CardTitle>
                    <CardDescription>
                        Track website chats, captured leads, human handovers, and questions without an answer.
                    </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-md sm:grid-cols-2 lg:grid-cols-4">
                    <Card padding="md">
                        <CardStat
                            label="Chats"
                            value={formatReportValue(connected, metrics?.chats)}
                            delta={connected ? 'Total sessions' : 'Needs widgets.overview'}
                        />
                    </Card>
                    <Card padding="md">
                        <CardStat
                            label="Leads"
                            value={formatReportValue(connected, metrics?.leads)}
                            delta={connected ? 'Captured contacts' : 'Needs widgets.overview'}
                        />
                    </Card>
                    <Card padding="md">
                        <CardStat
                            label="Handovers"
                            value={formatReportValue(connected, metrics?.handovers)}
                            delta={connected ? 'Transferred to team' : 'Needs widgets.overview'}
                        />
                    </Card>
                    <Card padding="md">
                        <CardStat
                            label="Questions without an answer"
                            value={formatReportValue(connected, metrics?.unansweredQuestions)}
                            delta={connected ? 'Add to Knowledge' : 'Needs widgets.overview'}
                        />
                    </Card>
                </CardContent>
            </Card>

            {!showData && (
                <Card padding="lg">
                    <EmptyState
                        icon={<Lucide.Activity size={22} aria-hidden="true" />}
                        title={connected ? 'No report data yet' : 'Widget reports are not connected yet'}
                        description={
                            connected
                                ? 'Once visitors start chatting on your website, totals for chats, leads, handovers, and unanswered questions will appear here.'
                                : 'No Engine connection to widgets.overview is active in this App workspace yet. Numbers stay blank until real visitor data arrives.'
                        }
                    />
                </Card>
            )}
        </div>
    );
}
