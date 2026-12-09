import React, { useState } from 'react';
import { UserPortfolio, TradeOrder, TokenProfile } from '../types/token';
import { TRADING_PAIRS, SUPPORTED_TOKENS } from '../data/tokens';
import { 
  Wallet, ArrowUpRight, ArrowDownRight, TrendingUp, Sparkles, RefreshCw, 
  Gift, Activity, Clock, Layers, ShieldCheck, ExternalLink, Download, FileSpreadsheet, CheckCircle2 
} from 'lucide-react';
import { PortfolioPnlChartRecharts } from './PortfolioPnlChartRecharts';

interface MainDashboardProps {
  portfolio: UserPortfolio;
  currentBlock: number;
  tradeHistory: TradeOrder[];
  onOpenTrading: () => void;
  onOpenWallet: () => void;
  onOpenRewards: () => void;
  onSelectToken: (token: TokenProfile) => void;
}

export const MainDashboard: React.FC<MainDashboardProps> = ({
  portfolio,
  currentBlock,
  tradeHistory,
  onOpenTrading,
  onOpenWallet,
  onOpenRewards,
  onSelectToken
}) => {
  const [exportedSuccess, setExportedSuccess] = useState(false);
  const [exportedFilename, setExportedFilename] = useState('');

  const ethPrice = 3142.5;
  const ctPrice = 2.48;
  const totalEthValUsd = portfolio.demoEthBalance * ethPrice;
  const totalCtValUsd = portfolio.demoCtBalance * ctPrice;
  const totalUsdtValUsd = portfolio.demoUsdtBalance;

  // Complete Asset Holdings breakdown
  const assetHoldings = [
    {
      symbol: 'ETH',
      name: 'Ethereum (Native)',
      balance: portfolio.demoEthBalance,
      priceUsd: ethPrice,
      valueUsd: totalEthValUsd,
      assetClass: 'Native Gas / Layer 1'
    },
    {
      symbol: 'CT',
      name: 'CoreToken (Native Ecosystem)',
      balance: portfolio.demoCtBalance,
      priceUsd: ctPrice,
      valueUsd: totalCtValUsd,
      assetClass: 'Ecosystem Utility / ERC-20'
    },
    {
      symbol: 'USDT',
      name: 'Tether USD',
      balance: portfolio.demoUsdtBalance,
      priceUsd: 1.0,
      valueUsd: totalUsdtValUsd,
      assetClass: 'Stablecoin'
    },
    ...Object.entries(portfolio.otherTokenBalances || {}).map(([symbol, balance]) => {
      const tokenInfo = SUPPORTED_TOKENS[symbol];
      const price = tokenInfo?.currentPriceUsd || (symbol === 'UNI' ? 11.20 : symbol === 'LINK' ? 18.50 : symbol === 'PEPE' ? 0.000012 : symbol === 'AAVE' ? 164.00 : 1.0);
      return {
        symbol,
        name: tokenInfo?.name || symbol,
        balance,
        priceUsd: price,
        valueUsd: balance * price,
        assetClass: tokenInfo?.standard || 'ERC-20 DeFi Token'
      };
    })
  ];

  const totalPortfolioUsd = assetHoldings.reduce((sum, a) => sum + a.valueUsd, 0);

  // Export current portfolio and trade records as CSV for tax and accounting
  const handleExportCsv = () => {
    const timestampIso = new Date().toISOString();
    const timestampLocal = new Date().toLocaleString();
    const dateFormatted = timestampIso.slice(0, 10);
    const filename = `etherpulse_portfolio_tax_report_${dateFormatted}.csv`;

    // 1. Metadata & Header Comments
    let csv = '';
    csv += '# ====================================================================\n';
    csv += '# ETHERPULSE DEFI PORTFOLIO & TAX RECORD EXPORT\n';
    csv += '# Platform: EtherPulse Crypto Trading & CoreToken (CT) Ecosystem\n';
    csv += `# Export Timestamp (UTC): ${timestampIso}\n`;
    csv += `# Export Timestamp (Local): ${timestampLocal}\n`;
    csv += `# Ethereum Snapshot Block: #${currentBlock.toLocaleString()}\n`;
    csv += `# Total Estimated Portfolio Valuation: $${totalPortfolioUsd.toFixed(2)} USD\n`;
    csv += `# Total Realized PnL: $${portfolio.realizedPnlUsd.toFixed(2)} USD (${portfolio.realizedPnlPercent >= 0 ? '+' : ''}${portfolio.realizedPnlPercent}%)\n`;
    csv += `# Total Trade Count: ${portfolio.totalTradeCount}\n`;
    csv += `# Total Accumulated Volume: $${portfolio.totalVolumeUsd.toFixed(2)} USD\n`;
    csv += '# Accounting Methodology: FIFO Cost-Basis / DeFi Capital Gains Record\n';
    csv += '# Classification: Non-Custodial Decentralized Trading Terminal\n';
    csv += '# ====================================================================\n\n';

    // 2. Asset Holdings Section
    csv += '[PORTFOLIO ASSET HOLDINGS]\n';
    csv += 'Asset Symbol,Asset Name,Balance Units,Spot Price (USD),Total Valuation (USD),Allocation (%),Asset Category\n';
    
    assetHoldings.forEach((a) => {
      const allocationPct = totalPortfolioUsd > 0 ? ((a.valueUsd / totalPortfolioUsd) * 100).toFixed(2) : '0.00';
      csv += `"${a.symbol}","${a.name}",${a.balance.toFixed(4)},${a.priceUsd.toFixed(4)},${a.valueUsd.toFixed(2)},${allocationPct}%,${a.assetClass}\n`;
    });

    csv += '\n';

    // 3. Trade Ledger / Taxable Events
    csv += '[TRANSACTION & REALIZED CAPITAL GAINS LEDGER]\n';
    csv += 'Order ID,Timestamp (Unix),Date (UTC),Block Number,Trading Pair,Side,Order Type,Amount,Execution Price,Total Cost (ETH),Total Cost (USD),Fee Discount,Fee Amount,Status,Tax Event Classification,Transaction Hash\n';

    if (tradeHistory.length === 0) {
      csv += '# No executed trade transactions recorded\n';
    } else {
      tradeHistory.forEach((tx) => {
        const txDate = new Date(tx.timestamp).toISOString();
        const taxEventType = tx.side === 'BUY' ? 'Acquisition (Cost Basis Established)' : 'Disposal / Capital Event';
        const costEth = tx.totalCostEth ? tx.totalCostEth.toFixed(6) : (tx.amount * tx.price).toFixed(6);
        const costUsd = tx.totalCostUsd ? tx.totalCostUsd.toFixed(2) : ((tx.totalCostEth || tx.amount * tx.price) * ethPrice).toFixed(2);
        
        csv += `"${tx.id}",${tx.timestamp},"${txDate}",${tx.blockNumber},"${tx.pair}",${tx.side},${tx.type},${tx.amount.toFixed(4)},${tx.price.toFixed(6)},${costEth},${costUsd},"${tx.feeDiscountPercent || 25}%",${(tx.feeAmount || 0).toFixed(6)},${tx.status},"${taxEventType}","${tx.txHash || 'N/A'}"\n`;
      });
    }

    // Trigger Browser File Download
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setExportedFilename(filename);
    setExportedSuccess(true);
    setTimeout(() => {
      setExportedSuccess(false);
    }, 6000);
  };

  return (
    <div className="space-y-6">
      {/* Executive Welcome & Portfolio Summary Card */}
      <div className="bg-gradient-to-r from-slate-900 via-slate-900 to-indigo-950/40 border border-slate-800 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono text-cyan-400 font-semibold tracking-wider uppercase">
                ETHERPULSE PORTFOLIO SUMMARY
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-indigo-950 text-indigo-300 border border-indigo-500/30">
                Block #{currentBlock.toLocaleString()}
              </span>
            </div>
            <h2 className="text-3xl font-extrabold font-mono text-white tabular-nums tracking-tight">
              ${totalPortfolioUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </h2>
            <p className="text-xs text-slate-400">
              Total estimated simulated portfolio valuation across testnet assets
            </p>
          </div>

          {/* Quick Action Shortcuts */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleExportCsv}
              className="px-3.5 py-2 bg-emerald-950/70 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 hover:text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
              title="Export current portfolio assets and trade ledger as a CSV file for tax or record-keeping"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Tax CSV</span>
            </button>
            <button
              onClick={onOpenTrading}
              className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Launch Live DEX</span>
            </button>
            <button
              onClick={onOpenWallet}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 border border-slate-700 shadow-xs"
            >
              <Wallet className="w-3.5 h-3.5 text-cyan-400" />
              <span>Wallet & Faucet</span>
            </button>
            <button
              onClick={onOpenRewards}
              className="px-4 py-2 bg-indigo-950/80 hover:bg-indigo-900 text-indigo-200 text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 border border-indigo-500/30 shadow-xs"
            >
              <Gift className="w-3.5 h-3.5 text-amber-400" />
              <span>Rewards Center</span>
            </button>
          </div>
        </div>

        {/* Export Notification Banner */}
        {exportedSuccess && (
          <div className="mt-4 p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/40 text-xs font-mono text-emerald-300 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Portfolio CSV exported successfully: <strong>{exportedFilename}</strong> ({assetHoldings.length} asset classes, {tradeHistory.length} ledger transactions recorded)
              </span>
            </div>
            <button 
              onClick={() => setExportedSuccess(false)}
              className="text-slate-400 hover:text-white text-xs ml-3"
            >
              ✕
            </button>
          </div>
        )}

        {/* Assets Breakdown Bar */}
        <div className="mt-6 pt-6 border-t border-slate-800/80 grid grid-cols-1 sm:grid-cols-3 gap-4 font-mono">
          <div className="p-3.5 bg-slate-950/60 rounded-lg border border-slate-800/80">
            <div className="flex justify-between items-center text-xs text-slate-400">
              <span>Demo ETH Balance</span>
              <span className="text-emerald-400 text-[11px] font-sans font-medium">Native Gas</span>
            </div>
            <div className="text-xl font-bold text-white mt-1 tabular-nums">
              {portfolio.demoEthBalance.toFixed(4)} ETH
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              ≈ ${totalEthValUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="p-3.5 bg-slate-950/60 rounded-lg border border-slate-800/80">
            <div className="flex justify-between items-center text-xs text-slate-400">
              <span>CoreToken (CT) Balance</span>
              <span className="text-cyan-400 text-[11px] font-sans font-medium">-25% Fee Discount</span>
            </div>
            <div className="text-xl font-bold text-cyan-400 mt-1 tabular-nums">
              {portfolio.demoCtBalance.toLocaleString()} CT
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              ≈ ${totalCtValUsd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
          </div>

          <div className="p-3.5 bg-slate-950/60 rounded-lg border border-slate-800/80">
            <div className="flex justify-between items-center text-xs text-slate-400">
              <span>Demo USDT Balance</span>
              <span className="text-slate-400 text-[11px] font-sans font-medium">Stablecoin</span>
            </div>
            <div className="text-xl font-bold text-emerald-400 mt-1 tabular-nums">
              {portfolio.demoUsdtBalance.toLocaleString(undefined, { minimumFractionDigits: 2 })} USDT
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Liquidity Reserve
            </div>
          </div>
        </div>
      </div>

      {/* NEW: Recharts PnL Performance History Line Chart */}
      <PortfolioPnlChartRecharts portfolio={portfolio} />

      {/* Market Overview & Top DEX Pairs */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        <div className="p-5 border-b border-slate-800 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white">Live Market Overview & Concentrated Pairs</h3>
            <p className="text-xs text-slate-400">Real-time DEX quotes, 24h price changes, and Uniswap V3 liquidity depth</p>
          </div>
          <button
            onClick={onOpenTrading}
            className="text-xs font-mono text-indigo-400 hover:text-indigo-300 flex items-center gap-1"
          >
            <span>Trade All Pairs</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-slate-800 font-mono text-xs">
          {TRADING_PAIRS.slice(0, 3).map((pair) => (
            <div key={pair.id} className="p-5 space-y-3 hover:bg-slate-800/30 transition-colors">
              <div className="flex justify-between items-center">
                <span className="font-sans font-bold text-white text-sm">{pair.id}</span>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded ${
                    pair.priceChange24h >= 0 ? 'bg-emerald-950/60 text-emerald-400' : 'bg-rose-950/60 text-rose-400'
                  }`}
                >
                  {pair.priceChange24h >= 0 ? '+' : ''}{pair.priceChange24h}%
                </span>
              </div>

              <div className="space-y-0.5">
                <div className="text-lg font-bold text-white tabular-nums">
                  {pair.currentPrice < 0.01 ? pair.currentPrice.toFixed(6) : pair.currentPrice.toLocaleString()} {pair.id.split('/')[1]}
                </div>
                <div className="text-[11px] text-slate-400">
                  24h Vol: ${((pair.volume24hUsd || 1500000) / 1e6).toFixed(2)}M
                </div>
              </div>

              <div className="pt-2 flex justify-between items-center text-[11px]">
                <span className="text-slate-400">Pool Fee: 0.30%</span>
                <button
                  onClick={onOpenTrading}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-indigo-600 hover:text-white text-slate-300 rounded transition-colors"
                >
                  Swap Now
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 2-Column: Recent DEX Transactions & Account Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Transactions */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-400" />
              <h3 className="text-sm font-semibold text-white">Recent DEX Transactions</h3>
            </div>
            <span className="text-xs font-mono text-slate-400">{tradeHistory.length} Recorded</span>
          </div>

          <div className="divide-y divide-slate-800/60 font-mono text-xs max-h-80 overflow-y-auto">
            {tradeHistory.length === 0 ? (
              <div className="p-6 text-center text-slate-500">No trade history recorded yet.</div>
            ) : (
              tradeHistory.slice(0, 6).map((tx) => (
                <div key={tx.id} className="p-3.5 hover:bg-slate-800/30 transition-colors flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.2 rounded ${
                          tx.side === 'BUY' ? 'bg-emerald-950 text-emerald-400' : 'bg-rose-950 text-rose-400'
                        }`}
                      >
                        {tx.side}
                      </span>
                      <span className="text-white font-medium">{tx.amount.toLocaleString()} {tx.pair.split('/')[0]}</span>
                      <span className="text-slate-500 text-[10px]">@{tx.price}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 block">
                      Block #{tx.blockNumber} · {tx.txHash ? `${tx.txHash.slice(0, 8)}...` : ''}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-white font-medium block tabular-nums">
                      ${tx.totalCostUsd ? tx.totalCostUsd.toFixed(2) : (tx.amount * tx.price).toFixed(2)}
                    </span>
                    <span className="text-[10px] text-emerald-400">FILLED</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Account Activity & Ecosystem Health */}
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">Account Activity & Compliance</h3>
            </div>
            <button
              onClick={handleExportCsv}
              className="flex items-center gap-1.5 text-[11px] font-mono text-cyan-400 hover:text-cyan-300 transition-colors"
              title="Download Tax Record CSV"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Tax CSV Export</span>
            </button>
          </div>

          <div className="space-y-3 font-mono text-xs">
            <div className="flex justify-between items-center p-3 bg-slate-950/60 rounded-lg border border-slate-800">
              <span className="text-slate-400">Total Executed Trades:</span>
              <span className="text-white font-semibold tabular-nums">{portfolio.totalTradeCount} trades</span>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-950/60 rounded-lg border border-slate-800">
              <span className="text-slate-400">Accumulated Volume:</span>
              <span className="text-emerald-400 font-semibold tabular-nums">
                ${portfolio.totalVolumeUsd.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </span>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-950/60 rounded-lg border border-slate-800">
              <span className="text-slate-400">CoreToken Fee Discount:</span>
              <span className="text-cyan-400 font-semibold">-25% (Active)</span>
            </div>

            <div className="flex justify-between items-center p-3 bg-slate-950/60 rounded-lg border border-slate-800">
              <span className="text-slate-400">KYC & Wallet Status:</span>
              <span className="text-emerald-400 font-semibold">TIER 2 VERIFIED (Testnet)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
