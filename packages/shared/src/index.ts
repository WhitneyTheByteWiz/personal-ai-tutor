import { z } from "zod";

/**
 * Core domain types for Personal AI Tutor
 * Shared between web (TypeScript) and API (Python via JSON Schema)
 */

// ============================================
// User & Auth
// ============================================

export const UserSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  name: z.string().min(1).max(100),
  avatarUrl: z.string().url().optional(),
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
  subscriptionTier: z.enum(["free", "pro", "max"]).default("free"),
  subscriptionStatus: z.enum(["active", "canceled", "past_due", "trialing"]).optional(),
  stripeCustomerId: z.string().optional(),
});

export type User = z.infer<typeof UserSchema>;

// ============================================
// Learning Goals
// ============================================

export const GoalSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  title: z.string().min(3).max(200),
  description: z.string().max(2000).optional(),
  targetDate: z.string().datetime().optional(), // ISO 8601
  status: z.enum(["active", "paused", "completed", "abandoned"]).default("active"),
  metadata: z.record(z.unknown()).default({}), // flexible: hoursPerWeek, budget, etc.
  createdAt: z.string().datetime(),
  updatedAt: z.string().datetime(),
});

export type Goal = z.infer<typeof GoalSchema>;

export const CreateGoalInputSchema = GoalSchema.omit({
  id: true,
  userId: true,
  createdAt: true,
  updatedAt: true,
  status: true,
});

export type CreateGoalInput = z.infer<typeof CreateGoalInputSchema>;

// ============================================
// Curriculum Graph
// ============================================

export const CurriculumNodeSchema = z.object({
  id: z.string().uuid(),
  goalId: z.string().uuid(),
  title: z.string().min(1).max(300),
  description: z.string().max(3000),
  type: z.enum(["concept", "skill", "milestone", "project", "assessment"]),
  difficulty: z.number().int().min(1).max(10), // 1=beginner, 10=expert
  estimatedHours: z.number().positive().max(100),
  order: z.number().int().nonnegative(), // topological order
  prerequisites: z.array(z.string().uuid()).default([]), // node IDs
  resources: z.array(ResourceSchema).default([]),
  exercises: z.array(ExerciseSchema).default([]),
  metadata: z.record(z.unknown()).default({}),
});

export type CurriculumNode = z.infer<typeof CurriculumNodeSchema>;

export const ResourceSchema = z.object({
  id: z.string().uuid(),
  nodeId: z.string().uuid(),
  title: z.string().min(1).max(300),
  url: z.string().url(),
  type: z.enum(["article", "video", "course", "documentation", "book", "tool", "other"]),
  durationMinutes: z.number().int().positive().optional(),
  difficulty: z.number().int().min(1).max(10).optional(),
  isFree: z.boolean().default(true),
  qualityScore: z.number().min(0).max(1).optional(), // 0-1, from eval
});

export type Resource = z.infer<typeof ResourceSchema>;

export const ExerciseSchema = z.object({
  id: z.string().uuid(),
  nodeId: z.string().uuid(),
  title: z.string().min(1).max(300),
  description: z.string().max(5000),
  type: z.enum(["coding", "writing", "multiple_choice", "project", "reflection", "debugging"]),
  difficulty: z.number().int().min(1).max(10),
  estimatedMinutes: z.number().int().positive(),
  starterCode: z.string().optional(),
  solution: z.string().optional(),
  testCases: z.array(z.object({
    input: z.string(),
    expectedOutput: z.string(),
    description: z.string(),
  })).optional(),
  rubric: z.array(z.object({
    criterion: z.string(),
    weight: z.number().min(0).max(1),
    description: z.string(),
  })).optional(),
});

export type Exercise = z.infer<typeof ExerciseSchema>;

export const CurriculumGraphSchema = z.object({
  id: z.string().uuid(),
  goalId: z.string().uuid(),
  userId: z.string().uuid(),
  version: z.number().int().positive().default(1),
  nodes: z.array(CurriculumNodeSchema),
  edges: z.array(z.object({
    from: z.string().uuid(),
    to: z.string().uuid(),
    type: z.enum(["prerequisite", "related", "alternative"]).default("prerequisite"),
  })),
  generatedAt: z.string().datetime(),
  generationParams: z.object({
    model: z.string(),
    temperature: z.number(),
    userContext: z.record(z.unknown()),
  }),
});

export type CurriculumGraph = z.infer<typeof CurriculumGraphSchema>;

// ============================================
// Progress Tracking
// ============================================

export const NodeProgressSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  nodeId: z.string().uuid(),
  goalId: z.string().uuid(),
  status: z.enum(["not_started", "in_progress", "completed", "skipped"]).default("not_started"),
  startedAt: z.string().datetime().optional(),
  completedAt: z.string().datetime().optional(),
  timeSpentMinutes: z.number().int().nonnegative().default(0),
  exerciseScores: z.array(z.object({
    exerciseId: z.string().uuid(),
    score: z.number().min(0).max(1), // 0-1
    completedAt: z.string().datetime(),
    feedback: z.string().optional(),
  })).default([]),
  selfAssessment: z.number().min(1).max(10).optional(), // user's confidence 1-10
  notes: z.string().max(5000).optional(),
  updatedAt: z.string().datetime(),
});

export type NodeProgress = z.infer<typeof NodeProgressSchema>;

export const GoalProgressSchema = z.object({
  goalId: z.string().uuid(),
  userId: z.string().uuid(),
  overallProgress: z.number().min(0).max(1), // 0-1
  nodesCompleted: z.number().int().nonnegative(),
  nodesTotal: z.number().int().positive(),
  hoursSpent: z.number().nonnegative(),
  estimatedHoursRemaining: z.number().nonnegative(),
  currentStreakDays: z.number().int().nonnegative(),
  longestStreakDays: z.number().int().nonnegative(),
  lastActivityAt: z.string().datetime().optional(),
  nextMilestone: z.object({
    nodeId: z.string().uuid(),
    title: z.string(),
    estimatedDate: z.string().datetime(),
  }).optional(),
});

export type GoalProgress = z.infer<typeof GoalProgressSchema>;

// ============================================
// AI Generation Requests/Responses
// ============================================

export const GenerateCurriculumRequestSchema = z.object({
  goalId: z.string().uuid(),
  userContext: z.object({
    background: z.string().max(3000).optional(), // "I know Python, never did frontend"
    learningStyle: z.enum(["visual", "hands_on", "reading", "mixed"]).default("mixed"),
    hoursPerWeek: z.number().positive().max(40).default(10),
    budget: z.enum(["free", "low", "medium", "unlimited"]).default("free"),
    preferences: z.record(z.unknown()).default({}),
  }),
  regeneration: z.boolean().default(false),
  feedback: z.string().max(2000).optional(), // for regeneration: "too hard", "want more projects"
});

export type GenerateCurriculumRequest = z.infer<typeof GenerateCurriculumRequestSchema>;

export const GenerateCurriculumResponseSchema = z.object({
  curriculum: CurriculumGraphSchema,
  generationMetadata: z.object({
    modelUsed: z.string(),
    tokensUsed: z.number().int(),
    generationTimeMs: z.number().int(),
    confidence: z.number().min(0).max(1),
  }),
});

export type GenerateCurriculumResponse = z.infer<typeof GenerateCurriculumResponseSchema>;

// ============================================
// API Response Wrappers
// ============================================

export const ApiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z.object({
    success: z.boolean(),
    data: dataSchema.optional(),
    error: z.object({
      code: z.string(),
      message: z.string(),
      details: z.record(z.unknown()).optional(),
    }).optional(),
    meta: z.object({
      requestId: z.string().uuid(),
      timestamp: z.string().datetime(),
      version: z.string(),
    }),
  });

export type ApiResponse<T> = {
  success: true;
  data: T;
  meta: { requestId: string; timestamp: string; version: string };
} | {
  success: false;
  error: { code: string; message: string; details?: Record<string, unknown> };
  meta: { requestId: string; timestamp: string; version: string };
};

// ============================================
// Constants & Enums
// ============================================

export const SUBSCRIPTION_LIMITS = {
  free: { goals: 1, curriculumRegenerationsPerMonth: 2, aiQueriesPerDay: 10 },
  pro: { goals: 10, curriculumRegenerationsPerMonth: 20, aiQueriesPerDay: 100 },
  max: { goals: 50, curriculumRegenerationsPerMonth: 100, aiQueriesPerDay: 500 },
} as const;

export const NODE_TYPES = {
  concept: { label: "Concept", color: "#3B82F6", icon: "book-open" },
  skill: { label: "Skill", color: "#10B981", icon: "code" },
  milestone: { label: "Milestone", color: "#F59E0B", icon: "flag" },
  project: { label: "Project", color: "#8B5CF6", icon: "folder-kanban" },
  assessment: { label: "Assessment", color: "#EF4444", icon: "clipboard-check" },
} as const;

export const DIFFICULTY_LABELS = {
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
} as const;