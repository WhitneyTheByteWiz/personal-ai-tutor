import axios, { AxiosError, AxiosInstance, InternalAxiosRequestConfig } from "axios";
import { getSession, signOut } from "next-auth/react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1";

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      headers: {
        "Content-Type": "application/json",
      },
      timeout: 30000,
    });

    // Request interceptor for auth
    this.client.interceptors.request.use(
      async (config: InternalAxiosRequestConfig) => {
        // In a real app, get token from NextAuth session or secure storage
        // const session = await getSession();
        // if (session?.accessToken) {
        //   config.headers.Authorization = `Bearer ${session.accessToken}`;
        // }
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      async (error: AxiosError) => {
        if (error.response?.status === 401) {
          // Token expired or invalid
          // await signOut({ callbackUrl: "/login" });
        }
        return Promise.reject(error);
      }
    );
  }

  get(instance: AxiosInstance = this.client) {
    return instance;
  }

  // Goals
  async getGoals(params?: { status?: string; limit?: number; offset?: number }) {
    const response = await this.client.get("/goals", { params });
    return response.data;
  }

  async getGoal(id: string) {
    const response = await this.client.get(`/goals/${id}`);
    return response.data;
  }

  async createGoal(data: { title: string; description?: string; target_date?: string; metadata?: Record<string, unknown> }) {
    const response = await this.client.post("/goals", data);
    return response.data;
  }

  async updateGoal(id: string, data: Partial<{ title: string; description?: string; target_date?: string; status: string; metadata: Record<string, unknown> }>) {
    const response = await this.client.patch(`/goals/${id}`, data);
    return response.data;
  }

  async deleteGoal(id: string) {
    await this.client.delete(`/goals/${id}`);
  }

  // Curriculum
  async generateCurriculum(data: {
    goal_id: string;
    user_background?: string;
    learning_style?: "visual" | "hands_on" | "reading" | "mixed";
    hours_per_week?: number;
    budget?: "free" | "low" | "medium" | "unlimited";
    preferences?: Record<string, unknown>;
    regeneration?: boolean;
    feedback?: string;
  }) {
    const response = await this.client.post("/curriculum/generate", data);
    return response.data;
  }

  async getCurriculum(id: string) {
    const response = await this.client.get(`/curriculum/${id}`);
    return response.data;
  }

  async getLatestCurriculumForGoal(goalId: string) {
    const response = await this.client.get(`/curriculum/goal/${goalId}/latest`);
    return response.data;
  }

  async getCurriculumVersions(goalId: string) {
    const response = await this.client.get(`/curriculum/goal/${goalId}/versions`);
    return response.data;
  }

  async updateNodeProgress(nodeId: string, data: {
    status: "not_started" | "in_progress" | "completed" | "skipped";
    time_spent_minutes?: number;
    self_assessment?: number;
    notes?: string;
    exercise_scores?: Array<{ exercise_id: string; score: number; completed_at: string; feedback?: string }>;
  }) {
    const response = await this.client.patch(`/curriculum/progress/${nodeId}`, data);
    return response.data;
  }

  async getGoalProgress(goalId: string) {
    const response = await this.client.get(`/curriculum/goal/${goalId}/progress`);
    return response.data;
  }
}

export const api = new ApiClient();