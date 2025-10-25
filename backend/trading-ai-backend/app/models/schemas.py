from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
from enum import Enum


class SignalType(str, Enum):
    BUY = "buy"
    SELL = "sell"
    HOLD = "hold"
    EXIT = "exit"


class OrderFlowType(str, Enum):
    BID_PRESSURE = "bid_pressure"
    ASK_PRESSURE = "ask_pressure"
    BALANCED = "balanced"
    ABSORPTION = "absorption"
    EXHAUSTION = "exhaustion"


class TradeStatus(str, Enum):
    PENDING = "pending"
    ACTIVE = "active"
    CLOSED = "closed"
    CANCELLED = "cancelled"


class UserCreate(BaseModel):
    username: str
    email: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str


class ImageAnalysisRequest(BaseModel):
    image_data: str  # base64 encoded
    session_id: Optional[str] = None
    user_id: str
    instrument: Optional[str] = None


class OCRResult(BaseModel):
    text: str
    confidence: float
    bounding_boxes: List[Dict[str, Any]]
    extracted_numbers: List[float]
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class OrderFlowAnalysis(BaseModel):
    flow_type: OrderFlowType
    bid_volume: float
    ask_volume: float
    delta: float
    cumulative_delta: float
    absorption_detected: bool
    exhaustion_detected: bool
    confidence: float
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class MarketContext(BaseModel):
    price: float
    volume: float
    volatility: float
    trend: str
    support_levels: List[float]
    resistance_levels: List[float]
    liquidity_zones: List[Dict[str, Any]]


class TradingSignal(BaseModel):
    signal_type: SignalType
    entry_price: Optional[float] = None
    stop_loss: Optional[float] = None
    take_profit: Optional[float] = None
    confidence: float
    reasoning: str
    risk_reward_ratio: Optional[float] = None
    position_size: Optional[float] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class AgentDecision(BaseModel):
    action: str
    reasoning: str
    confidence: float
    context_used: List[str]
    similar_trades: List[Dict[str, Any]]
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class TradeExecution(BaseModel):
    trade_id: str
    signal: TradingSignal
    status: TradeStatus
    entry_time: Optional[datetime] = None
    exit_time: Optional[datetime] = None
    pnl: Optional[float] = None
    execution_mode: str  # "paper" or "live"


class AnalysisResponse(BaseModel):
    analysis_id: str
    ocr_result: OCRResult
    order_flow: OrderFlowAnalysis
    market_context: MarketContext
    signal: TradingSignal
    agent_decision: AgentDecision
    execution: Optional[TradeExecution] = None
    processing_time: float
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class SessionStats(BaseModel):
    session_id: str
    total_analyses: int
    total_signals: int
    win_rate: float
    total_pnl: float
    active_trades: int
    avg_confidence: float
    start_time: datetime
    last_activity: datetime


class DashboardData(BaseModel):
    active_sessions: int
    total_analyses_today: int
    total_signals_today: int
    system_health: Dict[str, Any]
    recent_signals: List[TradingSignal]
    performance_metrics: Dict[str, Any]
