# FastAPI Server, Environment & Deployment Reference

## Running the HDRS Backend Locally

```powershell
# From the HDRS repository root
.venv\Scripts\python.exe -m uvicorn backend.app:app --host 0.0.0.0 --port 8000 --reload
```

- **Swagger UI:** `http://127.0.0.1:8000/docs`
- **Health:** `GET /health` and `GET /api/v1/health/ready`
- **Capabilities:** `GET /api/v1/engines`
- **Recognize:** `POST /api/v1/recognize` (multipart form-data)
- **History:** `GET /api/v1/history?q=...`, `PATCH /api/v1/history/{id}`, `DELETE /api/v1/history/{id}`
- **Export:** `POST /api/v1/export/{pdf|docx|txt|md|json}`

## Fast Startup with Offline Caching

After the first download of `microsoft/trocr-base-handwritten`, Hugging Face performs hub update checks on every server boot. Set:

```env
HF_HUB_OFFLINE=1
```

in `.env` (or environment variables) to load cached weights in under ~1.5 seconds.

## Vision LLM Configuration (Optional)

To enable `--engine vision_llm`:
- **Gemini:** set `GEMINI_API_KEY=<YOUR_API_KEY>` (defaults to `gemini-2.5-flash`, override via `GEMINI_VISION_MODEL`).
- **OpenAI-compatible:** set `OPENAI_API_KEY=<YOUR_API_KEY>` (defaults to `gpt-4o-mini`, override via `OPENAI_VISION_MODEL` or `OPENAI_BASE_URL`).

Never hardcode API keys inside scripts or commit `.env` files to Git.

## Docker Compose Stack

```bash
docker compose up --build
```

Launches FastAPI (`:8000`) connected to PostgreSQL 16 (`:5432`) with persistent Hugging Face weight cache and health checks.
