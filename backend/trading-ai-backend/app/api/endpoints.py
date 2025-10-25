from fastapi import APIRouter, Depends, HTTPException, status, WebSocket, WebSocketDisconnect
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from slowapi import Limiter
from slowapi.util import get_remote_address
from typing import Optional
import uuid
from datetime import datetime
import time

from app.models.schemas import (
    ImageAnalysisRequest, AnalysisResponse, UserCreate, UserLogin, Token,
    SessionStats, DashboardData, OCRResult, TradingSignal
)
from app.core.security import create_access_token, decode_token, get_password_hash, verify_password
from app.ocr.advanced_ocr import ocr_engine
from app.agents.decision_agent import decision_agent
from app.execution.trade_executor import trade_executor
from app.websocket.connection_manager import manager
from app.memory.vector_store import vector_memory

router = APIRouter()
security = HTTPBearer()
limiter = Limiter(key_func=get_remote_address)

users_db: dict = {}
sessions_db: dict = {}


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """Verify JWT token and return current user"""
    token = credentials.credentials
    payload = decode_token(token)
    
    if not payload:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials"
        )
    
    user_id = payload.get("sub")
    if not user_id or user_id not in users_db:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found"
        )
    
    return users_db[user_id]


@router.post("/auth/register", response_model=Token)
async def register(user: UserCreate):
    """Register a new user"""
    if any(u["username"] == user.username for u in users_db.values()):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already exists"
        )
    
    user_id = str(uuid.uuid4())
    users_db[user_id] = {
        "id": user_id,
        "username": user.username,
        "email": user.email,
        "hashed_password": get_password_hash(user.password),
        "created_at": datetime.utcnow().isoformat()
    }
    
    access_token = create_access_token(data={"sub": user_id})
    
    return Token(access_token=access_token, token_type="bearer")


@router.post("/auth/login", response_model=Token)
async def login(user: UserLogin):
    """Login user"""
    db_user = None
    for u in users_db.values():
        if u["username"] == user.username:
            db_user = u
            break
    
    if not db_user or not verify_password(user.password, db_user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    
    access_token = create_access_token(data={"sub": db_user["id"]})
    
    return Token(access_token=access_token, token_type="bearer")


@router.post("/analyze", response_model=AnalysisResponse)
@limiter.limit("60/minute")
async def analyze_image(
    request: ImageAnalysisRequest,
    current_user: dict = Depends(get_current_user)
):
    """Analyze trading chart image and generate signals"""
    start_time = time.time()
    
    analysis_id = str(uuid.uuid4())
    
    session_id = request.session_id or str(uuid.uuid4())
    if session_id not in sessions_db:
        sessions_db[session_id] = {
            "session_id": session_id,
            "user_id": current_user["id"],
            "start_time": datetime.utcnow().isoformat(),
            "analyses": [],
            "signals": []
        }
    
    try:
        ocr_result_dict = ocr_engine.analyze_image(request.image_data)
        
        ocr_result = OCRResult(
            text=ocr_result_dict["text"],
            confidence=ocr_result_dict["confidence"],
            bounding_boxes=ocr_result_dict["bounding_boxes"],
            extracted_numbers=ocr_result_dict["extracted_numbers"]
        )
        
        order_flow, market_context, signal, agent_decision = decision_agent.make_decision(
            ocr_result_dict,
            session_id,
            request.instrument
        )
        
        execution = None
        if signal.confidence >= 0.75 and signal.signal_type.value in ["buy", "sell"]:
            execution = trade_executor.execute_signal(
                signal,
                mode="paper",
                user_id=current_user["id"],
                session_id=session_id
            )
            
            await manager.send_trade_update(
                current_user["id"],
                execution.dict()
            )
        
        processing_time = time.time() - start_time
        
        response = AnalysisResponse(
            analysis_id=analysis_id,
            ocr_result=ocr_result,
            order_flow=order_flow,
            market_context=market_context,
            signal=signal,
            agent_decision=agent_decision,
            execution=execution,
            processing_time=processing_time
        )
        
        sessions_db[session_id]["analyses"].append(analysis_id)
        sessions_db[session_id]["signals"].append(signal.dict())
        sessions_db[session_id]["last_activity"] = datetime.utcnow().isoformat()
        
        await manager.send_analysis_complete(
            current_user["id"],
            response.dict()
        )
        
        return response
        
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Analysis failed: {str(e)}"
        )


@router.get("/sessions/{session_id}", response_model=SessionStats)
async def get_session_stats(
    session_id: str,
    current_user: dict = Depends(get_current_user)
):
    """Get statistics for a specific session"""
    if session_id not in sessions_db:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Session not found"
        )
    
    session = sessions_db[session_id]
    
    if session["user_id"] != current_user["id"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied"
        )
    
    signals = session["signals"]
    buy_signals = [s for s in signals if s["signal_type"] == "buy"]
    sell_signals = [s for s in signals if s["signal_type"] == "sell"]
    
    metrics = trade_executor.get_performance_metrics()
    
    avg_confidence = sum(s["confidence"] for s in signals) / len(signals) if signals else 0.0
    
    return SessionStats(
        session_id=session_id,
        total_analyses=len(session["analyses"]),
        total_signals=len(signals),
        win_rate=metrics["win_rate"],
        total_pnl=metrics["total_pnl"],
        active_trades=metrics["active_trades"],
        avg_confidence=avg_confidence,
        start_time=datetime.fromisoformat(session["start_time"]),
        last_activity=datetime.fromisoformat(session.get("last_activity", session["start_time"]))
    )


@router.get("/dashboard", response_model=DashboardData)
async def get_dashboard_data(current_user: dict = Depends(get_current_user)):
    """Get dashboard data for current user"""
    
    user_sessions = [s for s in sessions_db.values() if s["user_id"] == current_user["id"]]
    
    today = datetime.utcnow().date()
    total_analyses_today = 0
    total_signals_today = 0
    
    for session in user_sessions:
        session_date = datetime.fromisoformat(session["start_time"]).date()
        if session_date == today:
            total_analyses_today += len(session["analyses"])
            total_signals_today += len(session["signals"])
    
    recent_signals = []
    for session in user_sessions[-5:]:  # Last 5 sessions
        for signal_dict in session["signals"][-3:]:  # Last 3 signals per session
            recent_signals.append(TradingSignal(**signal_dict))
    
    performance_metrics = trade_executor.get_performance_metrics()
    
    system_health = {
        "ocr_engine": "healthy",
        "decision_agent": "healthy",
        "trade_executor": "healthy",
        "vector_memory": "healthy",
        "memory_entries": len(vector_memory.metadata_store)
    }
    
    return DashboardData(
        active_sessions=len(user_sessions),
        total_analyses_today=total_analyses_today,
        total_signals_today=total_signals_today,
        system_health=system_health,
        recent_signals=recent_signals[-10:],  # Last 10 signals
        performance_metrics=performance_metrics
    )


@router.get("/trades/active")
async def get_active_trades(current_user: dict = Depends(get_current_user)):
    """Get all active trades"""
    trades = trade_executor.get_active_trades()
    return {"trades": [t.dict() for t in trades]}


@router.get("/trades/history")
async def get_trade_history(
    limit: int = 50,
    current_user: dict = Depends(get_current_user)
):
    """Get trade history"""
    trades = trade_executor.get_trade_history(limit)
    return {"trades": [t.dict() for t in trades]}


@router.post("/trades/{trade_id}/close")
async def close_trade(
    trade_id: str,
    exit_price: float,
    current_user: dict = Depends(get_current_user)
):
    """Manually close a trade"""
    trade = trade_executor.close_trade(trade_id, exit_price)
    
    if not trade:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Trade not found"
        )
    
    await manager.send_trade_update(
        current_user["id"],
        trade.dict()
    )
    
    return {"trade": trade.dict()}


@router.get("/memory/similar")
async def search_similar_memories(
    query: str,
    k: int = 5,
    current_user: dict = Depends(get_current_user)
):
    """Search for similar memories"""
    query_data = {"query": query, "user_id": current_user["id"]}
    embedding = vector_memory.create_embedding(query_data)
    
    results = vector_memory.search_similar(embedding, k)
    
    return {"results": results}


@router.websocket("/ws/{user_id}")
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    """WebSocket endpoint for real-time updates"""
    await manager.connect(websocket, user_id)
    
    try:
        while True:
            data = await websocket.receive_text()
            await websocket.send_text(f"pong: {data}")
    except WebSocketDisconnect:
        manager.disconnect(websocket, user_id)


@router.get("/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy",
        "timestamp": datetime.utcnow().isoformat(),
        "version": "2.5.0"
    }
