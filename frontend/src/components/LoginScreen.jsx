import React, { useState, useEffect } from 'react';
import { useConnect } from 'wagmi';
import useStore from '../store/useStore';
import { Rocket, Shield, Cpu, ArrowRight, Loader2 } from 'lucide-react';

export default function LoginScreen() {
  const { connectors, connect } = useConnect();
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const setSession = useStore(state => state.setSession);

  // Safety timeout for loading state
  useEffect(() => {
    let timer;
    if (loading) {
      timer = setTimeout(() => {
        setLoading(false);
        setErrorMsg('Connection request timed out. Please try again.');
      }, 15000); // 15s timeout
    }
    return () => clearTimeout(timer);
  }, [loading]);

  const handleConnect = async (connector) => {
    if (!topic.trim()) {
      setErrorMsg("Please define your project mission first!");
      return;
    }
    
    setLoading(true);
    setErrorMsg(null);
    try {
      connect({ connector }, {
        onSuccess(data) {
          finishLogin(data.accounts[0]);
        },
        onError(error) {
          console.error("Wallet connect failed:", error);
          setErrorMsg("Wallet connection failed. Using mock wallet instead.");
          // Fallback to mock for hackathon demo
          setTimeout(() => finishLogin(`0xMockWallet_${Math.floor(Math.random() * 10000)}`), 1000);
        }
      });
    } catch (e) {
        console.error("Connect error:", e);
        finishLogin(`0xMockWallet_${Math.floor(Math.random() * 10000)}`);
    }
  };
  
  const handleMockLogin = () => {
      if (!topic.trim()) {
        setErrorMsg("Please define your project mission first!");
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      // Simulating a small delay for "premium" feel
      setTimeout(() => {
        finishLogin(`0xMockWallet_${Math.floor(Math.random() * 1000000)}`);
      }, 800);
  };

  const finishLogin = async (walletAddress) => {
    try {
        const res = await fetch("http://127.0.0.1:8000/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ wallet: walletAddress, topic })
        });
        const data = await res.json();
        if (data.status === "ok") {
            setSession(walletAddress, topic);
        } else {
            setSession(walletAddress, topic); // Fallback
        }
    } catch (e) {
        console.error("Backend error:", e);
        setSession(walletAddress, topic); // hackathon fallback
    } finally {
        setLoading(false);
    }
  };

  const primaryConnector = connectors.find(c => c.name === 'MetaMask') || connectors[0];

  return (
    <div className="w-screen h-screen flex items-center justify-center bg-[#05060b] text-white relative overflow-hidden font-sans">
      {/* Dynamic Background */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full h-full opacity-30 pointer-events-none" 
           style={{ 
             backgroundImage: 'radial-gradient(circle at center, #1e1b4b 0%, transparent 70%), radial-gradient(rgba(255,255,255,0.03) 1.5px, transparent 1.5px)', 
             backgroundSize: '100% 100%, 40px 40px' 
           }} />
      
      {/* Animated Glows */}
      <div className="absolute top-[-20%] left-[-10%] w-[60%] h-[60%] bg-purple-600/10 blur-[150px] rounded-full animate-pulse" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-blue-600/10 blur-[150px] rounded-full animate-pulse" style={{ animationDelay: '1s' }} />

      <div className="max-w-md w-full relative z-10 px-6">
        {/* Logo Section */}
        <div className="flex flex-col items-center mb-10">
          <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-indigo-600 rounded-3xl flex items-center justify-center shadow-[0_0_30px_rgba(139,92,246,0.25)] border border-white/20 mb-6 group transition-transform hover:rotate-6">
            <Cpu className="w-10 h-10 text-white group-hover:scale-110 transition-transform" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-2 text-center bg-clip-text text-transparent bg-gradient-to-b from-white to-white/60">
            Monad Office
          </h1>
          <p className="text-gray-400 text-center font-medium opacity-80">
            Next-Gen AI Workspace for Web3 Developers
          </p>
        </div>

        {/* Action Card */}
        <div className="bg-[#0c0d15]/80 backdrop-blur-xl border border-white/10 rounded-[2.5rem] p-8 shadow-2xl overflow-hidden relative">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-purple-500 to-transparent opacity-50" />
          
          <div className="space-y-6">
            {/* Input Field */}
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-purple-400 tracking-[0.2em] uppercase ml-1">
                Project Mission
              </label>
              <div className="relative">
                <input
                  type="text"
                  placeholder="e.g. Building the future of L1s..."
                  value={topic}
                  onChange={e => {
                    setTopic(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  className="w-full bg-white/[0.04] border border-white/10 rounded-2xl px-5 py-4 text-white placeholder:text-white/20 focus:outline-none focus:border-purple-500/50 focus:bg-white/[0.07] transition-all text-sm font-medium"
                />
              </div>
            </div>

            {/* Error Message */}
            {errorMsg && (
                <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs font-semibold text-center animate-shake">
                    {errorMsg}
                </div>
            )}

            {/* Actions */}
            <div className="space-y-3 pt-2">
              <button
                disabled={loading}
                onClick={() => handleConnect(primaryConnector)}
                className="group relative w-full h-14 bg-white text-black rounded-2xl font-bold flex items-center justify-center overflow-hidden transition-all active:scale-95 disabled:opacity-50 disabled:active:scale-100"
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                ) : (
                  <>
                    Connect Wallet
                    <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </button>

              <button
                disabled={loading}
                onClick={handleMockLogin}
                className="w-full h-14 bg-white/[0.02] hover:bg-white/[0.05] border border-white/10 text-gray-300 rounded-2xl text-xs font-bold transition-all active:scale-95 disabled:opacity-30 disabled:active:scale-100 flex items-center justify-center gap-2"
              >
                {loading ? "Initializing Workspace..." : (
                    <>
                        <Rocket className="w-3.5 h-3.5 opacity-60" />
                        Enter as Guest (Hacker Mode)
                    </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="mt-8 flex flex-col items-center gap-4">
          <div className="px-4 py-1.5 bg-purple-500/5 border border-purple-500/20 rounded-full flex items-center gap-2">
            <Shield className="w-3 h-3 text-purple-400" />
            <span className="text-[10px] font-bold text-purple-400/80 uppercase tracking-widest">Monad Testnet-Ready</span>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-4px); }
          75% { transform: translateX(4px); }
        }
        .animate-shake {
          animation: shake 0.2s ease-in-out infinite alternate;
          animation-iteration-count: 2;
        }
      `}</style>
    </div>
  );
}
