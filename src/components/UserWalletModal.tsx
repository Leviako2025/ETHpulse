import React, { useState } from 'react';
import { 
  X, Copy, Check, ExternalLink, ArrowUpRight, ArrowDownLeft, ShieldCheck, 
  Wallet, RefreshCw, AlertCircle, Sparkles, Mail, QrCode, Smartphone, 
  CheckCircle2, LogOut, UserCheck, Shield, ChevronRight, Lock
} from 'lucide-react';
import { UserPortfolio, UserAuthSession } from '../types/token';

interface UserWalletModalProps {
  isOpen: boolean;
  onClose: () => void;
  walletAddress: string;
  onSetWalletAddress: (addr: string) => void;
  isMetaMaskConnected: boolean;
  onConnectMetaMask: () => void;
  portfolio: UserPortfolio;
  onRefillFaucet: () => void;
  onSendTokens: (asset: string, recipient: string, amount: number) => { success: boolean; message: string };
  authSession: UserAuthSession;
  onRegisterWithGmail: (email: string, name?: string) => void;
  onSignOutGmail: () => void;
}

export const UserWalletModal: React.FC<UserWalletModalProps> = ({
  isOpen,
  onClose,
  walletAddress,
  onSetWalletAddress,
  isMetaMaskConnected,
  onConnectMetaMask,
  portfolio,
  onRefillFaucet,
  onSendTokens,
  authSession,
  onRegisterWithGmail,
  onSignOutGmail
}) => {
  const [activeTab, setActiveTab] = useState<'auth' | 'balances' | 'send' | 'receive'>('auth');
  const [copied, setCopied] = useState(false);
  const [faucetLoading, setFaucetLoading] = useState(false);
  const [faucetSuccess, setFaucetSuccess] = useState(false);

  // Web3 Wallet App Connection State
  const [selectedWalletProvider, setSelectedWalletProvider] = useState<'METAMASK' | 'COINBASE' | 'WALLETCONNECT' | 'DEV'>('METAMASK');
  const [walletConnectQrOpen, setWalletConnectQrOpen] = useState(false);
  const [isWalletConnecting, setIsWalletConnecting] = useState(false);

  // Gmail registration form state
  const [gmailInput, setGmailInput] = useState('pjmiranda207@gmail.com');
  const [userNameInput, setUserNameInput] = useState('PJ Miranda');
  const [gmailSuccessMsg, setGmailSuccessMsg] = useState<string | null>(null);

  // Send form state
  const [sendAsset, setSendAsset] = useState<'ETH' | 'CT' | 'USDT'>('ETH');
  const [sendRecipient, setSendRecipient] = useState('');
  const [sendAmount, setSendAmount] = useState('');
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendSuccess, setSendSuccess] = useState<string | null>(null);

  if (!isOpen) return null;

  const copyAddress = () => {
    navigator.clipboard.writeText(walletAddress);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleFaucetClick = () => {
    setFaucetLoading(true);
    setTimeout(() => {
      onRefillFaucet();
      setFaucetLoading(false);
      setFaucetSuccess(true);
      setTimeout(() => setFaucetSuccess(false), 3000);
    }, 600);
  };

  // Connect Web3 Wallet Provider (MetaMask, Coinbase, or WalletConnect)
  const handleConnectProvider = (provider: 'METAMASK' | 'COINBASE' | 'WALLETCONNECT' | 'DEV') => {
    setSelectedWalletProvider(provider);
    setIsWalletConnecting(true);

    if (provider === 'METAMASK') {
      onConnectMetaMask();
      setTimeout(() => setIsWalletConnecting(false), 800);
    } else if (provider === 'COINBASE') {
      setTimeout(() => {
        onSetWalletAddress('0x53d284357ec70cE289D6D64134DfAc8E511c8a3D');
        setIsWalletConnecting(false);
      }, 700);
    } else if (provider === 'WALLETCONNECT') {
      setWalletConnectQrOpen(true);
      setIsWalletConnecting(false);
    } else {
      // Dev Sandbox account
      onSetWalletAddress('0x71a56bc22998a44d852a3b984180801249b6b92b');
      setIsWalletConnecting(false);
    }
  };

  const handleSimulateWalletConnectScan = () => {
    onSetWalletAddress('0x90e63c3d53E0Ea496845b7a03ec757962b7677F6');
    setWalletConnectQrOpen(false);
  };

  const handleRegisterGmailSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailInput.trim() || !gmailInput.includes('@')) return;

    onRegisterWithGmail(gmailInput.trim(), userNameInput.trim() || undefined);
    setGmailSuccessMsg('🎉 Successfully registered via Gmail! +250 CT Welcome Airdrop credited to your portfolio.');
    setTimeout(() => setGmailSuccessMsg(null), 5000);
  };

  const handleSendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);
    setSendSuccess(null);

    const amountNum = parseFloat(sendAmount);
    if (!amountNum || amountNum <= 0) {
      setSendError('Please enter a valid transfer amount greater than 0.');
      return;
    }

    if (!/^0x[a-fA-F0-9]{40}$/.test(sendRecipient.trim())) {
      setSendError('Invalid Ethereum address format (must start with 0x and be 42 characters).');
      return;
    }

    let currentBalance = 0;
    if (sendAsset === 'ETH') currentBalance = portfolio.demoEthBalance;
    else if (sendAsset === 'CT') currentBalance = portfolio.demoCtBalance;
    else if (sendAsset === 'USDT') currentBalance = portfolio.demoUsdtBalance;

    if (amountNum > currentBalance) {
      setSendError(`Insufficient balance. You have ${currentBalance.toLocaleString()} ${sendAsset}.`);
      return;
    }

    const res = onSendTokens(sendAsset, sendRecipient.trim(), amountNum);
    if (res.success) {
      setSendSuccess(res.message);
      setSendAmount('');
      setSendRecipient('');
    } else {
      setSendError(res.message);
    }
  };

  const getAvailableBalance = (asset: 'ETH' | 'CT' | 'USDT') => {
    if (asset === 'ETH') return portfolio.demoEthBalance;
    if (asset === 'CT') return portfolio.demoCtBalance;
    return portfolio.demoUsdtBalance;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-xs">
      <div 
        className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-slate-950/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400">
              <Wallet className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-white">EtherPulse Web3 & Gmail Portal</h3>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-950/80 text-emerald-400 border border-emerald-500/30">
                  {authSession.isRegistered ? 'Gmail Verified' : 'Web3 Ready'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono">Ethereum Mainnet & Sepolia Testnet</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Address & Identity Bar */}
        <div className="p-4 bg-slate-950/60 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 font-mono text-xs">
          <div>
            <div className="flex items-center gap-1.5 text-slate-400 text-[11px]">
              <span>Connected Web3 Wallet:</span>
              <span className="text-emerald-400 font-semibold">{isMetaMaskConnected ? 'MetaMask' : 'Connected'}</span>
            </div>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="text-white font-semibold">
                {walletAddress.slice(0, 10)}...{walletAddress.slice(-8)}
              </span>
              <button
                onClick={copyAddress}
                className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
                title="Copy Address"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
              <a
                href={`https://etherscan.io/address/${walletAddress}`}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800 transition-colors"
                title="View on Etherscan"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Testnet Faucet Button */}
          <button
            onClick={handleFaucetClick}
            disabled={faucetLoading}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold rounded-lg transition-colors whitespace-nowrap shadow-xs text-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${faucetLoading ? 'animate-spin' : ''}`} />
            <span>{faucetSuccess ? 'Tokens Added!' : 'Request Faucet Tokens'}</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-slate-800 bg-slate-950/30 overflow-x-auto">
          <button
            onClick={() => setActiveTab('auth')}
            className={`flex-1 py-2.5 px-3 text-xs font-semibold font-mono border-b-2 whitespace-nowrap transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === 'auth' ? 'border-indigo-500 text-white bg-slate-900' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Mail className="w-3.5 h-3.5 text-cyan-400" />
            <span>Web3 & Gmail</span>
          </button>
          <button
            onClick={() => setActiveTab('balances')}
            className={`flex-1 py-2.5 px-3 text-xs font-semibold font-mono border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'balances' ? 'border-indigo-500 text-white bg-slate-900' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Balances ({portfolio.demoCtBalance.toLocaleString()} CT)
          </button>
          <button
            onClick={() => setActiveTab('send')}
            className={`flex-1 py-2.5 px-3 text-xs font-semibold font-mono border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'send' ? 'border-indigo-500 text-white bg-slate-900' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Send Assets
          </button>
          <button
            onClick={() => setActiveTab('receive')}
            className={`flex-1 py-2.5 px-3 text-xs font-semibold font-mono border-b-2 whitespace-nowrap transition-colors ${
              activeTab === 'receive' ? 'border-indigo-500 text-white bg-slate-900' : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Receive Address
          </button>
        </div>

        {/* Tab 1: Web3 Wallet & Gmail Auth */}
        {activeTab === 'auth' && (
          <div className="p-5 space-y-5">
            {gmailSuccessMsg && (
              <div className="p-3 bg-emerald-950/60 border border-emerald-500/40 rounded-xl text-xs text-emerald-300 flex items-center gap-2 font-mono">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{gmailSuccessMsg}</span>
              </div>
            )}

            {/* Part 1: Connect to Web3 Wallet App */}
            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-indigo-400" />
                  <span className="font-semibold text-white">Connect Web3 Wallet App</span>
                </div>
                <span className="text-[11px] text-slate-400">Sepolia & Mainnet</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                {/* MetaMask */}
                <button
                  type="button"
                  onClick={() => handleConnectProvider('METAMASK')}
                  className={`p-3 rounded-lg border text-center transition-all flex flex-col items-center gap-1.5 ${
                    selectedWalletProvider === 'METAMASK'
                      ? 'bg-indigo-600/20 border-indigo-500 text-white font-semibold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-amber-500/20 flex items-center justify-center text-amber-400 font-bold text-xs">
                    🦊
                  </div>
                  <span className="text-[11px]">MetaMask</span>
                </button>

                {/* Coinbase Wallet */}
                <button
                  type="button"
                  onClick={() => handleConnectProvider('COINBASE')}
                  className={`p-3 rounded-lg border text-center transition-all flex flex-col items-center gap-1.5 ${
                    selectedWalletProvider === 'COINBASE'
                      ? 'bg-indigo-600/20 border-indigo-500 text-white font-semibold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 font-bold text-xs">
                    🔵
                  </div>
                  <span className="text-[11px]">Coinbase</span>
                </button>

                {/* WalletConnect (Mobile Web3 Apps) */}
                <button
                  type="button"
                  onClick={() => handleConnectProvider('WALLETCONNECT')}
                  className={`p-3 rounded-lg border text-center transition-all flex flex-col items-center gap-1.5 ${
                    selectedWalletProvider === 'WALLETCONNECT'
                      ? 'bg-indigo-600/20 border-indigo-500 text-white font-semibold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-cyan-500/20 flex items-center justify-center text-cyan-400 font-bold text-xs">
                    📲
                  </div>
                  <span className="text-[11px]">WalletConnect</span>
                </button>

                {/* Dev Sandbox Account */}
                <button
                  type="button"
                  onClick={() => handleConnectProvider('DEV')}
                  className={`p-3 rounded-lg border text-center transition-all flex flex-col items-center gap-1.5 ${
                    selectedWalletProvider === 'DEV'
                      ? 'bg-indigo-600/20 border-indigo-500 text-white font-semibold'
                      : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400 font-bold text-xs">
                    ⚡
                  </div>
                  <span className="text-[11px]">Dev Sandbox</span>
                </button>
              </div>

              {/* WalletConnect QR Modal simulation */}
              {walletConnectQrOpen && (
                <div className="p-4 bg-slate-900 rounded-lg border border-indigo-500/40 text-center space-y-3">
                  <span className="font-semibold text-white block">Scan with your Mobile Web3 Wallet App</span>
                  <div className="w-32 h-32 bg-white p-2 rounded-lg mx-auto flex items-center justify-center text-slate-900 font-bold text-xs">
                    [WalletConnect QR]
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Supports Trust Wallet, Rainbow, Zerion, Phantom, and MetaMask Mobile.
                  </p>
                  <button
                    type="button"
                    onClick={handleSimulateWalletConnectScan}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs rounded font-semibold"
                  >
                    Confirm Mobile App Connection
                  </button>
                </div>
              )}
            </div>

            {/* Part 2: Register via Gmail */}
            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 space-y-3 font-mono text-xs">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                <div className="flex items-center gap-2">
                  <div className="w-5 h-5 rounded-full bg-red-500/20 flex items-center justify-center text-red-400 text-xs font-bold">
                    G
                  </div>
                  <span className="font-semibold text-white">Register via Gmail Account</span>
                </div>
                {authSession.isRegistered ? (
                  <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950 text-emerald-400 border border-emerald-500/30">
                    Linked & Verified
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400">
                    +250 CT Welcome Airdrop
                  </span>
                )}
              </div>

              {authSession.isRegistered ? (
                /* Authenticated Gmail Card */
                <div className="p-3 bg-slate-900 rounded-lg border border-emerald-500/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-500 to-cyan-500 flex items-center justify-center text-white font-bold text-sm">
                        {(authSession.name || authSession.email || 'U').slice(0, 1).toUpperCase()}
                      </div>
                      <div>
                        <span className="font-sans font-bold text-white block">{authSession.name || 'Verified User'}</span>
                        <span className="text-slate-400 text-[11px] flex items-center gap-1">
                          <Mail className="w-3 h-3 text-cyan-400" />
                          {authSession.email}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={onSignOutGmail}
                      className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded flex items-center gap-1 text-[11px]"
                    >
                      <LogOut className="w-3 h-3" />
                      <span>Sign Out</span>
                    </button>
                  </div>

                  <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
                    <div className="flex justify-between">
                      <span>Account Status:</span>
                      <span className="text-emerald-400 font-semibold">Tier 2 Gmail Verified</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Linked Web3 Wallet:</span>
                      <span className="text-slate-200">{walletAddress.slice(0, 8)}...{walletAddress.slice(-6)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Welcome Bonus:</span>
                      <span className="text-cyan-400 font-semibold">+250 CT Claimed</span>
                    </div>
                  </div>
                </div>
              ) : (
                /* Registration Form */
                <form onSubmit={handleRegisterGmailSubmit} className="space-y-3">
                  <p className="text-[11px] text-slate-400 leading-relaxed font-sans">
                    Register with your Gmail to link your decentralized Web3 wallet address, unlock automated gas subsidies, and claim an instant 250 CT welcome airdrop.
                  </p>

                  <div className="space-y-2">
                    <div>
                      <label className="text-slate-400 block mb-1">Your Gmail Address:</label>
                      <input
                        type="email"
                        required
                        value={gmailInput}
                        onChange={(e) => setGmailInput(e.target.value)}
                        placeholder="you@gmail.com"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-white placeholder-slate-600 focus:outline-hidden focus:border-indigo-500"
                      />
                    </div>

                    <div>
                      <label className="text-slate-400 block mb-1">Display Name:</label>
                      <input
                        type="text"
                        value={userNameInput}
                        onChange={(e) => setUserNameInput(e.target.value)}
                        placeholder="e.g. PJ Miranda"
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-white placeholder-slate-600 focus:outline-hidden focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white font-semibold rounded-lg transition-all flex items-center justify-center gap-2 shadow-xs"
                  >
                    <div className="w-4 h-4 rounded-full bg-white flex items-center justify-center text-slate-900 font-bold text-[10px]">
                      G
                    </div>
                    <span>Register & Link via Gmail (+250 CT Bonus)</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Tab 2: Balances */}
        {activeTab === 'balances' && (
          <div className="p-5 space-y-4 font-mono text-xs">
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">Demo ETH</span>
                <span className="text-base font-bold text-white mt-0.5 block tabular-nums">
                  {portfolio.demoEthBalance.toFixed(4)}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  ≈ ${(portfolio.demoEthBalance * 3142.5).toFixed(2)}
                </span>
              </div>

              <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">CoreToken (CT)</span>
                <span className="text-base font-bold text-cyan-400 mt-0.5 block tabular-nums">
                  {portfolio.demoCtBalance.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  ≈ ${(portfolio.demoCtBalance * 2.48).toFixed(2)}
                </span>
              </div>

              <div className="p-3 bg-slate-950/60 rounded-lg border border-slate-800">
                <span className="text-[11px] text-slate-500 block">Demo USDT</span>
                <span className="text-base font-bold text-emerald-400 mt-0.5 block tabular-nums">
                  {portfolio.demoUsdtBalance.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">
                  ≈ ${portfolio.demoUsdtBalance.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Other Tokens */}
            <div className="border border-slate-800 rounded-lg overflow-hidden">
              <div className="px-3 py-2 bg-slate-950/40 text-[11px] text-slate-400 border-b border-slate-800">
                Holding Assets (Testnet)
              </div>
              <div className="divide-y divide-slate-800/60">
                {Object.entries(portfolio.otherTokenBalances).map(([sym, bal]) => (
                  <div key={sym} className="flex justify-between p-3 hover:bg-slate-800/30">
                    <span className="text-white font-medium">{sym}</span>
                    <span className="text-slate-300 tabular-nums">{bal.toLocaleString()} {sym}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3 bg-indigo-950/30 border border-indigo-500/20 rounded-lg text-indigo-300">
              <div className="flex items-center gap-1.5 font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                <span>CoreToken (CT) Utility Perks:</span>
              </div>
              <p className="mt-1 text-[11px] text-indigo-200/80 leading-relaxed font-sans">
                Holding CT grants a 25% discount on all DEX trade execution fees and unlocks automated limit order execution.
              </p>
            </div>
          </div>
        )}

        {/* Tab 3: Send */}
        {activeTab === 'send' && (
          <form onSubmit={handleSendSubmit} className="p-5 space-y-4 text-xs font-mono">
            <div>
              <label className="text-slate-400 block mb-1">Select Asset to Send:</label>
              <div className="flex gap-2">
                {(['ETH', 'CT', 'USDT'] as const).map((ast) => (
                  <button
                    type="button"
                    key={ast}
                    onClick={() => {
                      setSendAsset(ast);
                      setSendError(null);
                    }}
                    className={`flex-1 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                      sendAsset === ast
                        ? 'bg-indigo-600/30 border-indigo-500/50 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ast}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-slate-400">Recipient Address (0x...):</label>
                <button
                  type="button"
                  onClick={() => setSendRecipient('0x1a9C8182C09F50C8318d769245beA52c32BE35BC')}
                  className="text-[10px] text-indigo-400 hover:underline"
                >
                  Use Timelock Vault
                </button>
              </div>
              <input
                type="text"
                value={sendRecipient}
                onChange={(e) => {
                  setSendRecipient(e.target.value);
                  setSendError(null);
                }}
                placeholder="0x..."
                className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-xs placeholder-slate-600 focus:outline-hidden focus:border-indigo-500"
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1">
                <label className="text-slate-400">Amount:</label>
                <span className="text-[11px] text-slate-400">
                  Available: <strong className="text-white tabular-nums">{getAvailableBalance(sendAsset).toLocaleString()} {sendAsset}</strong>
                </span>
              </div>
              <div className="relative">
                <input
                  type="number"
                  step="any"
                  value={sendAmount}
                  onChange={(e) => {
                    setSendAmount(e.target.value);
                    setSendError(null);
                  }}
                  placeholder="0.0"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-white text-xs placeholder-slate-600 focus:outline-hidden focus:border-indigo-500"
                />
                <button
                  type="button"
                  onClick={() => setSendAmount(String(getAvailableBalance(sendAsset)))}
                  className="absolute right-2 top-2 px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-[10px] text-indigo-300 rounded font-semibold"
                >
                  MAX
                </button>
              </div>
            </div>

            {sendError && (
              <div className="p-2.5 bg-rose-950/40 border border-rose-500/30 rounded-lg text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{sendError}</span>
              </div>
            )}

            {sendSuccess && (
              <div className="p-2.5 bg-emerald-950/40 border border-emerald-500/30 rounded-lg text-emerald-300 text-xs flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{sendSuccess}</span>
              </div>
            )}

            <div className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800/80 text-[11px] text-slate-400 flex justify-between">
              <span>Estimated Network Gas:</span>
              <span className="text-slate-300">~21,000 gas (0.00042 ETH)</span>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold rounded-lg text-xs transition-colors shadow-xs"
            >
              Sign & Broadcast Demo Transfer
            </button>
          </form>
        )}

        {/* Tab 4: Receive */}
        {activeTab === 'receive' && (
          <div className="p-5 text-center space-y-4">
            <div className="p-6 bg-slate-950 rounded-xl border border-slate-800 inline-block mx-auto">
              <div className="w-36 h-36 bg-white p-2 rounded-lg mx-auto flex items-center justify-center">
                <div className="w-full h-full border-4 border-slate-900 border-dashed rounded flex items-center justify-center text-slate-900 text-xs font-mono font-bold">
                  [ETH QR]
                </div>
              </div>
              <span className="text-[11px] text-slate-400 font-mono mt-3 block">
                Scan to receive ETH, CT, & ERC-20
              </span>
            </div>

            <div className="p-3 bg-slate-950/60 border border-slate-800 rounded-lg text-xs font-mono select-all text-white">
              {walletAddress}
            </div>

            <button
              onClick={copyAddress}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg transition-colors font-mono"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Address Copied' : 'Copy Wallet Address'}</span>
            </button>
          </div>
        )}

        {/* Safety Disclaimer */}
        <div className="px-6 py-3 bg-slate-950/90 border-t border-slate-800 text-[11px] text-slate-500 font-mono text-center">
          Notice: EtherPulse operates on simulated demo testnet balances. No real funds or blockchain gas required.
        </div>
      </div>
    </div>
  );
};
