# Contributing to Personal AI Tutor

Personal AI Tutor monorepo — FastAPI + Next.js curriculum generation and progress tracking.

## Setup

```bash
git clone https://github.com/WhitneyTheByteWiz/personal-ai-tutor.git
cd personal-ai-tutor
```

### API (Python)

```bash
cd apps/api
pip install -e pyproject.toml
cp .env.example .env
# Fill in .env with your values
uvicorn app.main:app --reload
```

### Web (Next.js)

```bash
cd apps/web
npm install
npm run dev
```

### Shared (TypeScript)

```bash
cd packages/shared
npm install
```

## Commit style

Use conventional commits:

```
fix(api): import Literal at module top
feat(api): add goal progress endpoint
docs(readme): add contributing section
```

## License

MIT
