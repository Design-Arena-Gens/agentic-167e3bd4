from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    PROJECT_NAME: str = "Trading AI Assistant v2.5"
    VERSION: str = "2.5.0"
    API_V1_STR: str = "/api/v1"
    
    SECRET_KEY: str = "your-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    
    DATABASE_URL: str = "postgresql://user:password@localhost/trading_ai"
    REDIS_URL: str = "redis://localhost:6379/0"
    
    OPENAI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    
    CELERY_BROKER_URL: str = "redis://localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://localhost:6379/2"
    
    RATE_LIMIT_PER_MINUTE: int = 60
    
    OCR_CONFIDENCE_THRESHOLD: float = 0.7
    SIGNAL_CONFIDENCE_THRESHOLD: float = 0.75
    
    MAX_CONCURRENT_ANALYSES: int = 10
    
    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()
