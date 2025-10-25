import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { tradesAPI } from '../services/api'
import { TradeExecution, TradeStatus } from '../types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { TrendingUp, Activity, BarChart3, LogOut, Camera, AlertCircle, TrendingDown } from 'lucide-react'

interface TradesProps {
  token: string
  onLogout: () => void
}

export default function Trades({ onLogout }: TradesProps) {
  const [activeTrades, setActiveTrades] = useState<TradeExecution[]>([])
  const [tradeHistory, setTradeHistory] = useState<TradeExecution[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [closingTradeId, setClosingTradeId] = useState<string | null>(null)
  const [exitPrice, setExitPrice] = useState<{ [key: string]: string }>({})

  useEffect(() => {
    loadTrades()
    const interval = setInterval(loadTrades, 5000)
    return () => clearInterval(interval)
  }, [])

  const loadTrades = async () => {
    try {
      const [activeResponse, historyResponse] = await Promise.all([
        tradesAPI.getActiveTrades(),
        tradesAPI.getTradeHistory(50)
      ])
      setActiveTrades(activeResponse.data.trades)
      setTradeHistory(historyResponse.data.trades)
      setError('')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load trades')
    } finally {
      setLoading(false)
    }
  }

  const handleCloseTrade = async (tradeId: string) => {
    const price = parseFloat(exitPrice[tradeId])
    if (!price || price <= 0) {
      setError('Please enter a valid exit price')
      return
    }

    setClosingTradeId(tradeId)
    setError('')

    try {
      await tradesAPI.closeTrade(tradeId, price)
      await loadTrades()
      setExitPrice({ ...exitPrice, [tradeId]: '' })
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to close trade')
    } finally {
      setClosingTradeId(null)
    }
  }

  const getStatusBadgeVariant = (status: TradeStatus): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case TradeStatus.ACTIVE:
        return 'default'
      case TradeStatus.CLOSED:
        return 'secondary'
      case TradeStatus.CANCELLED:
        return 'destructive'
      default:
        return 'outline'
    }
  }


  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="text-white text-xl">Loading trades...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-900">
      <nav className="bg-slate-800 border-b border-slate-700">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <TrendingUp className="h-8 w-8 text-blue-500 mr-3" />
              <span className="text-white text-xl font-bold">Trading AI v2.5</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link to="/dashboard">
                <Button variant="ghost" className="text-white">
                  <Activity className="mr-2 h-4 w-4" />
                  Dashboard
                </Button>
              </Link>
              <Link to="/analysis">
                <Button variant="ghost" className="text-white">
                  <Camera className="mr-2 h-4 w-4" />
                  Analysis
                </Button>
              </Link>
              <Link to="/trades">
                <Button variant="ghost" className="text-white">
                  <BarChart3 className="mr-2 h-4 w-4" />
                  Trades
                </Button>
              </Link>
              <Button variant="ghost" className="text-white" onClick={onLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {error && (
          <Alert variant="destructive" className="mb-6">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Card className="bg-slate-800 border-slate-700 mb-6">
          <CardHeader>
            <CardTitle className="text-white">Active Trades</CardTitle>
            <CardDescription className="text-slate-400">
              Currently open positions ({activeTrades.length})
            </CardDescription>
          </CardHeader>
          <CardContent>
            {activeTrades.length > 0 ? (
              <div className="space-y-4">
                {activeTrades.map((trade) => (
                  <div key={trade.trade_id} className="bg-slate-700 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center space-x-3">
                        <Badge variant={getStatusBadgeVariant(trade.status)}>
                          {trade.status}
                        </Badge>
                        <Badge variant={trade.signal.signal_type === 'buy' ? 'default' : 'destructive'}>
                          {trade.signal.signal_type.toUpperCase()}
                        </Badge>
                        <span className="text-white font-medium">
                          Entry: ${trade.signal.entry_price?.toFixed(2)}
                        </span>
                      </div>
                      <div className="text-right">
                        <div className="text-white font-bold">
                          {(trade.signal.confidence * 100).toFixed(0)}%
                        </div>
                        <div className="text-xs text-slate-400">Confidence</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 mb-4">
                      <div>
                        <div className="text-xs text-slate-400">Stop Loss</div>
                        <div className="text-sm text-red-500 font-bold">
                          ${trade.signal.stop_loss?.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">Take Profit</div>
                        <div className="text-sm text-green-500 font-bold">
                          ${trade.signal.take_profit?.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">R:R Ratio</div>
                        <div className="text-sm text-white font-bold">
                          {trade.signal.risk_reward_ratio?.toFixed(2)}
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-800 p-3 rounded mb-4">
                      <div className="text-xs text-slate-400 mb-1">Reasoning</div>
                      <p className="text-sm text-white">{trade.signal.reasoning}</p>
                    </div>

                    <div className="flex items-center space-x-2">
                      <Input
                        type="number"
                        step="0.01"
                        placeholder="Exit price"
                        value={exitPrice[trade.trade_id] || ''}
                        onChange={(e) => setExitPrice({ ...exitPrice, [trade.trade_id]: e.target.value })}
                        className="bg-slate-600 border-slate-500 text-white"
                      />
                      <Button
                        onClick={() => handleCloseTrade(trade.trade_id)}
                        disabled={closingTradeId === trade.trade_id}
                        variant="destructive"
                      >
                        {closingTradeId === trade.trade_id ? 'Closing...' : 'Close Trade'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-slate-400 py-8">
                No active trades. Analyze charts to generate trading signals.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-slate-800 border-slate-700">
          <CardHeader>
            <CardTitle className="text-white">Trade History</CardTitle>
            <CardDescription className="text-slate-400">
              Closed positions ({tradeHistory.length})
            </CardDescription>
          </CardHeader>
          <CardContent>
            {tradeHistory.length > 0 ? (
              <div className="space-y-4">
                {tradeHistory.map((trade) => (
                  <div key={trade.trade_id} className="bg-slate-700 rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex items-center space-x-3">
                        <Badge variant={getStatusBadgeVariant(trade.status)}>
                          {trade.status}
                        </Badge>
                        <Badge variant={trade.signal.signal_type === 'buy' ? 'default' : 'destructive'}>
                          {trade.signal.signal_type.toUpperCase()}
                        </Badge>
                        <span className="text-white font-medium">
                          Entry: ${trade.signal.entry_price?.toFixed(2)}
                        </span>
                      </div>
                      {trade.pnl !== undefined && (
                        <div className="text-right">
                          <div className={`text-lg font-bold flex items-center ${trade.pnl >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {trade.pnl >= 0 ? <TrendingUp className="h-4 w-4 mr-1" /> : <TrendingDown className="h-4 w-4 mr-1" />}
                            ${Math.abs(trade.pnl).toFixed(2)}
                          </div>
                          <div className="text-xs text-slate-400">P&L</div>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-4 mb-3">
                      <div>
                        <div className="text-xs text-slate-400">Entry Time</div>
                        <div className="text-xs text-white">
                          {trade.entry_time ? new Date(trade.entry_time).toLocaleString() : 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">Exit Time</div>
                        <div className="text-xs text-white">
                          {trade.exit_time ? new Date(trade.exit_time).toLocaleString() : 'N/A'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">Mode</div>
                        <div className="text-xs text-white capitalize">{trade.execution_mode}</div>
                      </div>
                      <div>
                        <div className="text-xs text-slate-400">Confidence</div>
                        <div className="text-xs text-white">{(trade.signal.confidence * 100).toFixed(0)}%</div>
                      </div>
                    </div>

                    <div className="bg-slate-800 p-2 rounded">
                      <p className="text-xs text-slate-300">{trade.signal.reasoning}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-slate-400 py-8">
                No trade history yet. Start trading to see your history.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
