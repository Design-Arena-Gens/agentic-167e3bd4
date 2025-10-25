export interface User {
  id: string
  username: string
  email: string
}

export interface Token {
  access_token: string
  token_type: string
}

export enum SignalType {
  BUY = 'buy',
  SELL = 'sell',
  HOLD = 'hold',
  EXIT = 'exit',
}

export enum OrderFlowType {
  BID_PRESSURE = 'bid_pressure',
  ASK_PRESSURE = 'ask_pressure',
  BALANCED = 'balanced',
  ABSORPTION = 'absorption',
  EXHAUSTION = 'exhaustion',
}

export enum TradeStatus {
  PENDING = 'pending',
  ACTIVE = 'active',
  CLOSED = 'closed',
  CANCELLED = 'cancelled',
}

export interface OCRResult {
  text: string
  confidence: number
  bounding_boxes: Array<{
    text: string
    bbox: number[][]
    confidence: number
  }>
  extracted_numbers: number[]
  timestamp: string
}

export interface OrderFlowAnalysis {
  flow_type: OrderFlowType
  bid_volume: number
  ask_volume: number
  delta: number
  cumulative_delta: number
  absorption_detected: boolean
  exhaustion_detected: boolean
  confidence: number
  timestamp: string
}

export interface MarketContext {
  price: number
  volume: number
  volatility: number
  trend: string
  support_levels: number[]
  resistance_levels: number[]
  liquidity_zones: Array<{
    price: number
    volume: number
    type: string
  }>
}

export interface TradingSignal {
  signal_type: SignalType
  entry_price?: number
  stop_loss?: number
  take_profit?: number
  confidence: number
  reasoning: string
  risk_reward_ratio?: number
  position_size?: number
  timestamp: string
}

export interface AgentDecision {
  action: string
  reasoning: string
  confidence: number
  context_used: string[]
  similar_trades: Array<Record<string, any>>
  timestamp: string
}

export interface TradeExecution {
  trade_id: string
  signal: TradingSignal
  status: TradeStatus
  entry_time?: string
  exit_time?: string
  pnl?: number
  execution_mode: string
}

export interface AnalysisResponse {
  analysis_id: string
  ocr_result: OCRResult
  order_flow: OrderFlowAnalysis
  market_context: MarketContext
  signal: TradingSignal
  agent_decision: AgentDecision
  execution?: TradeExecution
  processing_time: number
  timestamp: string
}

export interface SessionStats {
  session_id: string
  total_analyses: number
  total_signals: number
  win_rate: number
  total_pnl: number
  active_trades: number
  avg_confidence: number
  start_time: string
  last_activity: string
}

export interface DashboardData {
  active_sessions: number
  total_analyses_today: number
  total_signals_today: number
  system_health: Record<string, any>
  recent_signals: TradingSignal[]
  performance_metrics: Record<string, any>
}
