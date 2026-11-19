"""
Curriculum Generation Agent using LangGraph.

This is the core AI feature: given a learning goal and user context,
generate a personalized curriculum graph with prerequisites, resources,
exercises, and milestones.
"""
import json
import uuid
from datetime import datetime
from typing import Any, Literal

from langchain_core.messages import AIMessage, HumanMessage, SystemMessage
from langchain_core.output_parsers import JsonOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_openai import ChatOpenAI
from langgraph.graph import END, StateGraph
from pydantic import BaseModel, Field

from app.config import settings


# ============================================
# State Definition
# ============================================

class CurriculumState(BaseModel):
    """State passed through the curriculum generation graph."""
    goal_title: str
    goal_description: str | None
    user_background: str | None
    learning_style: Literal["visual", "hands_on", "reading", "mixed"] = "mixed"
    hours_per_week: int = 10
    budget: Literal["free", "low", "medium", "unlimited"] = "free"
    preferences: dict = Field(default_factory=dict)

    # Outputs
    curriculum_nodes: list[dict] = Field(default_factory=list)
    curriculum_edges: list[dict] = Field(default_factory=list)
    generation_metadata: dict = Field(default_factory=dict)
    errors: list[str] = Field(default_factory=list)


# ============================================
# LLM Setup
# ============================================

def get_llm() -> ChatOpenAI:
    """Get configured LLM instance."""
    return ChatOpenAI(
        api_key=settings.OPENAI_API_KEY,
        model=settings.DEFAULT_LLM_MODEL,
        temperature=settings.LLM_TEMPERATURE,
        max_tokens=settings.LLM_MAX_TOKENS,
    )


# ============================================
# Prompts
# ============================================

SYSTEM_PROMPT = """You are an expert curriculum designer and learning scientist.
Your task is to create a personalized, pedagogically-sound curriculum graph for a learner's goal.

PRINCIPLES:
1. **Prerequisite-first**: Every node must have its prerequisites satisfied before it
2. **Appropriate chunking**: Each node = 1-5 hours of focused learning
3. **Concrete outcomes**: Every node has clear, assessable learning objectives
4. **Adaptive difficulty**: Match the learner's background and pace
5. **Resource diversity**: Mix of free/paid, video/text/interactive based on learning style
6. **Milestone-driven**: Include milestone nodes every 3-5 concept/skill nodes
7. **Project-based**: Include at least one capstone project per 10-15 nodes

OUTPUT FORMAT: JSON matching the CurriculumGraph schema exactly.
- nodes: array of curriculum nodes with all required fields
- edges: array of {from, to, type} connecting nodes
- generation_params: echo back the input parameters

NODE TYPES:
- concept: Knowledge/understanding (e.g., "How React's Virtual DOM works")
- skill: Practical ability (e.g., "Build a React component with hooks")
- milestone: Checkpoint assessment (e.g., "Build a todo app with useState")
- project: Larger applied work (e.g., "Build a full-stack blog with Next.js")
- assessment: Formal evaluation (e.g., "Timed coding challenge: React patterns")

DIFFICULTY SCALE (1-10):
1-2: Absolute beginner, no prior knowledge
3-4: Beginner, some exposure
5-6: Intermediate, comfortable with basics
7-8: Advanced, can work independently
9-10: Expert/mastery level

RESOURCE TYPES: article, video, course, documentation, book, tool, other
EXERCISE TYPES: coding, writing, multiple_choice, project, reflection, debugging"""


CURRICULUM_GENERATION_PROMPT = ChatPromptTemplate.from_messages([
    ("system", SYSTEM_PROMPT),
    ("human", """Generate a curriculum for this learning goal:

**Goal:** {goal_title}
**Description:** {goal_description}

**Learner Context:**
- Background: {user_background}
- Learning Style: {learning_style}
- Hours/Week: {hours_per_week}
- Budget: {budget}
- Preferences: {preferences}

**Requirements:**
- Target ~{target_nodes} nodes total
- Estimated duration: {target_weeks} weeks
- Include milestones every 3-5 nodes
- Include at least 1 capstone project
- All resources must be real, verifiable URLs (or mark as suggested)
- Exercises must be specific and actionable
- Prerequisites must form a valid DAG

Return ONLY valid JSON matching the schema.""")
])


# ============================================
# Node Functions
# ============================================

def calculate_targets(state: CurriculumState) -> dict:
    """Calculate target node count and weeks based on hours/week."""
    total_hours = state.hours_per_week * 12  # 12-week default horizon
    target_nodes = max(8, min(30, total_hours // 3))  # ~3 hours per node
    target_weeks = max(4, min(24, total_hours // state.hours_per_week))
    return {"target_nodes": target_nodes, "target_weeks": target_weeks}


async def generate_curriculum(state: CurriculumState) -> CurriculumState:
    """Main LLM call to generate the curriculum graph."""
    llm = get_llm()
    parser = JsonOutputParser()

    targets = calculate_targets(state)

    chain = CURRICULUM_GENERATION_PROMPT | llm | parser

    try:
        result = await chain.ainvoke({
            "goal_title": state.goal_title,
            "goal_description": state.goal_description or "No description provided",
            "user_background": state.user_background or "No background provided",
            "learning_style": state.learning_style,
            "hours_per_week": state.hours_per_week,
            "budget": state.budget,
            "preferences": json.dumps(state.preferences),
            "target_nodes": targets["target_nodes"],
            "target_weeks": targets["target_weeks"],
        })

        # Validate and enhance the result
        validated = validate_curriculum(result, state)
        return validated

    except Exception as e:
        state.errors.append(f"Generation failed: {str(e)}")
        return state


def validate_curriculum(result: dict, state: CurriculumState) -> CurriculumState:
    """Validate and enhance the generated curriculum."""
    nodes = result.get("nodes", [])
    edges = result.get("edges", [])

    # Ensure all nodes have UUIDs
    for i, node in enumerate(nodes):
        if "id" not in node:
            node["id"] = str(uuid.uuid4())
        node["order"] = i

    # Validate DAG - check for cycles
    if has_cycle(nodes, edges):
        state.errors.append("Generated curriculum has circular dependencies")
        # Could attempt repair here

    # Add generation metadata
    state.curriculum_nodes = nodes
    state.curriculum_edges = edges
    state.generation_metadata = {
        "model": settings.DEFAULT_LLM_MODEL,
        "temperature": settings.LLM_TEMPERATURE,
        "generated_at": datetime.utcnow().isoformat(),
        "user_context": {
            "learning_style": state.learning_style,
            "hours_per_week": state.hours_per_week,
            "budget": state.budget,
        },
        "node_count": len(nodes),
        "edge_count": len(edges),
    }

    return state


def has_cycle(nodes: list[dict], edges: list[dict]) -> bool:
    """Detect cycles in the prerequisite graph using DFS."""
    node_ids = {n["id"] for n in nodes}
    adj = {nid: [] for nid in node_ids}

    for edge in edges:
        if edge.get("type") == "prerequisite":
            adj[edge["from"]].append(edge["to"])

    visited = set()
    rec_stack = set()

    def dfs(node: str) -> bool:
        visited.add(node)
        rec_stack.add(node)
        for neighbor in adj.get(node, []):
            if neighbor not in visited:
                if dfs(neighbor):
                    return True
            elif neighbor in rec_stack:
                return True
        rec_stack.remove(node)
        return False

    for node in node_ids:
        if node not in visited:
            if dfs(node):
                return True
    return False


async def enhance_with_resources(state: CurriculumState) -> CurriculumState:
    """Enhance nodes with curated resources (placeholder for RAG integration)."""
    # TODO: Integrate with knowledge base / web search for real resources
    # For now, add placeholder resources based on node type
    for node in state.curriculum_nodes:
        if not node.get("resources"):
            node["resources"] = generate_placeholder_resources(node)
        if not node.get("exercises"):
            node["exercises"] = generate_placeholder_exercises(node)
    return state


def generate_placeholder_resources(node: dict) -> list[dict]:
    """Generate placeholder resources for a node."""
    node_type = node.get("type", "concept")
    title = node.get("title", "Topic")

    base_resources = [
        {
            "id": str(uuid.uuid4()),
            "nodeId": node["id"],
            "title": f"Official docs: {title}",
            "url": "https://example.com/docs",
            "type": "documentation",
            "durationMinutes": 30,
            "difficulty": node.get("difficulty", 3),
            "isFree": True,
            "qualityScore": 0.9,
        },
        {
            "id": str(uuid.uuid4()),
            "nodeId": node["id"],
            "title": f"Video tutorial: {title}",
            "url": "https://youtube.com/watch?v=example",
            "type": "video",
            "durationMinutes": 20,
            "difficulty": node.get("difficulty", 3),
            "isFree": True,
            "qualityScore": 0.8,
        },
    ]

    if node_type in ("skill", "project"):
        base_resources.append({
            "id": str(uuid.uuid4()),
            "nodeId": node["id"],
            "title": f"Interactive exercise: {title}",
            "url": "https://example.com/exercise",
            "type": "tool",
            "durationMinutes": 60,
            "difficulty": node.get("difficulty", 3),
            "isFree": True,
            "qualityScore": 0.85,
        })

    return base_resources


def generate_placeholder_exercises(node: dict) -> list[dict]:
    """Generate placeholder exercises for a node."""
    node_type = node.get("type", "concept")
    title = node.get("title", "Topic")
    difficulty = node.get("difficulty", 3)

    if node_type == "concept":
        return [{
            "id": str(uuid.uuid4()),
            "nodeId": node["id"],
            "title": f"Explain: {title}",
            "description": f"Write a 200-word explanation of {title} in your own words.",
            "type": "writing",
            "difficulty": difficulty,
            "estimatedMinutes": 15,
            "rubric": [
                {"criterion": "Accuracy", "weight": 0.5, "description": "Correctly explains key concepts"},
                {"criterion": "Clarity", "weight": 0.3, "description": "Clear, understandable language"},
                {"criterion": "Examples", "weight": 0.2, "description": "Includes concrete examples"},
            ],
        }]

    elif node_type == "skill":
        return [{
            "id": str(uuid.uuid4()),
            "nodeId": node["id"],
            "title": f"Practice: {title}",
            "description": f"Complete a hands-on exercise demonstrating {title}.",
            "type": "coding",
            "difficulty": difficulty,
            "estimatedMinutes": 45,
            "starterCode": "// TODO: Implement here",
            "rubric": [
                {"criterion": "Functionality", "weight": 0.6, "description": "Code works correctly"},
                {"criterion": "Best Practices", "weight": 0.2, "description": "Follows conventions"},
                {"criterion": "Error Handling", "weight": 0.2, "description": "Handles edge cases"},
            ],
        }]

    elif node_type in ("milestone", "assessment"):
        return [{
            "id": str(uuid.uuid4()),
            "nodeId": node["id"],
            "title": f"Assessment: {title}",
            "description": f"Demonstrate mastery of {title} and prerequisites.",
            "type": "coding" if "code" in title.lower() else "project",
            "difficulty": difficulty,
            "estimatedMinutes": 90,
            "rubric": [
                {"criterion": "Completeness", "weight": 0.4, "description": "All requirements met"},
                {"criterion": "Quality", "weight": 0.3, "description": "Clean, maintainable solution"},
                {"criterion": "Understanding", "weight": 0.3, "description": "Shows deep comprehension"},
            ],
        }]

    elif node_type == "project":
        return [{
            "id": str(uuid.uuid4()),
            "nodeId": node["id"],
            "title": f"Capstone Project: {title}",
            "description": f"Build a complete project applying {title} and related skills.",
            "type": "project",
            "difficulty": difficulty,
            "estimatedMinutes": 240,
            "rubric": [
                {"criterion": "Scope", "weight": 0.3, "description": "Meets all project requirements"},
                {"criterion": "Architecture", "weight": 0.25, "description": "Well-structured, scalable"},
                {"criterion": "Code Quality", "weight": 0.25, "description": "Clean, tested, documented"},
                {"criterion": "Innovation", "weight": 0.2, "description": "Goes beyond minimum viable"},
            ],
        }]

    return []


# ============================================
# Graph Construction
# ============================================

def build_curriculum_graph() -> StateGraph:
    """Build the LangGraph for curriculum generation."""
    workflow = StateGraph(CurriculumState)

    workflow.add_node("calculate_targets", calculate_targets)
    workflow.add_node("generate_curriculum", generate_curriculum)
    workflow.add_node("enhance_resources", enhance_with_resources)

    workflow.set_entry_point("calculate_targets")
    workflow.add_edge("calculate_targets", "generate_curriculum")
    workflow.add_edge("generate_curriculum", "enhance_resources")
    workflow.add_edge("enhance_resources", END)

    return workflow.compile()


# ============================================
# Public Interface
# ============================================

_curriculum_graph = None


def get_curriculum_graph():
    """Get or create the compiled curriculum graph."""
    global _curriculum_graph
    if _curriculum_graph is None:
        _curriculum_graph = build_curriculum_graph()
    return _curriculum_graph


async def generate_curriculum_graph(
    goal_title: str,
    goal_description: str | None = None,
    user_background: str | None = None,
    learning_style: Literal["visual", "hands_on", "reading", "mixed"] = "mixed",
    hours_per_week: int = 10,
    budget: Literal["free", "low", "medium", "unlimited"] = "free",
    preferences: dict | None = None,
) -> CurriculumState:
    """
    Generate a personalized curriculum graph.

    This is the main entry point called from the API route.
    """
    graph = get_curriculum_graph()

    initial_state = CurriculumState(
        goal_title=goal_title,
        goal_description=goal_description,
        user_background=user_background,
        learning_style=learning_style,
        hours_per_week=hours_per_week,
        budget=budget,
        preferences=preferences or {},
    )

    result = await graph.ainvoke(initial_state)
    return CurriculumState(**result)