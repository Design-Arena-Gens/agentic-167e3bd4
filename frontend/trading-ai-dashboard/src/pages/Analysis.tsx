import { useState, useRef } from 'react'
import { Link } from 'react-router-dom'
import { analysisAPI } from '../services/api'
import { AnalysisResponse } from '../types'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { TrendingUp, Activity, BarChart3, LogOut, Camera, Upload, Loader2, AlertCircle, CheckCircle } from 'lucide-react'

interface AnalysisProps {
  token: string
  onLogout: () => void
}

export default function Analysis({ onLogout }: AnalysisProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string>('')
  const [sessionId, setSessionId] = useState<string>('')
  const [instrument, setInstrument] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<AnalysisResponse | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setSelectedFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setPreviewUrl(reader.result as string)
      }
      reader.readAsDataURL(file)
      setResult(null)
      setError('')
    }
  }

  const handleAnalyze = async () => {
    if (!selectedFile || !previewUrl) {
      setError('Please select an image first')
      return
    }

    setLoading(true)
    setError('')

    try {
      const base64Image = previewUrl.split(',')[1]
      const response = await analysisAPI.analyze(
        base64Image,
        sessionId || undefined,
        instrument || undefined
      )
      setResult(response.data)
      if (response.data.execution) {
        setError('')
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Analysis failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }


  const getSignalBadgeVariant = (signalType: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (signalType) {
      case 'buy':
        return 'default'
      case 'sell':
        return 'destructive'
      default:
        return 'secondary'
    }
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
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="bg-slate-800 border-slate-700">
            <CardHeader>
              <CardTitle className="text-white">Upload Chart Image</CardTitle>
              <CardDescription className="text-slate-400">
                Upload a trading chart screenshot for AI analysis
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="text-sm font-medium text-white">Session ID (Optional)</label>
                <Input
                  placeholder="Enter session ID to group analyses"
                  value={sessionId}
                  onChange={(e) => setSessionId(e.target.value)}
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-white">Instrument (Optional)</label>
                <Input
                  placeholder="e.g., ES, NQ, CL"
                  value={instrument}
                  onChange={(e) => setInstrument(e.target.value)}
                  className="bg-slate-700 border-slate-600 text-white"
                />
              </div>

              <div className="space-y-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full"
                  variant="outline"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Select Image
                </Button>
              </div>

              {previewUrl && (
                <div className="space-y-2">
                  <label className="text-sm font-medium text-white">Preview</label>
                  <img
                    src={previewUrl}
                    alt="Preview"
                    className="w-full rounded-lg border border-slate-600"
                  />
                </div>
              )}

              <Button
                onClick={handleAnalyze}
                disabled={!selectedFile || loading}
                className="w-full"
              >
                {loading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Camera className="mr-2 h-4 w-4" />
                    Analyze Chart
                  </>
                )}
              </Button>

              {error && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          <div className="space-y-6">
            {result && (
              <>
                <Card className="bg-slate-800 border-slate-700">
                  <CardHeader>
                    <CardTitle className="text-white flex items-center">
                      <CheckCircle className="mr-2 h-5 w-5 text-green-500" />
                      Analysis Complete
                    </CardTitle>
                    <CardDescription className="text-slate-400">
                      Processing time: {result.processing_time.toFixed(2)}s
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <h3 className="text-sm font-medium text-white mb-2">OCR Results</h3>
                      <div className="bg-slate-700 p-3 rounded-lg">
                        <p className="text-xs text-slate-300">
                          Confidence: {(result.ocr_result.confidence * 100).toFixed(1)}%
                        </p>
                        <p className="text-xs text-slate-300 mt-1">
                          Numbers extracted: {result.ocr_result.extracted_numbers.length}
                        </p>
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-medium text-white mb-2">Order Flow Analysis</h3>
                      <div className="bg-slate-700 p-3 rounded-lg space-y-2">
                        <div className="flex justify-between">
                          <span className="text-xs text-slate-300">Flow Type:</span>
                          <Badge variant="outline">{result.order_flow.flow_type}</Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-slate-300">Delta:</span>
                          <span className={`text-xs font-bold ${result.order_flow.delta >= 0 ? 'text-green-500' : 'text-red-500'}`}>
                            {result.order_flow.delta.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-slate-300">Bid Volume:</span>
                          <span className="text-xs text-white">{result.order_flow.bid_volume.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-slate-300">Ask Volume:</span>
                          <span className="text-xs text-white">{result.order_flow.ask_volume.toFixed(2)}</span>
                        </div>
                        {result.order_flow.absorption_detected && (
                          <Badge variant="destructive" className="text-xs">Absorption Detected</Badge>
                        )}
                        {result.order_flow.exhaustion_detected && (
                          <Badge variant="destructive" className="text-xs">Exhaustion Detected</Badge>
                        )}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-medium text-white mb-2">Market Context</h3>
                      <div className="bg-slate-700 p-3 rounded-lg space-y-2">
                        <div className="flex justify-between">
                          <span className="text-xs text-slate-300">Price:</span>
                          <span className="text-xs text-white font-bold">${result.market_context.price.toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-slate-300">Trend:</span>
                          <Badge variant="outline" className="text-xs">{result.market_context.trend}</Badge>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-xs text-slate-300">Volatility:</span>
                          <span className="text-xs text-white">{result.market_context.volatility.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card className="bg-slate-800 border-slate-700">
                  <CardHeader>
                    <CardTitle className="text-white">Trading Signal</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="flex items-center justify-between">
                      <Badge variant={getSignalBadgeVariant(result.signal.signal_type)} className="text-lg px-4 py-2">
                        {result.signal.signal_type.toUpperCase()}
                      </Badge>
                      <div className="text-right">
                        <div className="text-2xl font-bold text-white">
                          {(result.signal.confidence * 100).toFixed(0)}%
                        </div>
                        <div className="text-xs text-slate-400">Confidence</div>
                      </div>
                    </div>

                    {result.signal.entry_price && (
                      <div className="grid grid-cols-3 gap-4">
                        <div className="bg-slate-700 p-3 rounded-lg">
                          <div className="text-xs text-slate-400">Entry</div>
                          <div className="text-lg font-bold text-white">${result.signal.entry_price.toFixed(2)}</div>
                        </div>
                        <div className="bg-slate-700 p-3 rounded-lg">
                          <div className="text-xs text-slate-400">Stop Loss</div>
                          <div className="text-lg font-bold text-red-500">${result.signal.stop_loss?.toFixed(2)}</div>
                        </div>
                        <div className="bg-slate-700 p-3 rounded-lg">
                          <div className="text-xs text-slate-400">Take Profit</div>
                          <div className="text-lg font-bold text-green-500">${result.signal.take_profit?.toFixed(2)}</div>
                        </div>
                      </div>
                    )}

                    <div className="bg-slate-700 p-3 rounded-lg">
                      <div className="text-xs text-slate-400 mb-1">Reasoning</div>
                      <p className="text-sm text-white">{result.signal.reasoning}</p>
                    </div>

                    {result.signal.risk_reward_ratio && (
                      <div className="flex justify-between items-center">
                        <span className="text-sm text-slate-300">Risk/Reward Ratio:</span>
                        <span className="text-sm font-bold text-white">{result.signal.risk_reward_ratio.toFixed(2)}</span>
                      </div>
                    )}

                    {result.execution && (
                      <Alert className="bg-green-900 border-green-700">
                        <CheckCircle className="h-4 w-4 text-green-500" />
                        <AlertDescription className="text-green-100">
                          Trade executed in {result.execution.execution_mode} mode
                        </AlertDescription>
                      </Alert>
                    )}
                  </CardContent>
                </Card>

                <Card className="bg-slate-800 border-slate-700">
                  <CardHeader>
                    <CardTitle className="text-white">Agent Decision</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="bg-slate-700 p-3 rounded-lg">
                      <div className="text-xs text-slate-400 mb-1">Action</div>
                      <p className="text-sm text-white font-bold">{result.agent_decision.action}</p>
                    </div>

                    <div className="bg-slate-700 p-3 rounded-lg">
                      <div className="text-xs text-slate-400 mb-1">Context Used</div>
                      <div className="space-y-1">
                        {result.agent_decision.context_used.map((ctx, idx) => (
                          <p key={idx} className="text-xs text-slate-300">• {ctx}</p>
                        ))}
                      </div>
                    </div>

                    {result.agent_decision.similar_trades.length > 0 && (
                      <div className="bg-slate-700 p-3 rounded-lg">
                        <div className="text-xs text-slate-400 mb-1">Similar Historical Trades</div>
                        <p className="text-sm text-white">{result.agent_decision.similar_trades.length} similar trades found</p>
                      </div>
                    )}
                  </CardContent>
                </Card>
              </>
            )}

            {!result && !loading && (
              <Card className="bg-slate-800 border-slate-700">
                <CardContent className="py-12">
                  <div className="text-center text-slate-400">
                    <Camera className="h-16 w-16 mx-auto mb-4 opacity-50" />
                    <p>Upload and analyze a chart to see results</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
