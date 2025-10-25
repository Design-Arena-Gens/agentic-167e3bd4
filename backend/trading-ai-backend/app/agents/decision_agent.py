from typing import Dict, Any, List, Optional
from datetime import datetime
import json
from app.models.schemas import (
    SignalType, OrderFlowType, TradingSignal, AgentDecision, 
    OrderFlowAnalysis, MarketContext
)
from app.memory.vector_store import vector_memory


class TradingDecisionAgent:
    """Multi-agent decision system with memory and reasoning"""
    
    def __init__(self):
        self.decision_history: List[Dict[str, Any]] = []
        
    def analyze_order_flow(self, ocr_data: Dict[str, Any]) -> OrderFlowAnalysis:
        """Analyze order flow from OCR extracted data"""
        numbers = ocr_data.get('extracted_numbers', [])
        
        bid_volume = sum(n for n in numbers[::2]) if len(numbers) > 0 else 0
        ask_volume = sum(n for n in numbers[1::2]) if len(numbers) > 1 else 0
        
        delta = bid_volume - ask_volume
        cumulative_delta = delta  # Simplified
        
        if abs(delta) < 0.1 * max(bid_volume, ask_volume, 1):
            flow_type = OrderFlowType.BALANCED
        elif delta > 0:
            flow_type = OrderFlowType.BID_PRESSURE
        else:
            flow_type = OrderFlowType.ASK_PRESSURE
        
        absorption_detected = abs(delta) > 2 * max(bid_volume, ask_volume, 1) * 0.3
        exhaustion_detected = bid_volume < 0.2 * ask_volume or ask_volume < 0.2 * bid_volume
        
        confidence = min(ocr_data.get('confidence', 0.5) * 1.2, 1.0)
        
        return OrderFlowAnalysis(
            flow_type=flow_type,
            bid_volume=bid_volume,
            ask_volume=ask_volume,
            delta=delta,
            cumulative_delta=cumulative_delta,
            absorption_detected=absorption_detected,
            exhaustion_detected=exhaustion_detected,
            confidence=confidence
        )
    
    def extract_market_context(self, ocr_data: Dict[str, Any]) -> MarketContext:
        """Extract market context from OCR data"""
        numbers = ocr_data.get('extracted_numbers', [])
        
        price = numbers[0] if numbers else 0.0
        volume = sum(numbers[1:5]) if len(numbers) > 1 else 0.0
        
        volatility = np.std(numbers) if len(numbers) > 2 else 0.0
        
        if len(numbers) >= 3:
            recent_prices = numbers[:3]
            if recent_prices[0] > recent_prices[-1]:
                trend = "uptrend"
            elif recent_prices[0] < recent_prices[-1]:
                trend = "downtrend"
            else:
                trend = "sideways"
        else:
            trend = "unknown"
        
        support_levels = [price * 0.98, price * 0.95] if price > 0 else []
        resistance_levels = [price * 1.02, price * 1.05] if price > 0 else []
        
        liquidity_zones = [
            {"price": price * 0.99, "volume": volume * 0.3, "type": "support"},
            {"price": price * 1.01, "volume": volume * 0.3, "type": "resistance"}
        ]
        
        return MarketContext(
            price=price,
            volume=volume,
            volatility=volatility,
            trend=trend,
            support_levels=support_levels,
            resistance_levels=resistance_levels,
            liquidity_zones=liquidity_zones
        )
    
    def search_similar_trades(self, current_context: Dict[str, Any]) -> List[Dict[str, Any]]:
        """Search for similar historical trades using vector memory"""
        embedding = vector_memory.create_embedding(current_context)
        
        similar_trades = vector_memory.search_similar(embedding, k=5)
        
        return similar_trades
    
    def generate_signal(
        self, 
        order_flow: OrderFlowAnalysis, 
        market_context: MarketContext,
        similar_trades: List[Dict[str, Any]]
    ) -> TradingSignal:
        """Generate trading signal based on analysis"""
        
        reasoning_parts = []
        
        if order_flow.flow_type == OrderFlowType.BID_PRESSURE:
            signal_type = SignalType.BUY
            reasoning_parts.append("Strong bid pressure detected")
        elif order_flow.flow_type == OrderFlowType.ASK_PRESSURE:
            signal_type = SignalType.SELL
            reasoning_parts.append("Strong ask pressure detected")
        elif order_flow.absorption_detected:
            signal_type = SignalType.BUY if order_flow.delta > 0 else SignalType.SELL
            reasoning_parts.append("Absorption pattern detected")
        elif order_flow.exhaustion_detected:
            signal_type = SignalType.EXIT
            reasoning_parts.append("Exhaustion pattern detected")
        else:
            signal_type = SignalType.HOLD
            reasoning_parts.append("Balanced order flow, no clear signal")
        
        if market_context.trend == "uptrend" and signal_type == SignalType.BUY:
            reasoning_parts.append("Aligned with uptrend")
        elif market_context.trend == "downtrend" and signal_type == SignalType.SELL:
            reasoning_parts.append("Aligned with downtrend")
        
        if similar_trades:
            winning_trades = [t for t in similar_trades if t.get('pnl', 0) > 0]
            win_rate = len(winning_trades) / len(similar_trades)
            reasoning_parts.append(f"Similar trades win rate: {win_rate:.1%}")
        
        base_confidence = order_flow.confidence
        if similar_trades and len(similar_trades) >= 3:
            historical_confidence = sum(t.get('similarity_score', 0) for t in similar_trades) / len(similar_trades)
            confidence = (base_confidence + historical_confidence) / 2
        else:
            confidence = base_confidence * 0.8  # Reduce confidence if no historical data
        
        price = market_context.price
        if signal_type == SignalType.BUY:
            entry_price = price
            stop_loss = price * 0.98  # 2% stop loss
            take_profit = price * 1.04  # 4% take profit
            risk_reward_ratio = 2.0
        elif signal_type == SignalType.SELL:
            entry_price = price
            stop_loss = price * 1.02
            take_profit = price * 0.96
            risk_reward_ratio = 2.0
        else:
            entry_price = None
            stop_loss = None
            take_profit = None
            risk_reward_ratio = None
        
        position_size = 1.0 if signal_type in [SignalType.BUY, SignalType.SELL] else None
        
        reasoning = "; ".join(reasoning_parts)
        
        return TradingSignal(
            signal_type=signal_type,
            entry_price=entry_price,
            stop_loss=stop_loss,
            take_profit=take_profit,
            confidence=confidence,
            reasoning=reasoning,
            risk_reward_ratio=risk_reward_ratio,
            position_size=position_size
        )
    
    def make_decision(
        self,
        ocr_data: Dict[str, Any],
        session_id: str,
        instrument: Optional[str] = None
    ) -> tuple[OrderFlowAnalysis, MarketContext, TradingSignal, AgentDecision]:
        """Make complete trading decision"""
        
        order_flow = self.analyze_order_flow(ocr_data)
        
        market_context = self.extract_market_context(ocr_data)
        
        search_context = {
            "flow_type": order_flow.flow_type.value,
            "trend": market_context.trend,
            "instrument": instrument,
            "delta": order_flow.delta,
            "volatility": market_context.volatility
        }
        
        similar_trades = self.search_similar_trades(search_context)
        
        signal = self.generate_signal(order_flow, market_context, similar_trades)
        
        context_used = [
            f"Order flow: {order_flow.flow_type.value}",
            f"Market trend: {market_context.trend}",
            f"Similar trades: {len(similar_trades)}"
        ]
        
        agent_decision = AgentDecision(
            action=signal.signal_type.value,
            reasoning=signal.reasoning,
            confidence=signal.confidence,
            context_used=context_used,
            similar_trades=similar_trades
        )
        
        memory_data = {
            "type": "decision",
            "session_id": session_id,
            "instrument": instrument,
            "signal_type": signal.signal_type.value,
            "confidence": signal.confidence,
            "order_flow": order_flow.dict(),
            "market_context": market_context.dict()
        }
        
        embedding = vector_memory.create_embedding(memory_data)
        vector_memory.add_memory(embedding, memory_data)
        
        self.decision_history.append({
            "timestamp": datetime.utcnow().isoformat(),
            "session_id": session_id,
            "decision": agent_decision.dict()
        })
        
        return order_flow, market_context, signal, agent_decision


import numpy as np

decision_agent = TradingDecisionAgent()
