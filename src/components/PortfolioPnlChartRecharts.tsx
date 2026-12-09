import React, { useState, useMemo } from 'react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  Tooltip, 
  CartesianGrid, 
  ReferenceLine 
} from 'recharts';
import { PnlHistoryPoint, UserPortfolio } from '../types/token';
import { getPortfolioPnlHistory } from '../data/tokens';
import { TrendingUp, TrendingDown, DollarSign, Calendar, BarChart3, ArrowUpRight } from 'lucide-react';

interface PortfolioPnlChartRechartsProps {
  portfolio: UserPortfolio;
}

type Timeframe = '24H' | '7D' | '30D' | '90D' | '1Y' | 'ALL';

export const PortfolioPnlChartRecharts: React.FC<PortfolioPnlChartRechartsProps> = ({ portfolio }) => {
  const [timeframe, setTimeframe] = useState<Timeframe>('30D');

  const data: PnlHistoryPoint[] = useMemo(() => {
    return getPortfolioPnlHistory(timeframe);
  }, [timeframe]);

  const latestPoint = data[data.length - 1] || { cumulativePnlUsd: 0, pnlPercent: 0, portfolioValueUsd: 0 };
  const initialPoint = data[0] || { cumulativePnlUsd: 0 };
  const periodChangeUsd = latestPoint.cumulativePnlUsd - initialPoint.cumulativePnlUsd;
  const isNetPositive = periodChangeUsd >= 0;

  // Key stats
  const winRate = 76.4;
  const bestTradeUsd = 385.20;
  const profitFactor = 2.45;

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
      {/* Chart Header & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-white">Cumulative PnL Performance History</h3>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-400 border border-indigo-500/30">
              RECHARTS ENGINE
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Realized & unrealized returns tracked continuously across DEX trading blocks
          </p>
        </div>

        {/* Timeframe selector */}
        <div className="flex items-center p-1 bg-slate-950 rounded-lg border border-slate-800 text-xs font-mono">
          {(['24H', '7D', '30D', '90D', '1Y', 'ALL'] as Timeframe[]).map((tf) => (
            <button
              key={tf}
              onClick={() => setTimeframe(tf)}
              className={`px-2.5 py-1 rounded transition-colors ${
                timeframe === tf
                  ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards Row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
        <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/80">
          <span className="text-slate-400 text-[11px] block">Period Net PnL</span>
          <div className="flex items-center gap-1.5 mt-1">
            {isNetPositive ? (
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
            )}
            <span className={`text-base font-bold tabular-nums ${isNetPositive ? 'text-emerald-400' : 'text-rose-400'}`}>
              {isNetPositive ? '+' : ''}${periodChangeUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>
          <span className="text-[10px] text-slate-500 mt-0.5 block">
            {isNetPositive ? '+' : ''}{latestPoint.pnlPercent}% return
          </span>
        </div>

        <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/80">
          <span className="text-slate-400 text-[11px] block">Win Rate</span>
          <span className="text-base font-bold text-white mt-1 block tabular-nums">
            {winRate}%
          </span>
          <span className="text-[10px] text-emerald-400 mt-0.5 block">
            {portfolio.totalTradeCount} trades recorded
          </span>
        </div>

        <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/80">
          <span className="text-slate-400 text-[11px] block">Profit Factor</span>
          <span className="text-base font-bold text-cyan-400 mt-1 block tabular-nums">
            {profitFactor}x
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">
            Gross gains vs losses
          </span>
        </div>

        <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800/80">
          <span className="text-slate-400 text-[11px] block">Best Closed Trade</span>
          <span className="text-base font-bold text-emerald-400 mt-1 block tabular-nums">
            +${bestTradeUsd.toFixed(2)}
          </span>
          <span className="text-[10px] text-slate-500 mt-0.5 block">
            CT/ETH Uniswap V3 Pool
          </span>
        </div>
      </div>

      {/* Recharts Area Container */}
      <div className="h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
          >
            <defs>
              <linearGradient id="pnlGradientPositive" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="pnlGradientNegative" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
              </linearGradient>
            </defs>

            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />

            <XAxis 
              dataKey="dateLabel" 
              stroke="#64748b" 
              fontSize={11} 
              tickLine={false} 
              axisLine={false} 
            />

            <YAxis 
              stroke="#64748b" 
              fontSize={11} 
              tickLine={false} 
              axisLine={false} 
              tickFormatter={(v: number) => `$${v}`}
              domain={['auto', 'auto']}
            />

            <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />

            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const pt = payload[0].payload as PnlHistoryPoint;
                  const isPos = pt.cumulativePnlUsd >= 0;
                  return (
                    <div className="bg-slate-950 border border-slate-700/80 p-3 rounded-lg shadow-xl font-mono text-xs space-y-1">
                      <div className="text-slate-400 text-[10px] border-b border-slate-800 pb-1">
                        Timeline Point: {pt.dateLabel}
                      </div>
                      <div className="flex justify-between gap-4 pt-1">
                        <span className="text-slate-400">Cumulative PnL:</span>
                        <span className={`font-bold tabular-nums ${isPos ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isPos ? '+' : ''}${pt.cumulativePnlUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4">
                        <span className="text-slate-400">Total Portfolio Value:</span>
                        <span className="text-white font-semibold tabular-nums">
                          ${pt.portfolioValueUsd.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between gap-4 text-[10px] text-slate-500 pt-0.5">
                        <span>Trades on day:</span>
                        <span className="text-slate-300">{pt.tradeCount} swaps</span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />

            <Area
              type="monotone"
              dataKey="cumulativePnlUsd"
              stroke={isNetPositive ? '#10b981' : '#f43f5e'}
              strokeWidth={2.5}
              fillOpacity={1}
              fill={isNetPositive ? 'url(#pnlGradientPositive)' : 'url(#pnlGradientNegative)'}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 pt-1 border-t border-slate-800/80">
        <span>Benchmark: Uniswap V3 concentrated liquidity performance</span>
        <span>Auto-synced with block matching engine</span>
      </div>
    </div>
  );
};
