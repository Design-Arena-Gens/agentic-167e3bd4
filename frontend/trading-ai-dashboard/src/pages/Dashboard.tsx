import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { dashboardAPI } from '../services/api'
import { DashboardData, SignalType } from '../types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { TrendingUp, Activity, BarChart3, LogOut, Camera, DollarSign, Target, AlertCircle } from 'lucide-react'

interface DashboardProps {
  token: string
  onLogout: () => void
}

export default function Dashboard({ onLogout }: DashboardProps) {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadDashboard()
    const interval = setInterval(loadDashboard, 10000)
    return () => clearInterval(interval)
  }, [])

  const loadDashboard = async () => {
    try {
      const response = await dashboardAPI.getDashboard()
      setData(response.data)
      setError('')
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load dashboard')
    } finally {
      setLoading(false)
    }
  }

  const getSignalColor = (signalType: SignalType) => {
    switch (signalType) {
      case SignalType.BUY:
        return 'bg-green-500'
      case SignalType.SELL:
        return 'bg-red-500'
      case SignalType.EXIT:
        return 'bg-yellow-500'
      default:
        return 'bg-gray-500'
    }
  }

  const getSignalBadgeVariant = (signalType: SignalType): "default" | "secondary" | "destructive" | "outline" => {
    switch (signalType) {
      case SignalType.BUY:
        return 'default'
      case SignalType.SELL:
        return 'destructive'
      default:
        return 'secondary'
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900">
        <div className="text-white text-xl">Loading dashboard...</div>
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

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <Card className="bg-slate-800 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-white">Active Sessions</CardTitle>
              <Activity className="h-4 w-4 text-blue-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{data?.active_sessions || 0}</div>
              <p className="text-xs text-slate-400 mt-1">Currently running</p>
            </CardContent>
          </Card>

          <Card className="bg-slate-800 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-white">Analyses Today</CardTitle>
              <Camera className="h-4 w-4 text-green-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{data?.total_analyses_today || 0}</div>
              <p className="text-xs text-slate-400 mt-1">Images processed</p>
            </CardContent>
          </Card>

          <Card className="bg-slate-800 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-white">Signals Today</CardTitle>
              <Target className="h-4 w-4 text-purple-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{data?.total_signals_today || 0}</div>
              <p className="text-xs text-slate-400 mt-1">Trading signals</p>
            </CardContent>
          </Card>

          <Card className="bg-slate-800 border-slate-700">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium text-white">Total P&L</CardTitle>
              <DollarSign className="h-4 w-4 text-yellow-500" />
            </CardHeader>
            <CardContent>
              <div className={`text-2xl font-bold ${(data?.performance_metrics?.total_pnl || 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                ${(data?.performance_metrics?.total_pnl || 0).toFixed(2)}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Win rate: {((data?.performance_metrics?.win_rate || 0) * 100).toFixed(1)}%
              </p>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          <Card className="bg-slate-800 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white">Performance Metrics</CardTitle>
              <CardDescription className="text-slate-400">Trading performance overview</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Total Trades</span>
                <span className="text-white font-bold">{data?.performance_metrics?.total_trades || 0}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Win Rate</span>
                <span className="text-white font-bold">
                  {((data?.performance_metrics?.win_rate || 0) * 100).toFixed(1)}%
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Average P&L</span>
                <span className={`font-bold ${(data?.performance_metrics?.avg_pnl || 0) >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                  ${(data?.performance_metrics?.avg_pnl || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Best Trade</span>
                <span className="text-green-500 font-bold">
                  ${(data?.performance_metrics?.best_trade || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Worst Trade</span>
                <span className="text-red-500 font-bold">
                  ${(data?.performance_metrics?.worst_trade || 0).toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-300">Active Trades</span>
                <span className="text-blue-500 font-bold">{data?.performance_metrics?.active_trades || 0}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-slate-800 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white">System Health</CardTitle>
              <CardDescription className="text-slate-400">Component status</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {data?.system_health && Object.entries(data.system_health).map(([key, value]) => (
                <div key={key} className="flex justify-between items-center">
                  <span className="text-slate-300 capitalize">{key.replace(/_/g, ' ')}</span>
                  <Badge variant={value === 'healthy' ? 'default' : 'destructive'}>
                    {typeof value === 'string' ? value : JSON.stringify(value)}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <Card className="bg-slate-800 border-slate-700">
          <CardHeader>
            <CardTitle className="text-white">Recent Signals</CardTitle>
            <CardDescription className="text-slate-400">Latest trading signals generated</CardDescription>
          </CardHeader>
          <CardContent>
            {data?.recent_signals && data.recent_signals.length > 0 ? (
              <div className="space-y-4">
                {data.recent_signals.map((signal, index) => (
                  <div key={index} className="flex items-center justify-between p-4 bg-slate-700 rounded-lg">
                    <div className="flex items-center space-x-4">
                      <div className={`w-3 h-3 rounded-full ${getSignalColor(signal.signal_type)}`} />
                      <div>
                        <div className="flex items-center space-x-2">
                          <Badge variant={getSignalBadgeVariant(signal.signal_type)}>
                            {signal.signal_type.toUpperCase()}
                          </Badge>
                          <span className="text-white font-medium">
                            {signal.entry_price ? `$${signal.entry_price.toFixed(2)}` : 'N/A'}
                          </span>
                        </div>
                        <p className="text-sm text-slate-400 mt-1">{signal.reasoning}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-white font-bold">{(signal.confidence * 100).toFixed(0)}%</div>
                      <div className="text-xs text-slate-400">Confidence</div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center text-slate-400 py-8">
                No recent signals. Start analyzing charts to generate signals.
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
