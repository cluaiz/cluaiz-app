import type { ModelLoadEvent } from '../models/models.types';

/**
 * Chat generation and current CEP control/context DTOs.
 */
export type ChatRole = 'system' | 'user' | 'assistant' | 'tool';

export type ChatMessagePart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string; detail?: 'low' | 'high' | 'auto' } }
  | { type: 'file_url'; file_url: { url: string; name?: string; detail?: 'full' | 'summary' | 'auto' } }
  | { type: 'video_url'; video_url: { url: string; include_audio?: boolean } }
  | { type: 'audio_url'; audio_url: { url: string } }
  | { type: 'input_audio'; input_audio: { data: string; format: 'wav' | 'mp3' } };

export interface ChatMessage {
  role: ChatRole;
  content: string | ChatMessagePart[];
  name?: string;
  tool_calls?: any[];
  tool_call_id?: string;
}

export type TemporaryChatMode = 'lite' | 'strict';

/** Actual request stages; work counts are absent when the engine cannot measure them. */
export interface ProcessingEvent {
  stage: 'queued' | 'model_loading' | 'reading' | 'decoding' | 'projector_loading' | 'encoding' | 'prefill' | 'generation' | 'request';
  state: 'running' | 'completed' | 'reused' | 'failed' | 'cancelled';
  elapsed_ms: number;
  attachment?: { message_index: number; part_index: number; frame_index?: number };
  work?: { completed: number; total: number; unit: string };
  message?: string;
  load?: ModelLoadEvent;
}

export interface ChatCompletionRequest {
  model?: string;
  messages: ChatMessage[];
  stream?: boolean;
  return_progress?: boolean;
  temporary_chat?: TemporaryChatMode;
  session_id?: string;
  project_id?: string;
  history_mode?: 'recent' | 'adaptive' | 'none';
  think_mode?: boolean | string;
  /** Thinking budget: 'auto' | 'low' | 'medium' | 'high' | 'max' or a number of tokens */
  reasoning_effort?: 'auto' | 'low' | 'medium' | 'high' | 'max' | string | number;
  skip_reasoning?: boolean;
  keep_alive?: number;
  min_p?: number;
  repetition_penalty?: number;
  temperature?: number;
  max_tokens?: number;
  top_p?: number;
  top_k?: number;
  frequency_penalty?: number;
  presence_penalty?: number;
  stop?: string[];
  seed?: number;
  response_format?: { type: 'json_object' | 'text'; [key: string]: any };
  tools?: any[];
  tool_choice?: any;
  [key: string]: any;
}

export interface ChatChoice {
  index: number;
  message: ChatMessage;
  finish_reason: string | null;
}

export interface ChatUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface ChatCompletionResponse {
  id: string;
  object: string;
  created: number;
  model: string;
  choices: ChatChoice[];
  usage?: ChatUsage;
}

export interface StreamControlRequest {
  stream_id: string;
  reason?: string;
}

export interface StreamControlResponse {
  status: 'cancelled' | 'skip_requested';
  stream_id: string;
  message?: string;
}

export interface ContextTelemetryQuery {
  model?: string;
  session_id?: string;
}

export interface ContextTelemetryResponse {
  model: string;
  chat_id: string;
  telemetry: {
    context_breakdown: ContextBreakdown;
    active_session_id: string;
    kv_cache_vram_bytes_allocated: number;
  };
}

/** Shared API/UI context DTO; Engine-only extra fields are retained at runtime. */
export interface ComponentTelemetryItem {
  id: string;
  name: string;
  status: string;
  category?: string;
  tokens?: number;
  icon_svg?: string;
  security_mode?: string;
  memory_cap_mb?: number;
  execution_latency_ms?: number;
  logs?: string[];
}

export interface CategoryTelemetryGroup {
  name?: string;
  count?: number;
  active_count?: number;
  tokens?: number;
  total_tokens?: number;
  percent?: number;
  items: ComponentTelemetryItem[];
}

export interface ContextBreakdown {
  total_context_limit: number;
  model_native_context: number;
  total_active_tokens: number;
  active_percentage: number;
  messages_tokens: number;
  messages_percentage: number;
  system_prompt_tokens: number;
  system_prompt_percentage: number;
  skills_tokens: number;
  skills_percentage: number;
  plugins_tokens: number;
  plugins_percentage: number;
  mcp_tools_tokens: number;
  mcp_tools_percentage: number;
  free_space_tokens: number;
  free_space_percentage: number;
  active_tools?: string[];
  active_tools_count?: number;
  active_tools_tokens?: number;
  skills?: CategoryTelemetryGroup;
  plugins?: CategoryTelemetryGroup;
  mcp_tools?: CategoryTelemetryGroup;
}
