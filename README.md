# Personal AI Tutor

> Your personalized AI learning companion. Generate curricula, track progress, master any skill.

## 🎯 Overview

Personal AI Tutor is an AI-powered learning platform that creates personalized curricula for any learning goal. It uses LangGraph agents to generate pedagogically-sound learning paths with prerequisites, curated resources, hands-on exercises, and milestone assessments.

## ✨ Features

- **AI Curriculum Generation** — Describe your goal, get a complete learning path with prerequisites, resources, exercises, and milestones
- **Adaptive Learning** — Curriculum adapts to your background, learning style, available time, and budget
- **Progress Tracking** — Track completion, time spent, streaks, and mastery levels
- **Resource Curation** — Real, verified learning resources (documentation, videos, courses, books)
- **Hands-on Exercises** — Coding challenges, writing prompts, projects, and assessments with rubrics
- **Multi-version Curricula** — Regenerate with feedback, compare versions, iterate on your learning path

## 🏗 Architecture

```
personal-ai-tutor/
├── apps/
│   ├── api/          # FastAPI backend (Python 3.11)
│   │   ├── app/
│   │   │   ├── agents/       # LangGraph curriculum agent
│   │   │   ├── api/routes/   # REST endpoints
│   │   │   ├── core/         # Security, config
│   │   │   └── db/           # SQLAlchemy models, sessions
│   │   └── Dockerfile
│   └── web/          # Next.js 14 frontend (React 18, TypeScript)
│       ├── src/
│       │   ├── app/          # App Router pages
│       │   ├── components/   # React components
│       │   └── lib/          # API client, types, utils
│       └── Dockerfile
├── packages/
│   └── shared/       # Shared TypeScript types (Zod schemas)
├── docker-compose.yml
└── turbo.json        # Turborepo config
```

## 🚀 Quick Start

### Prerequisites

- Node.js 20+
- Python 3.11+
- PostgreSQL 16+ with pgvector
- Redis 7+
- pnpm 9+

### Local Development

1. **Clone and install dependencies**
   ```bash
   git clone <your-repo>
   cd personal-ai-tutor
   pnpm install
   ```

2. **Configure environment**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys
   ```

3. **Start infrastructure**
   ```bash
   docker-compose up -d postgres redis
   ```

4. **Run database migrations**
   ```bash
   cd apps/api
   uv run alembic upgrade head
   ```

5. **Start development servers**
   ```bash
   # Terminal 1: API
   cd apps/api && uv run uvicorn app.main:app --reload

   # Terminal 2: Web
   cd apps/web && pnpm dev
   ```

6. **Open http://localhost:3000**

### Docker (Production-like)

```bash
docker-compose up --build
```

## 🔧 Configuration

Key environment variables:

| Variable | Description | Required |
|----------|-------------|----------|
| `OPENAI_API_KEY` | OpenAI API key for curriculum generation | Yes* |
| `ANTHROPIC_API_KEY` | Anthropic API key (alternative) | Yes* |
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `JWT_SECRET_KEY` | Secret for JWT tokens (32+ chars) | Yes |
| `REDIS_URL` | Redis connection string | Yes |

*At least one AI provider required.

## 📚 API Endpoints

### Goals
- `POST /api/v1/goals` — Create goal
- `GET /api/v1/goals` — List goals
- `GET /api/v1/goals/{id}` — Get goal
- `PATCH /api/v1/goals/{id}` — Update goal
- `DELETE /api/v1/goals/{id}` — Delete goal

### Curriculum
- `POST /api/v1/curriculum/generate` — Generate curriculum
- `GET /api/v1/curriculum/{id}` — Get curriculum
- `GET /api/v1/curriculum/goal/{goalId}/latest` — Latest curriculum for goal
- `GET /api/v1/curriculum/goal/{goalId}/versions` — All versions
- `PATCH /api/v1/curriculum/progress/{nodeId}` — Update node progress
- `GET /api/v1/curriculum/goal/{goalId}/progress` — Goal progress summary

## 🧪 Testing

```bash
# API tests
cd apps/api && uv run pytest

# Web tests
cd apps/web && pnpm test
```

## 📦 Deployment

### Vercel (Frontend) + Railway/Render (Backend)

1. Connect GitHub repo to Vercel for `apps/web`
2. Connect GitHub repo to Railway/Render for `apps/api`
3. Set environment variables in each platform
4. Deploy

### Docker (VPS)

```bash
# On server
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

## 🛠 Tech Stack

**Backend:**
- FastAPI + SQLAlchemy 2.0 + asyncpg
- LangGraph for agent orchestration
- OpenAI/Anthropic for LLM
- ChromaDB for vector storage
- PostgreSQL + pgvector
- Redis for caching/rate limiting
- Prometheus metrics

**Frontend:**
- Next.js 14 App Router + React 18
- TypeScript + Tailwind CSS
- TanStack Query for server state
- Zustand for client state
- React Hook Form + Zod validation
- Lucide icons

**Infrastructure:**
- Turborepo for monorepo management
- Docker + Docker Compose
- pnpm for package management

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Run tests and linting
5. Submit a PR

## 📄 License

MIT License - see LICENSE file for details.

---

Built with ❤️ for lifelong learners everywhere.