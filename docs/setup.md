# Setup Guide

## Quick Local Setup

1. Create a Python 3.11+ virtual environment and install dependencies:
   ```bash
   python -m venv .venv
   # Windows: .venv\Scripts\activate
   # Linux/macOS: source .venv/bin/activate
   pip install -r requirements.txt
   ```
2. Copy `.env.example` to `.env` if you want custom database URLs, offline model caching (`HF_HUB_OFFLINE=1`), or Vision LLM keys.
3. Start the FastAPI server:
   ```bash
   python -m uvicorn backend.app:app --port 8000 --reload
   ```
4. Start the Vite frontend:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
5. Open `http://localhost:5173`.
