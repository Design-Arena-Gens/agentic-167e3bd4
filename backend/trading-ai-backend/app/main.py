from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
import psycopg

from app.core.config import settings
from app.api.endpoints import router

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Institutional-grade AI Trading Assistant with advanced OCR, multi-agent decision system, and real-time order flow analysis"
)

limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# Disable CORS. Do not remove this for full-stack development.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allows all origins
    allow_credentials=True,
    allow_methods=["*"],  # Allows all methods
    allow_headers=["*"],  # Allows all headers
)

app.include_router(router, prefix=settings.API_V1_STR, tags=["api"])

@app.get("/healthz")
async def healthz():
    return {"status": "ok"}

@app.get("/")
async def root():
    return {
        "name": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "status": "operational",
        "features": [
            "Advanced OCR with EasyOCR",
            "Multi-agent decision system",
            "Vector memory with FAISS",
            "Real-time WebSocket updates",
            "JWT authentication",
            "Rate limiting",
            "Order flow analysis",
            "Trade execution engine",
            "Performance analytics"
        ]
    }
