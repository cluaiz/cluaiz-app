import type { ChatCompletionRequest } from './chat.types';

/** Engine context reports, plans and indexer jobs (`context.*` over CEP); the SDK chat package owns the shapes its Context Diagnostics dialog reads. */
export type { ContextHistoryMode, ContextPolicyConfig, ContextReserveBreakdown, ContextCompactionInfo, ContextPlanNotes, ContextPlanReport, ContextToolsReport, ContextPreviewResponse, ContextReportsResponse, ContextReportRecord, ContextReportResponse, ContextJobQueueItem, ContextJobCounts, ContextJobRecentItem, ContextJobsResponse } from '@cluaiz/ui/chat';

export interface ContextPreviewParams {
  chat_id: string;
  request: ChatCompletionRequest;
}
