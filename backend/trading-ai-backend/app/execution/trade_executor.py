from typing import Dict, Any, Optional
from datetime import datetime
import uuid
from app.models.schemas import (
    TradingSignal, TradeExecution, TradeStatus, SignalType
)
from app.memory.vector_store import vector_memory


class TradeExecutor:
    """Execute trades in paper or live mode"""
    
    def __init__(self):
        self.active_trades: Dict[str, TradeExecution] = {}
        self.trade_history: list[TradeExecution] = []
        
    def execute_signal(
        self, 
        signal: TradingSignal, 
        mode: str = "paper",
        user_id: str = "",
        session_id: str = ""
    ) -> TradeExecution:
        """Execute a trading signal"""
        
        trade_id = str(uuid.uuid4())
        
        execution = TradeExecution(
            trade_id=trade_id,
            signal=signal,
            status=TradeStatus.PENDING,
            execution_mode=mode
        )
        
        if signal.signal_type in [SignalType.BUY, SignalType.SELL]:
            execution.status = TradeStatus.ACTIVE
            execution.entry_time = datetime.utcnow()
            self.active_trades[trade_id] = execution
            
            memory_data = {
                "type": "trade",
                "trade_id": trade_id,
                "user_id": user_id,
                "session_id": session_id,
                "signal_type": signal.signal_type.value,
                "entry_price": signal.entry_price,
                "stop_loss": signal.stop_loss,
                "take_profit": signal.take_profit,
                "confidence": signal.confidence,
                "status": "active"
            }
            embedding = vector_memory.create_embedding(memory_data)
            vector_memory.add_memory(embedding, memory_data)
            
        elif signal.signal_type == SignalType.EXIT:
            for trade in list(self.active_trades.values()):
                self.close_trade(trade.trade_id, signal.entry_price or 0)
            execution.status = TradeStatus.CLOSED
            
        else:  # HOLD
            execution.status = TradeStatus.CANCELLED
        
        return execution
    
    def close_trade(self, trade_id: str, exit_price: float) -> Optional[TradeExecution]:
        """Close an active trade"""
        if trade_id not in self.active_trades:
            return None
        
        trade = self.active_trades[trade_id]
        trade.status = TradeStatus.CLOSED
        trade.exit_time = datetime.utcnow()
        
        if trade.signal.entry_price:
            if trade.signal.signal_type == SignalType.BUY:
                pnl = (exit_price - trade.signal.entry_price) * (trade.signal.position_size or 1.0)
            else:  # SELL
                pnl = (trade.signal.entry_price - exit_price) * (trade.signal.position_size or 1.0)
            
            trade.pnl = pnl
        
        self.trade_history.append(trade)
        del self.active_trades[trade_id]
        
        memory_data = {
            "type": "trade",
            "trade_id": trade_id,
            "signal_type": trade.signal.signal_type.value,
            "entry_price": trade.signal.entry_price,
            "exit_price": exit_price,
            "pnl": trade.pnl,
            "confidence": trade.signal.confidence,
            "status": "closed"
        }
        embedding = vector_memory.create_embedding(memory_data)
        vector_memory.add_memory(embedding, memory_data)
        
        return trade
    
    def get_active_trades(self) -> list[TradeExecution]:
        """Get all active trades"""
        return list(self.active_trades.values())
    
    def get_trade_history(self, limit: int = 50) -> list[TradeExecution]:
        """Get trade history"""
        return self.trade_history[-limit:]
    
    def get_performance_metrics(self) -> Dict[str, Any]:
        """Calculate performance metrics"""
        if not self.trade_history:
            return {
                "total_trades": 0,
                "win_rate": 0.0,
                "total_pnl": 0.0,
                "avg_pnl": 0.0,
                "best_trade": 0.0,
                "worst_trade": 0.0
            }
        
        closed_trades = [t for t in self.trade_history if t.pnl is not None]
        
        if not closed_trades:
            return {
                "total_trades": len(self.trade_history),
                "win_rate": 0.0,
                "total_pnl": 0.0,
                "avg_pnl": 0.0,
                "best_trade": 0.0,
                "worst_trade": 0.0
            }
        
        winning_trades = [t for t in closed_trades if t.pnl and t.pnl > 0]
        total_pnl = sum(t.pnl for t in closed_trades if t.pnl)
        
        return {
            "total_trades": len(closed_trades),
            "win_rate": len(winning_trades) / len(closed_trades) if closed_trades else 0.0,
            "total_pnl": total_pnl,
            "avg_pnl": total_pnl / len(closed_trades) if closed_trades else 0.0,
            "best_trade": max((t.pnl for t in closed_trades if t.pnl), default=0.0),
            "worst_trade": min((t.pnl for t in closed_trades if t.pnl), default=0.0),
            "active_trades": len(self.active_trades)
        }


trade_executor = TradeExecutor()
