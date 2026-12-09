import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  TradingPair, TradeOrder, UserPortfolio, OrderType, OrderSide, OrderBookEntry, PriceAlert 
} from '../types/token';
import { TRADING_PAIRS, INITIAL_PRICE_ALERTS } from '../data/tokens';
import { 
  TrendingUp, TrendingDown, ArrowDownUp, RefreshCw, Zap, Clock, 
  CheckCircle2, XCircle, AlertCircle, Sparkles, Download, Layers, ShieldCheck, ExternalLink, Settings2,
  Bell, BellRing, Plus, Trash2, Volume2, Check, Fuel, Gauge, Flame, Activity, Info
} from 'lucide-react';

export type GasSpeedTier = 'LOW' | 'AVERAGE' | 'FAST' | 'CUSTOM';

interface LiveTradingTerminalProps {
  currentBlock: number;
  portfolio: UserPortfolio;
  onExecuteTrade: (order: Omit<TradeOrder, 'id' | 'timestamp' | 'txHash' | 'blockNumber'>) => { success: boolean; message: string };
  openOrders: TradeOrder[];
  onCancelOrder: (orderId: string) => void;
  tradeHistory: TradeOrder[];
  onOpenWalletModal: () => void;
  gasPriceGwei?: number;
}

export const LiveTradingTerminal: React.FC<LiveTradingTerminalProps> = ({
  currentBlock,
  portfolio,
  onExecuteTrade,
  openOrders,
  onCancelOrder,
  tradeHistory,
  onOpenWalletModal,
  gasPriceGwei
}) => {
  const [selectedPairId, setSelectedPairId] = useState<string>('CT/ETH');
  const [orderType, setOrderType] = useState<OrderType>('MARKET');
  const [orderSide, setOrderSide] = useState<OrderSide>('BUY');
  const [payAmount, setPayAmount] = useState<string>('');
  const [limitPrice, setLimitPrice] = useState<string>('');
  const [slippage, setSlippage] = useState<number>(0.5); // 0.5%
  const [activeBottomTab, setActiveBottomTab] = useState<'open_orders' | 'history' | 'portfolio' | 'alerts' | 'gas'>('open_orders');
  const [executionMessage, setExecutionMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Gas Price Estimator & Optimizer State
  const [selectedGasTier, setSelectedGasTier] = useState<GasSpeedTier>('AVERAGE');
  const [customGasInput, setCustomGasInput] = useState<string>('');
  const [calcGasLimit, setCalcGasLimit] = useState<number>(120000);
  const [calcTargetGwei, setCalcTargetGwei] = useState<string>('');

  // Price Alert System State
  const [alerts, setAlerts] = useState<PriceAlert[]>(INITIAL_PRICE_ALERTS);
  const [newAlertTarget, setNewAlertTarget] = useState<string>('');
  const [newAlertCondition, setNewAlertCondition] = useState<'ABOVE' | 'BELOW'>('ABOVE');
  const [newAlertNote, setNewAlertNote] = useState<string>('');
  const [alertBanner, setAlertBanner] = useState<{ id: string; message: string; pair: string; price: number } | null>(null);

  // Live EIP-1559 Gas Estimations
  const effectiveBaseGwei = gasPriceGwei || 18.4;
  const ethPriceUsd = useMemo(() => {
    return TRADING_PAIRS.find((p) => p.id === 'ETH/USDT')?.currentPrice || 3140;
  }, []);

  const gasEstimates = useMemo(() => {
    const lowGwei = Number(Math.max(8, effectiveBaseGwei * 0.85).toFixed(1));
    const avgGwei = Number(effectiveBaseGwei.toFixed(1));
    const fastGwei = Number((effectiveBaseGwei * 1.35).toFixed(1));
    const customGwei = parseFloat(customGasInput) > 0 ? parseFloat(customGasInput) : avgGwei;

    const calcSwapCost = (gwei: number, gasLimit = 120000) => {
      const eth = (gwei * gasLimit) / 1e9;
      const usd = eth * ethPriceUsd;
      return { eth, usd };
    };

    return {
      low: {
        tier: 'LOW' as const,
        title: 'Low',
        subtitle: 'Economy / Off-peak',
        gwei: lowGwei,
        baseFee: Number(Math.max(7, lowGwei - 1.0).toFixed(1)),
        priorityTip: 1.0,
        estTime: '~3 - 5 min',
        estBlocks: '15 - 25 blocks',
        cost: calcSwapCost(lowGwei),
        badge: 'Lowest Fee',
        badgeColor: 'border-blue-500/30 text-blue-400 bg-blue-950/30',
        description: 'Optimal for limit orders and non-urgent trades. Confirms when block traffic subsides.'
      },
      average: {
        tier: 'AVERAGE' as const,
        title: 'Average',
        subtitle: 'Standard / Market',
        gwei: avgGwei,
        baseFee: Number(Math.max(7, avgGwei - 1.8).toFixed(1)),
        priorityTip: 1.8,
        estTime: '~15 - 30 sec',
        estBlocks: '1 - 2 blocks',
        cost: calcSwapCost(avgGwei),
        badge: 'Recommended',
        badgeColor: 'border-emerald-500/30 text-emerald-400 bg-emerald-950/30',
        description: 'Targeted ~99% inclusion in next 1-2 blocks. Best balance of speed and gas cost.'
      },
      fast: {
        tier: 'FAST' as const,
        title: 'Fast',
        subtitle: 'Priority / Urgent',
        gwei: fastGwei,
        baseFee: Number(Math.max(7, fastGwei - 3.5).toFixed(1)),
        priorityTip: 3.5,
        estTime: '< 12 sec',
        estBlocks: 'Next Block (1 block)',
        cost: calcSwapCost(fastGwei),
        badge: 'Next Block',
        badgeColor: 'border-amber-500/30 text-amber-400 bg-amber-950/30',
        description: 'Elevated miner tip for instant inclusion. Best for volatile tokens and front-run protection.'
      },
      custom: {
        tier: 'CUSTOM' as const,
        title: 'Custom',
        subtitle: 'Manual Limit',
        gwei: customGwei,
        baseFee: Math.max(5, Number((customGwei - 2.0).toFixed(1))),
        priorityTip: 2.0,
        estTime: customGwei >= avgGwei ? '< 15 sec' : '> 5 min',
        estBlocks: customGwei >= avgGwei ? '1 - 2 blocks' : 'Queued',
        cost: calcSwapCost(customGwei),
        badge: 'Manual',
        badgeColor: 'border-purple-500/30 text-purple-400 bg-purple-950/30',
        description: 'User-specified gas fee ceiling.'
      }
    };
  }, [effectiveBaseGwei, ethPriceUsd, customGasInput]);

  const activeGas = useMemo(() => {
    if (selectedGasTier === 'LOW') return gasEstimates.low;
    if (selectedGasTier === 'FAST') return gasEstimates.fast;
    if (selectedGasTier === 'CUSTOM') return gasEstimates.custom;
    return gasEstimates.average;
  }, [selectedGasTier, gasEstimates]);

  const gasSavingsVsFast = useMemo(() => {
    return Math.max(0, gasEstimates.fast.cost.usd - activeGas.cost.usd);
  }, [gasEstimates.fast.cost.usd, activeGas.cost.usd]);

  const selectedPair = useMemo(() => {
    return TRADING_PAIRS.find((p) => p.id === selectedPairId) || TRADING_PAIRS[0];
  }, [selectedPairId]);

  // Set default limit price when pair changes or user toggles limit order
  useEffect(() => {
    if (orderType === 'LIMIT') {
      setLimitPrice(String(selectedPair.currentPrice));
    }
  }, [selectedPair, orderType]);

  // Price Alert Evaluation Engine: Evaluates active alerts when currentBlock or spot prices tick
  useEffect(() => {
    alerts.forEach((alert) => {
      if (alert.status !== 'ACTIVE') return;

      const targetPair = TRADING_PAIRS.find((p) => p.id === alert.pairId);
      if (!targetPair) return;

      const cp = targetPair.currentPrice;
      const isTriggered =
        alert.condition === 'ABOVE'
          ? cp >= alert.targetPrice
          : cp <= alert.targetPrice;

      if (isTriggered) {
        // Mark alert as triggered with block number and price snapshot
        setAlerts((prev) =>
          prev.map((a) =>
            a.id === alert.id
              ? {
                  ...a,
                  status: 'TRIGGERED',
                  triggeredAt: Date.now(),
                  triggeredPrice: cp,
                  triggeredBlock: currentBlock
                }
              : a
          )
        );

        setAlertBanner({
          id: alert.id,
          pair: alert.pairId,
          price: cp,
          message: `🚨 Price Alert Triggered! ${alert.pairId} crossed ${alert.condition === 'ABOVE' ? 'above' : 'below'} ${alert.targetPrice} ${alert.pairId.split('/')[1]} (Current: ${cp}). ${alert.note ? `Note: "${alert.note}"` : ''}`
        });
      }
    });
  }, [currentBlock, selectedPair.currentPrice]);

  // Create new price alert
  const handleCreateAlert = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = parseFloat(newAlertTarget);
    if (!targetNum || targetNum <= 0) return;

    const newAlert: PriceAlert = {
      id: `alert_${Date.now()}`,
      pairId: selectedPair.id,
      targetPrice: targetNum,
      condition: newAlertCondition,
      note: newAlertNote.trim() || undefined,
      status: 'ACTIVE',
      createdAt: Date.now()
    };

    setAlerts((prev) => [newAlert, ...prev]);
    setNewAlertTarget('');
    setNewAlertNote('');
  };

  // Delete alert handler
  const handleDeleteAlert = (alertId: string) => {
    setAlerts((prev) => prev.filter((a) => a.id !== alertId));
  };

  // Quick percent offset helper for price alerts (+2%, +5%, -2%, -5%)
  const handleQuickAlertPercent = (percentOffset: number) => {
    const target = selectedPair.currentPrice * (1 + percentOffset / 100);
    setNewAlertTarget(target < 0.001 ? target.toFixed(8) : target.toFixed(4));
    setNewAlertCondition(percentOffset >= 0 ? 'ABOVE' : 'BELOW');
  };

  // Available balance for current trade side
  const availableBalance = useMemo(() => {
    if (orderSide === 'BUY') {
      // Buying base token with quote token
      if (selectedPair.quoteSymbol === 'ETH') return portfolio.demoEthBalance;
      if (selectedPair.quoteSymbol === 'USDT') return portfolio.demoUsdtBalance;
      return 0;
    } else {
      // Selling base token
      if (selectedPair.baseSymbol === 'CT') return portfolio.demoCtBalance;
      if (selectedPair.baseSymbol === 'ETH') return portfolio.demoEthBalance;
      return portfolio.otherTokenBalances[selectedPair.baseSymbol] || 0;
    }
  }, [orderSide, selectedPair, portfolio]);

  // Calculated receive amount
  const payNum = parseFloat(payAmount) || 0;
  const executionPrice = orderType === 'LIMIT' && parseFloat(limitPrice) > 0 ? parseFloat(limitPrice) : selectedPair.currentPrice;

  const receiveAmount = useMemo(() => {
    if (!payNum || payNum <= 0 || executionPrice <= 0) return 0;
    if (orderSide === 'BUY') {
      // Paying quote (ETH/USDT) to receive base (CT/UNI/etc)
      return payNum / executionPrice;
    } else {
      // Selling base to receive quote
      return payNum * executionPrice;
    }
  }, [payNum, executionPrice, orderSide]);

  // Fee calculation (with 25% CoreToken discount)
  const isCtFeeDiscountActive = portfolio.demoCtBalance >= 500;
  const feeDiscountPct = isCtFeeDiscountActive ? 25 : 0;
  const standardFeeRate = selectedPair.feeTierPercent / 100; // e.g. 0.003
  const effectiveFeeRate = standardFeeRate * (1 - feeDiscountPct / 100);
  const estimatedFee = payNum * effectiveFeeRate;

  // Generate synthetic dynamic order book around current price
  const orderBook = useMemo(() => {
    const cp = selectedPair.currentPrice;
    const isSmall = cp < 0.01;
    const spreadPct = 0.0015; // 0.15%

    const asks: OrderBookEntry[] = [];
    const bids: OrderBookEntry[] = [];

    // Asks (Sell orders above market price)
    for (let i = 5; i >= 1; i--) {
      const price = cp * (1 + (spreadPct * i));
      const size = Math.round((500 + i * 420) * (selectedPair.baseSymbol === 'PEPE' ? 500000 : 1));
      asks.push({ price, size, total: size * price, side: 'ASK' });
    }

    // Bids (Buy orders below market price)
    for (let i = 1; i <= 5; i++) {
      const price = cp * (1 - (spreadPct * i));
      const size = Math.round((600 + i * 380) * (selectedPair.baseSymbol === 'PEPE' ? 500000 : 1));
      bids.push({ price, size, total: size * price, side: 'BID' });
    }

    return { asks, bids, spread: cp * spreadPct * 2 };
  }, [selectedPair]);

  // Quick percentage buttons
  const handleQuickPercent = (pct: number) => {
    const calculated = (availableBalance * pct) / 100;
    setPayAmount(calculated > 0 ? calculated.toFixed(orderSide === 'BUY' && selectedPair.quoteSymbol === 'ETH' ? 4 : 2) : '');
    setExecutionMessage(null);
  };

  // Submit Order
  const handleSubmitOrder = (e: React.FormEvent) => {
    e.preventDefault();
    setExecutionMessage(null);

    if (payNum <= 0) {
      setExecutionMessage({ text: 'Please enter a valid trade amount greater than 0.', type: 'error' });
      return;
    }

    if (payNum > availableBalance) {
      setExecutionMessage({ 
        text: `Insufficient balance. Available: ${availableBalance.toLocaleString()} ${orderSide === 'BUY' ? selectedPair.quoteSymbol : selectedPair.baseSymbol}.`, 
        type: 'error' 
      });
      return;
    }

    if (orderType === 'LIMIT' && (!parseFloat(limitPrice) || parseFloat(limitPrice) <= 0)) {
      setExecutionMessage({ text: 'Please specify a valid limit trigger price.', type: 'error' });
      return;
    }

    const tradeOrderPayload: Omit<TradeOrder, 'id' | 'timestamp' | 'txHash' | 'blockNumber'> = {
      pair: selectedPair.id,
      type: orderType,
      side: orderSide,
      price: executionPrice,
      targetPrice: orderType === 'LIMIT' ? parseFloat(limitPrice) : undefined,
      amount: orderSide === 'BUY' ? receiveAmount : payNum,
      totalCostEth: orderSide === 'BUY' && selectedPair.quoteSymbol === 'ETH' ? payNum : payNum * executionPrice,
      totalCostUsd: (orderSide === 'BUY' && selectedPair.quoteSymbol === 'ETH' ? payNum : payNum * executionPrice) * 3142.5,
      feeDiscountPercent: feeDiscountPct,
      feeAmount: estimatedFee,
      status: orderType === 'MARKET' ? 'FILLED' : 'OPEN',
      slippageTolerancePercent: slippage
    };

    const result = onExecuteTrade(tradeOrderPayload);
    if (result.success) {
      setExecutionMessage({ text: result.message, type: 'success' });
      setPayAmount('');
    } else {
      setExecutionMessage({ text: result.message, type: 'error' });
    }
  };

  const exportTradeHistoryCsv = () => {
    const header = 'id,timestamp,pair,type,side,price,amount,totalCostEth,status,txHash\n';
    const rows = tradeHistory.map((t) => 
      `${t.id},${new Date(t.timestamp).toISOString()},${t.pair},${t.type},${t.side},${t.price},${t.amount},${t.totalCostEth},${t.status},${t.txHash}`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `EtherPulse_Trade_Ledger_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Real-time Price Alert Banner */}
      {alertBanner && (
        <div className="bg-amber-950/80 border border-amber-500/50 rounded-xl p-4 flex items-center justify-between gap-3 text-xs font-mono text-amber-200 shadow-lg animate-pulse">
          <div className="flex items-center gap-2.5">
            <BellRing className="w-5 h-5 text-amber-400 shrink-0 animate-bounce" />
            <div>
              <span className="font-bold block text-white">Price Alert Threshold Crossed!</span>
              <span className="text-[11px] text-amber-300">{alertBanner.message}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setActiveBottomTab('alerts');
                setAlertBanner(null);
              }}
              className="px-3 py-1 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 rounded border border-amber-500/40 text-[11px]"
            >
              View Alerts
            </button>
            <button
              onClick={() => setAlertBanner(null)}
              className="p-1 text-slate-400 hover:text-white"
            >
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Trading Pair Strip & Ticker Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Pair selector pills */}
          <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1 lg:pb-0">
            {TRADING_PAIRS.map((pair) => {
              const isSelected = pair.id === selectedPair.id;
              return (
                <button
                  key={pair.id}
                  onClick={() => {
                    setSelectedPairId(pair.id);
                    setExecutionMessage(null);
                  }}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-mono font-semibold whitespace-nowrap transition-colors border ${
                    isSelected
                      ? 'bg-indigo-600/30 text-white border-indigo-500/60 shadow-xs'
                      : 'bg-slate-950/60 text-slate-400 border-slate-800 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  <span className="font-bold text-white">{pair.id}</span>
                  <span className={pair.priceChange24h >= 0 ? 'text-emerald-400 text-[11px]' : 'text-rose-400 text-[11px]'}>
                    {pair.priceChange24h >= 0 ? '+' : ''}{pair.priceChange24h}%
                  </span>
                </button>
              );
            })}
          </div>

          {/* CoreToken Utility Badge, Alerts trigger, and Wallet trigger */}
          <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-indigo-950/50 border border-indigo-500/30 text-xs font-mono text-indigo-300">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              <span>CT Fee Discount: -25%</span>
            </div>

            {/* Price Alert quick button */}
            <button
              onClick={() => setActiveBottomTab('alerts')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-950 hover:bg-slate-800 text-slate-200 text-xs font-mono rounded-lg transition-colors border border-slate-700"
              title="Manage Price Alerts"
            >
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              <span>Alerts ({alerts.filter((a) => a.status === 'ACTIVE').length})</span>
            </button>

            {/* Gas Price Estimator quick button */}
            <button
              onClick={() => setActiveBottomTab('gas')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-mono transition-colors border ${
                activeBottomTab === 'gas'
                  ? 'bg-cyan-950/60 text-cyan-300 border-cyan-500/60 shadow-xs'
                  : 'bg-slate-950 hover:bg-slate-800 text-slate-200 border-slate-700'
              }`}
              title="Ethereum Gas Price Estimator & Cost Optimizer"
            >
              <Fuel className="w-3.5 h-3.5 text-cyan-400" />
              <span>Gas: <strong className="text-white tabular-nums">{activeGas.gwei} Gwei</strong></span>
              <span className={`text-[10px] px-1 py-0.2 rounded font-semibold ${
                selectedGasTier === 'LOW' ? 'text-blue-400 bg-blue-950/60' :
                selectedGasTier === 'FAST' ? 'text-amber-400 bg-amber-950/60' :
                'text-emerald-400 bg-emerald-950/60'
              }`}>
                {selectedGasTier === 'LOW' ? 'Low' : selectedGasTier === 'FAST' ? 'Fast' : 'Avg'}
              </span>
            </button>

            <button
              onClick={onOpenWalletModal}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono rounded-lg transition-colors border border-slate-700"
            >
              <span>Demo Portfolio</span>
            </button>
          </div>
        </div>

        {/* Selected Pair Detail Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4 pt-4 border-t border-slate-800/80 text-xs font-mono">
          <div>
            <span className="text-[11px] text-slate-500 block">Current Market Price</span>
            <span className="text-base font-bold text-white tabular-nums mt-0.5 block">
              {selectedPair.currentPrice < 0.001 ? selectedPair.currentPrice.toFixed(9) : selectedPair.currentPrice.toFixed(6)} {selectedPair.quoteSymbol}
            </span>
            <span className="text-[10px] text-slate-400">≈ ${selectedPair.currentPriceUsd.toFixed(2)} USD</span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 block">24h Price Change</span>
            <span className={`text-base font-bold tabular-nums mt-0.5 block ${selectedPair.priceChange24h >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
              {selectedPair.priceChange24h >= 0 ? '+' : ''}{selectedPair.priceChange24h}%
            </span>
            <span className="text-[10px] text-slate-400">Ethereum Mainnet</span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 block">24h High</span>
            <span className="text-sm font-semibold text-slate-200 tabular-nums mt-0.5 block">
              {selectedPair.high24h < 0.001 ? selectedPair.high24h.toFixed(9) : selectedPair.high24h.toFixed(6)} {selectedPair.quoteSymbol}
            </span>
            <span className="text-[10px] text-slate-500">Peak execution</span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 block">24h Low</span>
            <span className="text-sm font-semibold text-slate-200 tabular-nums mt-0.5 block">
              {selectedPair.low24h < 0.001 ? selectedPair.low24h.toFixed(9) : selectedPair.low24h.toFixed(6)} {selectedPair.quoteSymbol}
            </span>
            <span className="text-[10px] text-slate-500">Trough execution</span>
          </div>

          <div>
            <span className="text-[11px] text-slate-500 block">24h Trading Volume</span>
            <span className="text-sm font-semibold text-indigo-300 tabular-nums mt-0.5 block">
              ${(selectedPair.volume24hUsd / 1e6).toFixed(1)}M USD
            </span>
            <span className="text-[10px] text-slate-500">Uniswap V3 Pool</span>
          </div>
        </div>
      </div>

      {/* Main Terminal Grid: Chart & Order Placement & Order Book */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Order Placement Terminal Panel (4 cols) */}
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-800">
            <span className="text-sm font-semibold text-white">Live DEX Order Placement</span>
            <div className="flex items-center p-0.5 bg-slate-950 rounded-lg border border-slate-800 text-xs font-mono">
              <button
                type="button"
                onClick={() => {
                  setOrderType('MARKET');
                  setExecutionMessage(null);
                }}
                className={`px-2.5 py-1 rounded transition-colors ${
                  orderType === 'MARKET' ? 'bg-indigo-600/30 text-indigo-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Market
              </button>
              <button
                type="button"
                onClick={() => {
                  setOrderType('LIMIT');
                  setExecutionMessage(null);
                }}
                className={`px-2.5 py-1 rounded transition-colors ${
                  orderType === 'LIMIT' ? 'bg-indigo-600/30 text-indigo-300 font-semibold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Limit
              </button>
            </div>
          </div>

          {/* Buy / Sell Tabs */}
          <div className="grid grid-cols-2 gap-2 text-xs font-mono font-semibold">
            <button
              type="button"
              onClick={() => {
                setOrderSide('BUY');
                setExecutionMessage(null);
              }}
              className={`py-2 rounded-lg transition-colors border ${
                orderSide === 'BUY'
                  ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Buy {selectedPair.baseSymbol}
            </button>
            <button
              type="button"
              onClick={() => {
                setOrderSide('SELL');
                setExecutionMessage(null);
              }}
              className={`py-2 rounded-lg transition-colors border ${
                orderSide === 'SELL'
                  ? 'bg-rose-600/20 border-rose-500 text-rose-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              Sell {selectedPair.baseSymbol}
            </button>
          </div>

          <form onSubmit={handleSubmitOrder} className="space-y-4 text-xs font-mono">
            {/* Limit Price Input if Limit Order */}
            {orderType === 'LIMIT' && (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className="text-slate-400">Limit Trigger Price:</label>
                  <button
                    type="button"
                    onClick={() => setLimitPrice(String(selectedPair.currentPrice))}
                    className="text-[10px] text-indigo-400 hover:underline"
                  >
                    Current Market Price
                  </button>
                </div>
                <div className="relative">
                  <input
                    type="number"
                    step="any"
                    value={limitPrice}
                    onChange={(e) => setLimitPrice(e.target.value)}
                    placeholder="0.0"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono placeholder-slate-600 focus:outline-hidden focus:border-indigo-500"
                  />
                  <span className="absolute right-3 top-2 text-slate-500 text-xs">
                    {selectedPair.quoteSymbol}
                  </span>
                </div>
              </div>
            )}

            {/* Pay Amount Input */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-slate-400">
                  {orderSide === 'BUY' ? `Pay with ${selectedPair.quoteSymbol}:` : `Sell ${selectedPair.baseSymbol}:`}
                </label>
                <span className="text-[11px] text-slate-400">
                  Balance: <strong className="text-white tabular-nums">{availableBalance.toLocaleString()} {orderSide === 'BUY' ? selectedPair.quoteSymbol : selectedPair.baseSymbol}</strong>
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  value={payAmount}
                  onChange={(e) => {
                    setPayAmount(e.target.value);
                    setExecutionMessage(null);
                  }}
                  placeholder="0.0"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white font-mono placeholder-slate-600 focus:outline-hidden focus:border-indigo-500"
                />
                <span className="absolute right-3 top-2 text-slate-500 text-xs">
                  {orderSide === 'BUY' ? selectedPair.quoteSymbol : selectedPair.baseSymbol}
                </span>
              </div>

              {/* Quick % buttons */}
              <div className="flex gap-1.5 mt-2">
                {[25, 50, 75, 100].map((pct) => (
                  <button
                    type="button"
                    key={pct}
                    onClick={() => handleQuickPercent(pct)}
                    className="flex-1 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-[10px] text-slate-400 hover:text-white transition-colors"
                  >
                    {pct === 100 ? 'MAX' : `${pct}%`}
                  </button>
                ))}
              </div>
            </div>

            {/* Receive Amount preview */}
            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-slate-400">
                  {orderSide === 'BUY' ? `Estimated Receive (${selectedPair.baseSymbol}):` : `Estimated Receive (${selectedPair.quoteSymbol}):`}
                </label>
              </div>
              <div className="p-2.5 bg-slate-950/80 rounded-lg border border-slate-800 text-sm font-bold text-white flex justify-between items-center">
                <span className="tabular-nums">
                  {receiveAmount > 0 
                    ? (receiveAmount < 0.0001 ? receiveAmount.toFixed(8) : receiveAmount.toLocaleString(undefined, { maximumFractionDigits: 4 })) 
                    : '0.00'}
                </span>
                <span className="text-xs text-indigo-400">
                  {orderSide === 'BUY' ? selectedPair.baseSymbol : selectedPair.quoteSymbol}
                </span>
              </div>
            </div>

            {/* Execution Parameter Details */}
            <div className="p-3 bg-slate-950/40 rounded-lg border border-slate-800/80 space-y-1.5 text-[11px] text-slate-400">
              <div className="flex justify-between">
                <span>Execution Rate:</span>
                <span className="text-slate-200 tabular-nums">
                  1 {selectedPair.baseSymbol} ≈ {selectedPair.currentPrice < 0.001 ? selectedPair.currentPrice.toFixed(9) : selectedPair.currentPrice.toFixed(6)} {selectedPair.quoteSymbol}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span>Slippage Tolerance:</span>
                <div className="flex gap-1">
                  {[0.1, 0.5, 1.0].map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => setSlippage(s)}
                      className={`px-1.5 py-0.2 rounded text-[10px] ${
                        slippage === s ? 'bg-indigo-600/40 text-white font-semibold' : 'text-slate-500 hover:text-slate-300'
                      }`}
                    >
                      {s}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-between">
                <span>Price Impact:</span>
                <span className="text-emerald-400">&lt; 0.05%</span>
              </div>

              <div className="flex justify-between">
                <span>Protocol Fee:</span>
                <span className="text-slate-200 tabular-nums">
                  {estimatedFee.toFixed(5)} {orderSide === 'BUY' ? selectedPair.quoteSymbol : selectedPair.baseSymbol}{' '}
                  <span className="text-cyan-400 font-semibold">(-25% CT Discount)</span>
                </span>
              </div>

              {/* Interactive Gas Fee Estimator & Speed Tier Selector */}
              <div className="pt-2 border-t border-slate-800/80 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="flex items-center gap-1.5 text-slate-300 font-medium">
                    <Fuel className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Network Gas Speed:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveBottomTab('gas')}
                    className="text-[10px] text-cyan-400 hover:text-cyan-300 hover:underline flex items-center gap-0.5"
                  >
                    <span>Full Estimator</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </button>
                </div>

                {/* 3-Tier Speed Selection Buttons */}
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedGasTier('LOW')}
                    className={`py-1.5 px-2 rounded-lg border text-left transition-all ${
                      selectedGasTier === 'LOW'
                        ? 'bg-blue-950/70 border-blue-500 text-white shadow-xs'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[11px]">Low</span>
                      <span className="text-[10px] text-blue-400">~3m</span>
                    </div>
                    <div className="text-[11px] font-bold text-white tabular-nums mt-0.5">
                      {gasEstimates.low.gwei} <span className="text-[9px] font-normal text-slate-400">Gwei</span>
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      ${gasEstimates.low.cost.usd.toFixed(2)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedGasTier('AVERAGE')}
                    className={`py-1.5 px-2 rounded-lg border text-left transition-all relative ${
                      selectedGasTier === 'AVERAGE'
                        ? 'bg-emerald-950/70 border-emerald-500 text-white shadow-xs'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <span className="absolute -top-1.5 right-1.5 text-[8px] px-1 py-0.2 rounded bg-emerald-600 text-white font-bold tracking-wider uppercase">
                      Rec
                    </span>
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[11px]">Average</span>
                      <span className="text-[10px] text-emerald-400">~20s</span>
                    </div>
                    <div className="text-[11px] font-bold text-white tabular-nums mt-0.5">
                      {gasEstimates.average.gwei} <span className="text-[9px] font-normal text-slate-400">Gwei</span>
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      ${gasEstimates.average.cost.usd.toFixed(2)}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedGasTier('FAST')}
                    className={`py-1.5 px-2 rounded-lg border text-left transition-all ${
                      selectedGasTier === 'FAST'
                        ? 'bg-amber-950/70 border-amber-500 text-white shadow-xs'
                        : 'bg-slate-950/80 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-[11px]">Fast</span>
                      <span className="text-[10px] text-amber-400">&lt;12s</span>
                    </div>
                    <div className="text-[11px] font-bold text-white tabular-nums mt-0.5">
                      {gasEstimates.fast.gwei} <span className="text-[9px] font-normal text-slate-400">Gwei</span>
                    </div>
                    <div className="text-[10px] text-slate-400 tabular-nums">
                      ${gasEstimates.fast.cost.usd.toFixed(2)}
                    </div>
                  </button>
                </div>

                {/* Selected Gas Tier Detail & Cost Optimization Banner */}
                <div className="p-2 rounded bg-slate-950 border border-slate-800 space-y-1 text-[10px]">
                  <div className="flex justify-between items-center text-slate-400">
                    <span>Est. Network Fee:</span>
                    <span className="text-slate-200 font-semibold tabular-nums">
                      {activeGas.cost.eth.toFixed(5)} ETH (~${activeGas.cost.usd.toFixed(2)} USD)
                    </span>
                  </div>
                  <div className="flex justify-between items-center text-slate-500">
                    <span>Base Fee + Tip:</span>
                    <span className="tabular-nums">
                      {activeGas.baseFee} + {activeGas.priorityTip} Gwei tip
                    </span>
                  </div>

                  {selectedGasTier === 'LOW' && (
                    <div className="pt-1 border-t border-slate-800 text-blue-300 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-blue-400 shrink-0" />
                      <span>Optimized: Saving ~${gasSavingsVsFast.toFixed(2)} vs Fast fee.</span>
                    </div>
                  )}

                  {selectedGasTier === 'AVERAGE' && (
                    <div className="pt-1 border-t border-slate-800 text-emerald-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                      <span>Optimal: Standard inclusion in next block (saves ~${gasSavingsVsFast.toFixed(2)}).</span>
                    </div>
                  )}

                  {selectedGasTier === 'FAST' && (
                    <div className="pt-1 border-t border-slate-800 text-amber-300 flex items-center gap-1">
                      <Zap className="w-3 h-3 text-amber-400 shrink-0" />
                      <span>Urgent: Highest validator priority for immediate fill.</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Messages */}
            {executionMessage && (
              <div className={`p-2.5 rounded-lg border text-xs flex items-center gap-2 ${
                executionMessage.type === 'success'
                  ? 'bg-emerald-950/40 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-950/40 border-rose-500/30 text-rose-300'
              }`}>
                {executionMessage.type === 'success' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                <span>{executionMessage.text}</span>
              </div>
            )}

            {/* Submit Action */}
            <button
              type="submit"
              className={`w-full py-2.5 rounded-lg text-xs font-semibold font-mono transition-colors shadow-xs ${
                orderSide === 'BUY'
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-rose-600 hover:bg-rose-500 text-white'
              }`}
            >
              {orderType === 'MARKET' ? `Execute Market ${orderSide}` : `Place Limit ${orderSide} Order`}
            </button>
          </form>

          {/* Non-Custodial Disclaimer */}
          <div className="text-[10px] text-slate-500 text-center leading-relaxed">
            Non-custodial demo execution environment. Trades simulate Uniswap V3 concentrated liquidity routers.
          </div>
        </div>

        {/* Live Order Book & Trade Depth (4 cols) */}
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-sm font-semibold text-white">Live AMM Order Book</span>
              <span className="text-xs font-mono text-slate-400">Spread: {orderBook.spread < 0.001 ? orderBook.spread.toFixed(8) : orderBook.spread.toFixed(5)}</span>
            </div>

            {/* Asks (Sell orders) */}
            <div className="space-y-1 mt-3 text-xs font-mono">
              <div className="flex justify-between text-[10px] text-slate-500 uppercase px-1">
                <span>Price ({selectedPair.quoteSymbol})</span>
                <span>Size ({selectedPair.baseSymbol})</span>
                <span>Total</span>
              </div>

              {orderBook.asks.map((ask, idx) => (
                <div key={idx} className="relative flex justify-between py-1 px-1.5 rounded overflow-hidden">
                  <div 
                    className="absolute inset-0 bg-rose-500/10" 
                    style={{ width: `${(ask.size / 3000) * 100}%` }} 
                  />
                  <span className="relative text-rose-400 font-semibold tabular-nums">
                    {ask.price < 0.001 ? ask.price.toFixed(8) : ask.price.toFixed(5)}
                  </span>
                  <span className="relative text-slate-300 tabular-nums">
                    {ask.size.toLocaleString()}
                  </span>
                  <span className="relative text-slate-500 tabular-nums">
                    {ask.total < 10 ? ask.total.toFixed(4) : ask.total.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            {/* Current Market Price Midline */}
            <div className="my-2.5 py-1.5 px-3 bg-slate-950 rounded-lg border border-slate-800 flex justify-between items-center text-xs font-mono">
              <span className="text-white font-bold tabular-nums">
                {selectedPair.currentPrice < 0.001 ? selectedPair.currentPrice.toFixed(8) : selectedPair.currentPrice.toFixed(5)} {selectedPair.quoteSymbol}
              </span>
              <span className="text-[11px] text-slate-400">
                ≈ ${selectedPair.currentPriceUsd.toFixed(2)}
              </span>
            </div>

            {/* Bids (Buy orders) */}
            <div className="space-y-1 text-xs font-mono">
              {orderBook.bids.map((bid, idx) => (
                <div key={idx} className="relative flex justify-between py-1 px-1.5 rounded overflow-hidden">
                  <div 
                    className="absolute inset-0 bg-emerald-500/10" 
                    style={{ width: `${(bid.size / 3000) * 100}%` }} 
                  />
                  <span className="relative text-emerald-400 font-semibold tabular-nums">
                    {bid.price < 0.001 ? bid.price.toFixed(8) : bid.price.toFixed(5)}
                  </span>
                  <span className="relative text-slate-300 tabular-nums">
                    {bid.size.toLocaleString()}
                  </span>
                  <span className="relative text-slate-500 tabular-nums">
                    {bid.total < 10 ? bid.total.toFixed(4) : bid.total.toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 text-[11px] text-slate-500 font-mono">
            Liquidity Vault: {selectedPair.poolAddress.slice(0, 8)}...{selectedPair.poolAddress.slice(-6)}
          </div>
        </div>

        {/* Live Recent Market Swaps Stream (4 cols) */}
        <div className="lg:col-span-4 bg-slate-900 border border-slate-800 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <span className="text-sm font-semibold text-white">Live DEX Trade Stream</span>
              <span className="text-xs font-mono text-emerald-400 animate-pulse">● Live Mainnet</span>
            </div>

            <div className="space-y-2 mt-3 max-h-[340px] overflow-y-auto pr-1">
              {tradeHistory.slice(0, 7).map((trade, i) => (
                <div key={trade.id} className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800/80 text-xs font-mono flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className={`font-bold ${trade.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {trade.side}
                      </span>
                      <span className="text-white font-semibold">{trade.pair}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 block mt-0.5">
                      {new Date(trade.timestamp).toLocaleTimeString()} · #{trade.blockNumber}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-slate-200 block tabular-nums">
                      {trade.amount.toLocaleString()} {trade.pair.split('/')[0]}
                    </span>
                    <span className="text-[11px] text-slate-400 tabular-nums block">
                      @{trade.price < 0.001 ? trade.price.toFixed(7) : trade.price.toFixed(4)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800 flex justify-between items-center text-[11px] text-slate-500 font-mono">
            <span>Aggregated Swaps</span>
            <span>Block #{currentBlock.toLocaleString()}</span>
          </div>
        </div>
      </div>

      {/* Bottom Panel: Open Limit Orders, Trade History, and User Portfolio Breakdown */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {/* Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/40 px-4">
          <div className="flex">
            <button
              onClick={() => setActiveBottomTab('open_orders')}
              className={`px-4 py-3 text-xs font-semibold font-mono border-b-2 transition-colors ${
                activeBottomTab === 'open_orders'
                  ? 'border-indigo-500 text-white bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Open Limit Orders ({openOrders.length})
            </button>
            <button
              onClick={() => setActiveBottomTab('history')}
              className={`px-4 py-3 text-xs font-semibold font-mono border-b-2 transition-colors ${
                activeBottomTab === 'history'
                  ? 'border-indigo-500 text-white bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Filled Trade Ledger ({tradeHistory.length})
            </button>
            <button
              onClick={() => setActiveBottomTab('portfolio')}
              className={`px-4 py-3 text-xs font-semibold font-mono border-b-2 transition-colors ${
                activeBottomTab === 'portfolio'
                  ? 'border-indigo-500 text-white bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Demo Portfolio Assets
            </button>
            <button
              onClick={() => setActiveBottomTab('alerts')}
              className={`px-4 py-3 text-xs font-semibold font-mono border-b-2 transition-colors flex items-center gap-1.5 ${
                activeBottomTab === 'alerts'
                  ? 'border-indigo-500 text-white bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Bell className="w-3.5 h-3.5 text-amber-400" />
              <span>Price Alerts ({alerts.filter((a) => a.status === 'ACTIVE').length})</span>
            </button>
            <button
              onClick={() => setActiveBottomTab('gas')}
              className={`px-4 py-3 text-xs font-semibold font-mono border-b-2 transition-colors flex items-center gap-1.5 ${
                activeBottomTab === 'gas'
                  ? 'border-indigo-500 text-white bg-slate-900'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Fuel className="w-3.5 h-3.5 text-cyan-400" />
              <span>Gas Estimator & Fees</span>
              <span className="px-1.5 py-0.2 rounded bg-cyan-950/80 text-[10px] text-cyan-300 font-bold border border-cyan-800/60 tabular-nums">
                {activeGas.gwei} Gwei
              </span>
            </button>
          </div>

          {activeBottomTab === 'history' && (
            <button
              onClick={exportTradeHistoryCsv}
              className="flex items-center gap-1.5 px-2.5 py-1 text-slate-400 hover:text-white text-xs font-mono rounded hover:bg-slate-800 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
        </div>

        {/* Tab 1: Open Orders */}
        {activeBottomTab === 'open_orders' && (
          <div className="overflow-x-auto">
            {openOrders.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 font-mono">
                No active limit orders. Place a Limit Buy or Sell above to trigger automated execution when market prices hit your target.
              </div>
            ) : (
              <table className="w-full text-left text-xs font-mono">
                <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-4">Order ID</th>
                    <th className="py-2.5 px-4">Side & Pair</th>
                    <th className="py-2.5 px-4 text-right">Target Limit Price</th>
                    <th className="py-2.5 px-4 text-right">Current Market Price</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4 text-right">Status</th>
                    <th className="py-2.5 px-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {openOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-slate-800/40">
                      <td className="py-2.5 px-4 text-slate-400">#{ord.id.slice(-6)}</td>
                      <td className="py-2.5 px-4">
                        <span className={`font-semibold mr-1.5 ${ord.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {ord.side}
                        </span>
                        <span className="text-white font-medium">{ord.pair}</span>
                      </td>
                      <td className="py-2.5 px-4 text-right text-indigo-300 font-semibold tabular-nums">
                        {ord.targetPrice}
                      </td>
                      <td className="py-2.5 px-4 text-right text-slate-200 tabular-nums">
                        {selectedPair.currentPrice}
                      </td>
                      <td className="py-2.5 px-4 text-right text-white tabular-nums">
                        {ord.amount.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <span className="text-amber-400 text-[11px] font-semibold">PENDING TRIGGER</span>
                      </td>
                      <td className="py-2.5 px-4 text-center">
                        <button
                          onClick={() => onCancelOrder(ord.id)}
                          className="px-2 py-1 bg-rose-950/60 hover:bg-rose-900 border border-rose-500/30 text-rose-300 text-[10px] rounded transition-colors"
                        >
                          Cancel
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Tab 2: Filled Trade History */}
        {activeBottomTab === 'history' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono">
              <thead className="bg-slate-950/60 text-slate-400 border-b border-slate-800 uppercase text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Timestamp & Tx</th>
                  <th className="py-2.5 px-4">Action & Pair</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-4 text-right">Execution Price</th>
                  <th className="py-2.5 px-4 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Total Cost</th>
                  <th className="py-2.5 px-4 text-right">Fee Discount</th>
                  <th className="py-2.5 px-4 text-center">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60 text-slate-300">
                {tradeHistory.map((trade) => (
                  <tr key={trade.id} className="hover:bg-slate-800/40">
                    <td className="py-2.5 px-4">
                      <span className="text-white block">{new Date(trade.timestamp).toLocaleString()}</span>
                      <span className="text-[10px] text-slate-500 font-mono">{trade.txHash.slice(0, 10)}...</span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className={`font-semibold mr-1.5 ${trade.side === 'BUY' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {trade.side}
                      </span>
                      <span className="text-white font-medium">{trade.pair}</span>
                    </td>
                    <td className="py-2.5 px-4">
                      <span className="text-[11px] text-slate-400">{trade.type}</span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-semibold text-white tabular-nums">
                      {trade.price < 0.001 ? trade.price.toFixed(8) : trade.price.toFixed(5)}
                    </td>
                    <td className="py-2.5 px-4 text-right text-slate-200 tabular-nums">
                      {trade.amount.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-4 text-right text-emerald-400 font-semibold tabular-nums">
                      {trade.totalCostEth.toFixed(4)} ETH (${trade.totalCostUsd.toLocaleString(undefined, { maximumFractionDigits: 0 })})
                    </td>
                    <td className="py-2.5 px-4 text-right text-cyan-400 font-semibold tabular-nums">
                      -{trade.feeDiscountPercent}% CT
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <a
                        href={`https://etherscan.io/tx/${trade.txHash}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-400 hover:text-white"
                        title="View on Etherscan"
                      >
                        <ExternalLink className="w-3.5 h-3.5 inline" />
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 3: Demo Portfolio */}
        {activeBottomTab === 'portfolio' && (
          <div className="p-5 space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
              <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">Total Portfolio USD</span>
                <span className="text-base font-bold text-white mt-0.5 block tabular-nums">
                  ${(portfolio.demoEthBalance * 3142.5 + portfolio.demoCtBalance * 2.48 + portfolio.demoUsdtBalance).toLocaleString(undefined, { maximumFractionDigits: 2 })}
                </span>
              </div>
              <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">Realized Trading PnL</span>
                <span className="text-base font-bold text-emerald-400 mt-0.5 block tabular-nums">
                  +${portfolio.realizedPnlUsd.toFixed(2)} (+{portfolio.realizedPnlPercent}%)
                </span>
              </div>
              <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">Total Trades Executed</span>
                <span className="text-base font-bold text-indigo-300 mt-0.5 block tabular-nums">
                  {portfolio.totalTradeCount} Swaps
                </span>
              </div>
              <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">Total Trade Volume</span>
                <span className="text-base font-bold text-slate-200 mt-0.5 block tabular-nums">
                  ${portfolio.totalVolumeUsd.toLocaleString()} USD
                </span>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                onClick={onOpenWalletModal}
                className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded-lg transition-colors"
              >
                Open Full Asset Ledger & Send/Receive
              </button>
            </div>
          </div>
        )}

        {/* Tab 4: Price Alert System */}
        {activeBottomTab === 'alerts' && (
          <div className="p-5 space-y-6">
            {/* Create Alert Form Box */}
            <div className="p-4 bg-slate-950/70 border border-slate-800 rounded-xl space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800/80">
                <div className="flex items-center gap-2">
                  <BellRing className="w-4 h-4 text-amber-400" />
                  <h4 className="text-xs font-bold text-white font-mono uppercase tracking-wider">
                    Create New Real-time Price Alert for {selectedPair.id}
                  </h4>
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  Current Spot Price: <strong className="text-white tabular-nums">{selectedPair.currentPrice} {selectedPair.quoteSymbol}</strong>
                </div>
              </div>

              <form onSubmit={handleCreateAlert} className="space-y-3 font-mono text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-slate-400 block mb-1">Target Price ({selectedPair.quoteSymbol}):</label>
                    <input
                      type="number"
                      step="any"
                      required
                      placeholder={`e.g. ${(selectedPair.currentPrice * 1.05).toFixed(6)}`}
                      value={newAlertTarget}
                      onChange={(e) => setNewAlertTarget(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-white placeholder-slate-600 focus:outline-hidden focus:border-indigo-500 tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">Condition Trigger:</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setNewAlertCondition('ABOVE')}
                        className={`flex-1 py-2 rounded-lg border text-xs font-semibold transition-colors flex items-center justify-center gap-1 ${
                          newAlertCondition === 'ABOVE'
                            ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-300'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Rises Above (≥)</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewAlertCondition('BELOW')}
                        className={`flex-1 py-2 rounded-lg border text-xs font-semibold transition-colors flex items-center justify-center gap-1 ${
                          newAlertCondition === 'BELOW'
                            ? 'bg-rose-950/60 border-rose-500/50 text-rose-300'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <TrendingDown className="w-3.5 h-3.5" />
                        <span>Falls Below (≤)</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-400 block mb-1">Optional Note / Strategy:</label>
                    <input
                      type="text"
                      placeholder="e.g. Breakout TP1 or DCA zone"
                      value={newAlertNote}
                      onChange={(e) => setNewAlertNote(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-white placeholder-slate-600 focus:outline-hidden focus:border-indigo-500"
                    />
                  </div>
                </div>

                {/* Quick percentage offsets */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-slate-500">Quick Targets:</span>
                    {[
                      { label: '+2%', pct: 2 },
                      { label: '+5%', pct: 5 },
                      { label: '+10%', pct: 10 },
                      { label: '-2%', pct: -2 },
                      { label: '-5%', pct: -5 },
                      { label: '-10%', pct: -10 }
                    ].map((preset) => (
                      <button
                        type="button"
                        key={preset.label}
                        onClick={() => handleQuickAlertPercent(preset.pct)}
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold border transition-colors ${
                          preset.pct > 0
                            ? 'bg-emerald-950/30 hover:bg-emerald-950 text-emerald-400 border-emerald-500/20'
                            : 'bg-rose-950/30 hover:bg-rose-950 text-rose-400 border-rose-500/20'
                        }`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-xs transition-colors flex items-center gap-1.5 shadow-xs"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Deploy Price Alert</span>
                  </button>
                </div>
              </form>
            </div>

            {/* Active Alerts Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-semibold text-white">Active Monitoring Alerts</span>
                <span className="text-slate-400">{alerts.filter((a) => a.status === 'ACTIVE').length} Active</span>
              </div>

              <div className="overflow-x-auto border border-slate-800 rounded-lg">
                <table className="w-full text-left text-xs font-mono">
                  <thead className="bg-slate-950/80 text-slate-400 uppercase text-[10px] border-b border-slate-800">
                    <tr>
                      <th className="py-2.5 px-4">Market Pair</th>
                      <th className="py-2.5 px-4">Condition</th>
                      <th className="py-2.5 px-4 text-right">Target Price</th>
                      <th className="py-2.5 px-4 text-right">Current Spot</th>
                      <th className="py-2.5 px-4 text-right">Distance to Trigger</th>
                      <th className="py-2.5 px-4">Strategy Note</th>
                      <th className="py-2.5 px-4 text-center">Status</th>
                      <th className="py-2.5 px-4 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {alerts.filter((a) => a.status === 'ACTIVE').length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-6 text-center text-slate-500">
                          No active price alerts set. Use the form above to deploy a new price alert.
                        </td>
                      </tr>
                    ) : (
                      alerts
                        .filter((a) => a.status === 'ACTIVE')
                        .map((alert) => {
                          const pair = TRADING_PAIRS.find((p) => p.id === alert.pairId) || selectedPair;
                          const diffPct = ((alert.targetPrice - pair.currentPrice) / pair.currentPrice) * 100;
                          return (
                            <tr key={alert.id} className="hover:bg-slate-800/30">
                              <td className="py-2.5 px-4 font-bold text-white">{alert.pairId}</td>
                              <td className="py-2.5 px-4">
                                <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                                  alert.condition === 'ABOVE' ? 'text-emerald-400' : 'text-rose-400'
                                }`}>
                                  {alert.condition === 'ABOVE' ? '≥ Rises Above' : '≤ Falls Below'}
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-right font-semibold text-white tabular-nums">
                                {alert.targetPrice < 0.001 ? alert.targetPrice.toFixed(8) : alert.targetPrice} {alert.pairId.split('/')[1]}
                              </td>
                              <td className="py-2.5 px-4 text-right text-slate-400 tabular-nums">
                                {pair.currentPrice}
                              </td>
                              <td className="py-2.5 px-4 text-right tabular-nums">
                                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                                  Math.abs(diffPct) < 2
                                    ? 'bg-amber-950/60 text-amber-300 border border-amber-500/30'
                                    : 'bg-slate-950 text-slate-300'
                                }`}>
                                  {diffPct >= 0 ? '+' : ''}{diffPct.toFixed(2)}% away
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-slate-400 text-[11px]">
                                {alert.note || '—'}
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <span className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-500/30 font-semibold">
                                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                                  MONITORING
                                </span>
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <button
                                  onClick={() => handleDeleteAlert(alert.id)}
                                  className="p-1 text-slate-400 hover:text-rose-400 transition-colors"
                                  title="Delete alert"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Triggered Alerts History */}
            {alerts.some((a) => a.status === 'TRIGGERED') && (
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-semibold text-slate-400">Triggered Alert History</span>
                  <span className="text-slate-500">
                    {alerts.filter((a) => a.status === 'TRIGGERED').length} Triggered
                  </span>
                </div>

                <div className="overflow-x-auto border border-slate-800/80 rounded-lg">
                  <table className="w-full text-left text-xs font-mono">
                    <thead className="bg-slate-950/60 text-slate-500 uppercase text-[10px]">
                      <tr>
                        <th className="py-2 px-4">Market Pair</th>
                        <th className="py-2 px-4">Condition</th>
                        <th className="py-2 px-4 text-right">Target Price</th>
                        <th className="py-2 px-4 text-right">Trigger Execution Price</th>
                        <th className="py-2 px-4 text-right">Block Confirmed</th>
                        <th className="py-2 px-4">Note</th>
                        <th className="py-2 px-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/40 text-slate-400">
                      {alerts
                        .filter((a) => a.status === 'TRIGGERED')
                        .map((alert) => (
                          <tr key={alert.id} className="hover:bg-slate-800/20">
                            <td className="py-2 px-4 font-semibold text-white">{alert.pairId}</td>
                            <td className="py-2 px-4 text-[11px]">{alert.condition === 'ABOVE' ? 'Crossed Above' : 'Crossed Below'}</td>
                            <td className="py-2 px-4 text-right tabular-nums">{alert.targetPrice}</td>
                            <td className="py-2 px-4 text-right text-emerald-400 font-semibold tabular-nums">{alert.triggeredPrice || alert.targetPrice}</td>
                            <td className="py-2 px-4 text-right text-slate-500">#{alert.triggeredBlock || currentBlock}</td>
                            <td className="py-2 px-4 text-[11px] text-slate-400">{alert.note || '—'}</td>
                            <td className="py-2 px-4 text-center">
                              <button
                                onClick={() => handleDeleteAlert(alert.id)}
                                className="p-1 text-slate-500 hover:text-rose-400"
                                title="Dismiss history item"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Gas Price Estimator & Cost Optimizer */}
        {activeBottomTab === 'gas' && (
          <div className="p-6 space-y-6">
            {/* Header & Vital Network Gas Metrics */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 border-b border-slate-800">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-cyan-400">
                    <Fuel className="w-4 h-4" />
                  </div>
                  <h3 className="text-base font-bold text-white">
                    Ethereum EIP-1559 Live Gas Estimator & Fee Optimizer
                  </h3>
                </div>
                <p className="text-xs text-slate-400 font-mono mt-1">
                  Real-time network gas tracking across Low, Average, and Fast speed tiers. Optimize transaction timing to reduce DEX swap and contract costs.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start md:self-auto">
                <span className="flex items-center gap-1.5 text-xs font-mono text-emerald-400 bg-emerald-950/40 px-2.5 py-1 rounded-full border border-emerald-500/30">
                  <Activity className="w-3.5 h-3.5 animate-pulse" />
                  <span>Network Congestion: Normal</span>
                </span>
                <span className="text-xs font-mono text-slate-500">
                  Block #{currentBlock.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Vital Signs Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 font-mono">
                <span className="text-[11px] text-slate-500 block">Current Base Fee</span>
                <span className="text-lg font-bold text-white tabular-nums mt-0.5 block">
                  {gasEstimates.average.baseFee} <span className="text-xs font-normal text-slate-400">Gwei</span>
                </span>
                <span className="text-[10px] text-slate-500">Burned per EIP-1559</span>
              </div>

              <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 font-mono">
                <span className="text-[11px] text-slate-500 block">24h Average Gas</span>
                <span className="text-lg font-bold text-slate-200 tabular-nums mt-0.5 block">
                  21.4 <span className="text-xs font-normal text-slate-400">Gwei</span>
                </span>
                <span className="text-[10px] text-emerald-400 font-medium">Optimal Window Active</span>
              </div>

              <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 font-mono">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] text-slate-500">Block Fullness</span>
                  <span className="text-[10px] text-cyan-400 font-semibold">54.6%</span>
                </div>
                <div className="w-full bg-slate-900 rounded-full h-2 mt-2 overflow-hidden border border-slate-800">
                  <div className="bg-cyan-500 h-full rounded-full transition-all" style={{ width: '54.6%' }} />
                </div>
                <span className="text-[10px] text-slate-500 block mt-1">16.4M / 30.0M Gas Target</span>
              </div>

              <div className="p-3.5 bg-slate-950/60 rounded-xl border border-slate-800 font-mono">
                <span className="text-[11px] text-slate-500 block">Est. EIP-1559 Burn Rate</span>
                <span className="text-lg font-bold text-amber-400 tabular-nums mt-0.5 block">
                  ~1.42 <span className="text-xs font-normal text-slate-400">ETH/hr</span>
                </span>
                <span className="text-[10px] text-slate-500">≈ ${(1.42 * ethPriceUsd).toFixed(0)} USD burned</span>
              </div>
            </div>

            {/* 4 Interactive Fee Speed Tier Cards */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                  Recommended Speed Tiers & Estimated DEX Swap Cost (120,000 gas)
                </h4>
                <span className="text-[11px] text-slate-500 font-mono">
                  Active Tier: <strong className="text-indigo-400 uppercase">{selectedGasTier}</strong>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* 1. Low Tier */}
                <div className={`p-4 rounded-xl border font-mono transition-all relative ${
                  selectedGasTier === 'LOW'
                    ? 'bg-blue-950/40 border-blue-500 shadow-md ring-1 ring-blue-500/30'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                }`}>
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">🐢</span>
                      <div>
                        <span className="text-sm font-bold text-white block leading-tight">Low</span>
                        <span className="text-[10px] text-slate-400">Economy / Off-peak</span>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-blue-500/30 text-blue-400 bg-blue-950/30">
                      Lowest Fee
                    </span>
                  </div>

                  <div className="my-3 py-2 border-y border-slate-850 space-y-1">
                    <div className="text-2xl font-extrabold text-white tabular-nums">
                      {gasEstimates.low.gwei} <span className="text-xs font-normal text-slate-400">Gwei</span>
                    </div>
                    <div className="text-xs text-slate-300 font-semibold tabular-nums">
                      ${gasEstimates.low.cost.usd.toFixed(2)} USD{' '}
                      <span className="text-[11px] text-slate-500 font-normal">
                        ({gasEstimates.low.cost.eth.toFixed(5)} ETH)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-400 mb-4">
                    <div className="flex justify-between">
                      <span>Est. Wait Time:</span>
                      <span className="text-slate-200">{gasEstimates.low.estTime}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Base + Tip:</span>
                      <span className="text-slate-200">{gasEstimates.low.baseFee} + {gasEstimates.low.priorityTip} Gwei</span>
                    </div>
                    <div className="flex justify-between text-blue-300 font-medium">
                      <span>Fee Savings:</span>
                      <span>Save ~${gasSavingsVsFast.toFixed(2)} vs Fast</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500 mb-4 leading-relaxed">
                    {gasEstimates.low.description}
                  </p>

                  <button
                    type="button"
                    onClick={() => setSelectedGasTier('LOW')}
                    className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                      selectedGasTier === 'LOW'
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {selectedGasTier === 'LOW' ? '✓ Currently Selected' : 'Select Low Gas'}
                  </button>
                </div>

                {/* 2. Average Tier (Recommended) */}
                <div className={`p-4 rounded-xl border font-mono transition-all relative ${
                  selectedGasTier === 'AVERAGE'
                    ? 'bg-emerald-950/40 border-emerald-500 shadow-md ring-1 ring-emerald-500/30'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                }`}>
                  <span className="absolute -top-2.5 right-4 text-[9px] px-2 py-0.5 rounded-full bg-emerald-600 text-white font-bold tracking-wider uppercase shadow-xs">
                    Recommended
                  </span>

                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">⚡</span>
                      <div>
                        <span className="text-sm font-bold text-white block leading-tight">Average</span>
                        <span className="text-[10px] text-slate-400">Standard / Market</span>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-emerald-500/30 text-emerald-400 bg-emerald-950/30">
                      ~1-2 Blocks
                    </span>
                  </div>

                  <div className="my-3 py-2 border-y border-slate-850 space-y-1">
                    <div className="text-2xl font-extrabold text-white tabular-nums">
                      {gasEstimates.average.gwei} <span className="text-xs font-normal text-slate-400">Gwei</span>
                    </div>
                    <div className="text-xs text-slate-300 font-semibold tabular-nums">
                      ${gasEstimates.average.cost.usd.toFixed(2)} USD{' '}
                      <span className="text-[11px] text-slate-500 font-normal">
                        ({gasEstimates.average.cost.eth.toFixed(5)} ETH)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-400 mb-4">
                    <div className="flex justify-between">
                      <span>Est. Wait Time:</span>
                      <span className="text-slate-200">{gasEstimates.average.estTime}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Base + Tip:</span>
                      <span className="text-slate-200">{gasEstimates.average.baseFee} + {gasEstimates.average.priorityTip} Gwei</span>
                    </div>
                    <div className="flex justify-between text-emerald-400 font-medium">
                      <span>Reliability:</span>
                      <span>99% inclusion</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500 mb-4 leading-relaxed">
                    {gasEstimates.average.description}
                  </p>

                  <button
                    type="button"
                    onClick={() => setSelectedGasTier('AVERAGE')}
                    className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                      selectedGasTier === 'AVERAGE'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {selectedGasTier === 'AVERAGE' ? '✓ Currently Selected' : 'Select Average Gas'}
                  </button>
                </div>

                {/* 3. Fast Tier */}
                <div className={`p-4 rounded-xl border font-mono transition-all relative ${
                  selectedGasTier === 'FAST'
                    ? 'bg-amber-950/40 border-amber-500 shadow-md ring-1 ring-amber-500/30'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                }`}>
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">🚀</span>
                      <div>
                        <span className="text-sm font-bold text-white block leading-tight">Fast</span>
                        <span className="text-[10px] text-slate-400">Priority / Urgent</span>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-amber-500/30 text-amber-400 bg-amber-950/30">
                      Next Block
                    </span>
                  </div>

                  <div className="my-3 py-2 border-y border-slate-850 space-y-1">
                    <div className="text-2xl font-extrabold text-white tabular-nums">
                      {gasEstimates.fast.gwei} <span className="text-xs font-normal text-slate-400">Gwei</span>
                    </div>
                    <div className="text-xs text-slate-300 font-semibold tabular-nums">
                      ${gasEstimates.fast.cost.usd.toFixed(2)} USD{' '}
                      <span className="text-[11px] text-slate-500 font-normal">
                        ({gasEstimates.fast.cost.eth.toFixed(5)} ETH)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-400 mb-4">
                    <div className="flex justify-between">
                      <span>Est. Wait Time:</span>
                      <span className="text-slate-200">{gasEstimates.fast.estTime}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Base + Tip:</span>
                      <span className="text-slate-200">{gasEstimates.fast.baseFee} + {gasEstimates.fast.priorityTip} Gwei</span>
                    </div>
                    <div className="flex justify-between text-amber-400 font-medium">
                      <span>MEV Protection:</span>
                      <span>High validator tip</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500 mb-4 leading-relaxed">
                    {gasEstimates.fast.description}
                  </p>

                  <button
                    type="button"
                    onClick={() => setSelectedGasTier('FAST')}
                    className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors ${
                      selectedGasTier === 'FAST'
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {selectedGasTier === 'FAST' ? '✓ Currently Selected' : 'Select Fast Gas'}
                  </button>
                </div>

                {/* 4. Custom Tier */}
                <div className={`p-4 rounded-xl border font-mono transition-all relative ${
                  selectedGasTier === 'CUSTOM'
                    ? 'bg-purple-950/40 border-purple-500 shadow-md ring-1 ring-purple-500/30'
                    : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                }`}>
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-base">⚙️</span>
                      <div>
                        <span className="text-sm font-bold text-white block leading-tight">Custom</span>
                        <span className="text-[10px] text-slate-400">Manual Fee Setting</span>
                      </div>
                    </div>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border border-purple-500/30 text-purple-400 bg-purple-950/30">
                      User Defined
                    </span>
                  </div>

                  <div className="my-2 space-y-1.5">
                    <label className="text-[10px] text-slate-400 block">Target Gas Ceiling (Gwei):</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.5"
                        min="5"
                        value={customGasInput}
                        onChange={(e) => {
                          setCustomGasInput(e.target.value);
                          setSelectedGasTier('CUSTOM');
                        }}
                        placeholder={String(gasEstimates.average.gwei)}
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-750 rounded-lg text-white font-mono text-sm focus:outline-hidden focus:border-purple-500"
                      />
                      <span className="absolute right-3 top-2 text-[11px] text-slate-500">Gwei</span>
                    </div>

                    <div className="text-xs text-slate-300 font-semibold tabular-nums pt-1">
                      ${gasEstimates.custom.cost.usd.toFixed(2)} USD{' '}
                      <span className="text-[11px] text-slate-500 font-normal">
                        ({gasEstimates.custom.cost.eth.toFixed(5)} ETH)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-400 mb-3 pt-1">
                    <div className="flex justify-between">
                      <span>Est. Wait Time:</span>
                      <span className="text-slate-200">{gasEstimates.custom.estTime}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Priority Tip:</span>
                      <span className="text-slate-200">2.0 Gwei</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedGasTier('CUSTOM')}
                    className={`w-full py-2 rounded-lg text-xs font-semibold transition-colors mt-2 ${
                      selectedGasTier === 'CUSTOM'
                        ? 'bg-purple-600 text-white shadow-xs'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {selectedGasTier === 'CUSTOM' ? '✓ Custom Active' : 'Apply Custom Gas'}
                  </button>
                </div>
              </div>
            </div>

            {/* Transaction Type Cost Comparison Matrix */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 font-mono">
                  Common Ethereum Action Cost Comparison Matrix
                </h4>
                <span className="text-[11px] text-slate-500 font-mono">
                  Calculated against current ETH price: ${ethPriceUsd.toLocaleString()} USD
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-800 rounded-xl bg-slate-950/60 font-mono text-xs">
                <table className="w-full text-left">
                  <thead className="bg-slate-950/90 text-slate-400 border-b border-slate-800 uppercase text-[10px]">
                    <tr>
                      <th className="py-3 px-4">Transaction / Operation</th>
                      <th className="py-3 px-4 text-right">Gas Limit (Units)</th>
                      <th className="py-3 px-4 text-right">Low ({gasEstimates.low.gwei} Gwei)</th>
                      <th className="py-3 px-4 text-right text-emerald-400">Average ({gasEstimates.average.gwei} Gwei)</th>
                      <th className="py-3 px-4 text-right text-amber-400">Fast ({gasEstimates.fast.gwei} Gwei)</th>
                      <th className="py-3 px-4 text-right">Potential Savings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60 text-slate-300">
                    {[
                      { name: 'Standard ETH Transfer', gas: 21000, desc: 'Simple wallet-to-wallet transfer' },
                      { name: 'ERC-20 Token Transfer (CT, USDT)', gas: 65000, desc: 'CoreToken or stablecoin transfer' },
                      { name: 'Uniswap V3 Token Swap', gas: 120000, desc: 'DEX concentrated liquidity market swap' },
                      { name: 'Uniswap V3 Add / Remove Liquidity', gas: 185000, desc: 'Providing AMM liquidity pair' },
                      { name: 'CoreToken (CT) Stake & Claim Rewards', gas: 82000, desc: 'Staking contract deposit / harvest' },
                      { name: 'Smart Contract Deployment (ERC-20)', gas: 1450000, desc: 'Full OpenZeppelin contract deploy' }
                    ].map((row, idx) => {
                      const lowCostUsd = ((gasEstimates.low.gwei * row.gas) / 1e9) * ethPriceUsd;
                      const avgCostUsd = ((gasEstimates.average.gwei * row.gas) / 1e9) * ethPriceUsd;
                      const fastCostUsd = ((gasEstimates.fast.gwei * row.gas) / 1e9) * ethPriceUsd;
                      const savings = Math.max(0, fastCostUsd - lowCostUsd);

                      return (
                        <tr key={idx} className="hover:bg-slate-900/40">
                          <td className="py-3 px-4">
                            <span className="font-semibold text-white block">{row.name}</span>
                            <span className="text-[10px] text-slate-500">{row.desc}</span>
                          </td>
                          <td className="py-3 px-4 text-right text-slate-400 tabular-nums">
                            {row.gas.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 text-right text-slate-300 tabular-nums">
                            ${lowCostUsd.toFixed(2)}{' '}
                            <span className="text-[10px] text-slate-500">
                              ({((gasEstimates.low.gwei * row.gas) / 1e9).toFixed(5)} ETH)
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-emerald-300 font-semibold tabular-nums">
                            ${avgCostUsd.toFixed(2)}{' '}
                            <span className="text-[10px] text-slate-500">
                              ({((gasEstimates.average.gwei * row.gas) / 1e9).toFixed(5)} ETH)
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-amber-300 font-semibold tabular-nums">
                            ${fastCostUsd.toFixed(2)}{' '}
                            <span className="text-[10px] text-slate-500">
                              ({((gasEstimates.fast.gwei * row.gas) / 1e9).toFixed(5)} ETH)
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right text-blue-400 font-bold tabular-nums">
                            +${savings.toFixed(2)} ({((savings / fastCostUsd) * 100).toFixed(0)}%)
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Interactive Fee Calculator & Cost Optimization Guide */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
              {/* Left Column: Interactive Calculator (7 cols) */}
              <div className="lg:col-span-7 bg-slate-950/70 border border-slate-800 rounded-xl p-5 space-y-4 font-mono">
                <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                  <div className="flex items-center gap-2">
                    <Settings2 className="w-4 h-4 text-cyan-400" />
                    <span className="text-sm font-semibold text-white">Interactive Gas Fee Calculator</span>
                  </div>
                  <span className="text-xs text-slate-500">Estimate custom transactions</span>
                </div>

                {/* Preset Buttons */}
                <div>
                  <label className="text-[11px] text-slate-400 block mb-1.5">Quick Gas Presets:</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { label: 'ETH Send', gas: 21000 },
                      { label: 'Token Transfer', gas: 65000 },
                      { label: 'DEX Swap', gas: 120000 },
                      { label: 'Add Liquidity', gas: 185000 }
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setCalcGasLimit(preset.gas)}
                        className={`py-1.5 px-2 rounded-lg border text-xs transition-colors ${
                          calcGasLimit === preset.gas
                            ? 'bg-indigo-600/30 border-indigo-500 text-indigo-300 font-semibold'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {preset.label} ({preset.gas.toLocaleString()})
                      </button>
                    ))}
                  </div>
                </div>

                {/* Gas Limit Slider & Inputs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">
                      Gas Limit Units: <strong className="text-white tabular-nums">{calcGasLimit.toLocaleString()}</strong>
                    </label>
                    <input
                      type="range"
                      min="21000"
                      max="1500000"
                      step="5000"
                      value={calcGasLimit}
                      onChange={(e) => setCalcGasLimit(parseInt(e.target.value))}
                      className="w-full accent-indigo-500 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] text-slate-400 block mb-1">Target Gas Price (Gwei):</label>
                    <div className="relative">
                      <input
                        type="number"
                        step="0.5"
                        value={calcTargetGwei}
                        onChange={(e) => setCalcTargetGwei(e.target.value)}
                        placeholder={String(activeGas.gwei)}
                        className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-white text-xs placeholder-slate-600 focus:outline-hidden focus:border-indigo-500"
                      />
                      <span className="absolute right-3 top-1.5 text-xs text-slate-500">Gwei</span>
                    </div>
                  </div>
                </div>

                {/* Calculation Result Display */}
                {(() => {
                  const targetGweiNum = parseFloat(calcTargetGwei) > 0 ? parseFloat(calcTargetGwei) : activeGas.gwei;
                  const totalCostEth = (targetGweiNum * calcGasLimit) / 1e9;
                  const totalCostUsd = totalCostEth * ethPriceUsd;
                  const peakCostUsd = ((45 * calcGasLimit) / 1e9) * ethPriceUsd;
                  const savings = Math.max(0, peakCostUsd - totalCostUsd);

                  return (
                    <div className="p-4 bg-slate-900/90 rounded-xl border border-slate-800 space-y-3">
                      <div className="flex justify-between items-center">
                        <span className="text-xs text-slate-400">Total Estimated Network Cost:</span>
                        <div className="text-right">
                          <span className="text-lg font-bold text-white tabular-nums">
                            ${totalCostUsd.toFixed(2)} USD
                          </span>
                          <span className="text-xs text-slate-400 block tabular-nums">
                            ≈ {totalCostEth.toFixed(6)} ETH
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-slate-800 flex justify-between items-center text-xs">
                        <span className="text-slate-500">Savings vs 45 Gwei Peak:</span>
                        <span className="text-emerald-400 font-bold tabular-nums">
                          +${savings.toFixed(2)} saved ({((savings / peakCostUsd) * 100).toFixed(0)}%)
                        </span>
                      </div>
                    </div>
                  );
                })()}
              </div>

              {/* Right Column: Time of Day Cost Optimization Guide (5 cols) */}
              <div className="lg:col-span-5 bg-slate-950/70 border border-slate-800 rounded-xl p-5 space-y-3 font-mono">
                <div className="flex items-center gap-2 pb-2 border-b border-slate-800">
                  <Clock className="w-4 h-4 text-emerald-400" />
                  <span className="text-sm font-semibold text-white">Timing Optimization Guide</span>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  Ethereum block demand fluctuates cyclically based on global financial market hours and decentralized exchange volume.
                </p>

                <div className="space-y-2 pt-1 text-xs">
                  <div className="p-2.5 rounded-lg bg-emerald-950/30 border border-emerald-500/20 text-emerald-300">
                    <span className="font-bold block text-[11px] uppercase tracking-wider text-emerald-400">
                      Lowest Gas Hours (Off-Peak)
                    </span>
                    <span className="text-[11px] text-slate-300 block mt-0.5">
                      02:00 - 06:00 UTC (European/US night). Typical base fees drop 25% - 40% below daily averages.
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-amber-950/30 border border-amber-500/20 text-amber-300">
                    <span className="font-bold block text-[11px] uppercase tracking-wider text-amber-400">
                      Peak Volatility Hours
                    </span>
                    <span className="text-[11px] text-slate-300 block mt-0.5">
                      13:00 - 18:00 UTC (US market open + NY DEX overlap). Spikes up to 35-60 Gwei common.
                    </span>
                  </div>

                  <div className="p-2.5 rounded-lg bg-indigo-950/30 border border-indigo-500/20 text-indigo-300">
                    <span className="font-bold block text-[11px] uppercase tracking-wider text-cyan-400">
                      CoreToken (CT) Synergy
                    </span>
                    <span className="text-[11px] text-slate-300 block mt-0.5">
                      Pairing off-peak gas execution with CT's native -25% trading fee discount achieves maximum cost efficiency.
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
