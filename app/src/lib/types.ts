// 独立仓库的本地契约类型子集。
// 只覆盖本工作台实际使用的字段；字段名逐字照 NovelOS 后端响应，不做归一化。
// 完整契约仍以 NovelOS 后端为准；本文件不是后端 schema 的副本。

export type ProjectStatus = "ACTIVE" | "PAUSED" | "ARCHIVED";
export type ChapterStatus = "PLANNED" | "DRAFTED" | "REVIEWED" | "COMMITTED" | "RELEASED";
export type WorkflowRunStatus = "PENDING" | "RUNNING" | "PAUSED" | "COMPLETED" | "FAILED" | "CANCELLED";
export type WorkflowNodeStatus = "PENDING" | "RUNNING" | "COMPLETED" | "FAILED" | "SKIPPED";

export interface Project {
  project_id: string;
  name: string;
  premise: string | null;
  genre: string | null;
  target_words: number | null;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
  writing_bible?: string | null;
}

export interface ProjectCreatePayload {
  name: string;
  premise?: string | null;
  genre?: string | null;
  writing_bible?: string | null;
}

export interface Chapter {
  chapter_id: string;
  project_id: string;
  number: number;
  title: string | null;
  plan_json: Record<string, unknown>;
  outline_json?: Record<string, unknown> | null;
  status: ChapterStatus;
  visibility: string;
  who_knows: string[] | null;
  volume_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChapterCreatePayload {
  number: number;
  title?: string | null;
}

export interface Draft {
  draft_id: string;
  chapter_id: string;
  version: number;
  content: string;
  created_by: string;
  prompt_version: string | null;
  model_id: string | null;
  created_at: string;
}

export interface WorkflowNodeRun {
  node_run_id: string;
  run_id: string;
  node_id: string;
  agent_id: string | null;
  status: WorkflowNodeStatus;
  input_json: Record<string, unknown>;
  output_json: unknown;
  prompt_version: string | null;
  model_id: string | null;
  token_usage_json: Record<string, unknown> | null;
  latency_ms: number | null;
  error: string | null;
  started_at: string | null;
  ended_at: string | null;
}

export interface WorkflowRun {
  run_id: string;
  workflow_id: string;
  chapter_id: string | null;
  status: WorkflowRunStatus;
  current_node: string | null;
  checkpoint_json: Record<string, unknown>;
  error: string | null;
  retry_count: number;
  started_at: string;
  ended_at: string | null;
  label?: string | null;
  nodes: WorkflowNodeRun[];
  workflow_name?: string | null;
}

export interface Volume {
  volume_id: string;
  project_id: string;
  number: number;
  title: string | null;
  arc_summary: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Character {
  character_id: string;
  project_id: string;
  name: string;
  role: string;
  core_json: Record<string, unknown>;
  visibility: string;
  who_knows: string[] | null;
  created_at: string;
  updated_at: string;
  latest_state_version: number;
  latest_state_json: Record<string, unknown>;
}

export interface QualityReport {
  overall: number;
  issues_json: Array<Record<string, unknown>>;
  [key: string]: unknown;
}

export interface WorkflowStartPayload {
  author_intent?: string | null;
  target_word_count?: number | null;
  mock_providers?: Record<string, string[]> | null;
}

export interface ResumeRequestPayload {
  human_input: {
    approved: boolean;
    revise?: boolean;
    note?: string;
  };
}
