/**
 * TypeScript types matching the API schemas.
 * In production, these would be generated from OpenAPI spec.
 */

export interface User {
  id: string;
  email: string;
  name: string;
  avatar_url?: string;
  created_at: string;
  updated_at: string;
  subscription_tier: "free" | "pro" | "max";
  subscription_status?: "active" | "canceled" | "past_due" | "trialing";
}

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  description?: string;
  target_date?: string;
  status: "active" | "paused" | "completed" | "abandoned";
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
  curriculum_count?: number;
  progress?: GoalProgress;
}

export interface GoalProgress {
  goal_id: string;
  user_id: string;
  overall_progress: number;
  nodes_completed: number;
  nodes_total: number;
  hours_spent: number;
  estimated_hours_remaining: number;
  current_streak_days: number;
  longest_streak_days: number;
  last_activity_at?: string;
  next_milestone?: {
    node_id: string;
    title: string;
    estimated_date: string;
  };
}

export interface CurriculumNode {
  id: string;
  title: string;
  description: string;
  type: "concept" | "skill" | "milestone" | "project" | "assessment";
  difficulty: number;
  estimated_hours: number;
  order: number;
  prerequisites: string[];
  resources: Resource[];
  exercises: Exercise[];
  metadata: Record<string, unknown>;
}

export interface Resource {
  id: string;
  node_id: string;
  title: string;
  url: string;
  type: "article" | "video" | "course" | "documentation" | "book" | "tool" | "other";
  duration_minutes?: number;
  difficulty?: number;
  is_free: boolean;
  quality_score?: number;
}

export interface Exercise {
  id: string;
  node_id: string;
  title: string;
  description: string;
  type: "coding" | "writing" | "multiple_choice" | "project" | "reflection" | "debugging";
  difficulty: number;
  estimated_minutes: number;
  starter_code?: string;
  solution?: string;
  test_cases?: Array<{
    input: string;
    expected_output: string;
    description: string;
  }>;
  rubric?: Array<{
    criterion: string;
    weight: number;
    description: string;
  }>;
}

export interface CurriculumEdge {
  from: string;
  to: string;
  type: "prerequisite" | "related" | "alternative";
}

export interface CurriculumGraph {
  id: string;
  goal_id: string;
  version: number;
  nodes: CurriculumNode[];
  edges: CurriculumEdge[];
  generated_at: string;
  generation_params: {
    model: string;
    temperature: number;
    user_context: Record<string, unknown>;
  };
}

export interface NodeProgress {
  id: string;
  node_id: string;
  goal_id: string;
  status: "not_started" | "in_progress" | "completed" | "skipped";
  started_at?: string;
  completed_at?: string;
  time_spent_minutes: number;
  exercise_scores: Array<{
    exercise_id: string;
    score: number;
    completed_at: string;
    feedback?: string;
  }>;
  self_assessment?: number;
  notes?: string;
  updated_at: string;
}

export interface GenerateCurriculumRequest {
  goal_id: string;
  user_background?: string;
  learning_style?: "visual" | "hands_on" | "reading" | "mixed";
  hours_per_week?: number;
  budget?: "free" | "low" | "medium" | "unlimited";
  preferences?: Record<string, unknown>;
  regeneration?: boolean;
  feedback?: string;
}

export interface GenerateCurriculumResponse {
  curriculum_id: string;
  goal_id: string;
  version: number;
  nodes: CurriculumNode[];
  edges: CurriculumEdge[];
  generated_at: string;
  generation_metadata: Record<string, unknown>;
}

// UI-specific types
export type NodeType = CurriculumNode["type"];

export const NODE_TYPE_CONFIG: Record<NodeType, { label: string; color: string; icon: string }> = {
  concept: { label: "Concept", color: "bg-blue-500", icon: "book-open" },
  skill: { label: "Skill", color: "bg-green-500", icon: "code" },
  milestone: { label: "Milestone", color: "bg-amber-500", icon: "flag" },
  project: { label: "Project", color: "bg-purple-500", icon: "folder-kanban" },
  assessment: { label: "Assessment", color: "bg-red-500", icon: "clipboard-check" },
};

export const DIFFICULTY_LABELS: Record<number, string> = {
  1: "Absolute Beginner",
  2: "Beginner",
  3: "Early Learner",
  4: "Developing",
  5: "Intermediate",
  6: "Solid Intermediate",
  7: "Advanced",
  8: "Expert",
  9: "Mastery",
  10: "World-Class",
};

export const LEARNING_STYLES = [
  { value: "mixed", label: "Mixed (Recommended)" },
  { value: "visual", label: "Visual" },
  { value: "hands_on", label: "Hands-on" },
  { value: "reading", label: "Reading" },
] as const;

export const BUDGET_OPTIONS = [
  { value: "free", label: "Free resources only" },
  { value: "low", label: "Low budget (<$50)" },
  { value: "medium", label: "Medium budget ($50-200)" },
  { value: "unlimited", label: "No budget limit" },
] as const;