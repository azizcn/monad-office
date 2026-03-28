import React, { useState } from 'react';
import { useConnect } from 'wagmi';
import useStore from '../store/useStore';

export default function LoginScreen() {
  const { connectors, connect } = useConnect();
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const setSession = useStore(state => state.setSession);

  const handleConnect = async (connector) => {
    if (!topic.trim()) {
      alert("Please enter a project topic first!");
      return;
    }
    
    // Connect Wallet (try using injected connector, or fallback to mock)
    try {
      // For a hackathon without a real wallet, we can mock if it fails
      connect({ connector }, {
        onSuccess(data) {
          finishLogin(data.accounts[0]);
        },
        onError(error) {
          console.log("Wallet connect failed, using mock wallet.", error);
          finishLogin(`0xMockWallet_${Math.floor(Math.random() * 10000)}`);
        }
      });
    } catch (e) {
        console.log("Connect error:", e);
        finishLogin(`0xMockWallet_${Math.floor(Math.random() * 10000)}`);
    }
  };
  
  const handleMockLogin = () => {
      if (!topic.trim()) {
        alert("Please enter a project topic first!");
        return;
      }
      finishLogin(`0xMockWallet_${Math.floor(Math.random() * 1000000)}`);
  };

  const finishLogin = async (walletAddress) => {
    setLoading(true);
    try {
        const res = await fetch("http://localhost:8000/session", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ wallet: walletAddress, topic })
        });
        const data = await res.json();
        if (data.status === "ok") {
            localStorage.setItem("monad_wallet", walletAddress);
            localStorage.setItem("monad_topic", topic);
            setSession(walletAddress, topic);
        }
    } catch (e) {
        console.error("Backend error:", e);
        alert("Could not connect to backend.");
    } finally {
        setLoading(false);
    }
  };

  return (
    <div className="w-screen h-screen flex items-center justify-center bg-gradient-to-br from-[#12002b] via-[#0A0A0A] to-[#250d4d] text-white">
      <div className="bg-black/40 backdrop-blur-xl border border-white/10 p-10 rounded-2xl shadow-2xl max-w-md w-full">
        <h1 className="text-4xl font-bold mb-2 text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-cyan-400">
          Monad Office
        </h1>
        <p className="text-gray-400 mb-8 font-light">
          Enter the matrix. Set up your AI developer squad in minutes.
        </p>
        
        <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Project Topic</label>
              <input
                type="text"
                placeholder="e.g. DeFi Lending Protocol"
                value={topic}
                onChange={e => setTopic(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-4 py-3 text-white focus:outline-none focus:ring-2 focus:ring-purple-500 transition-all placeholder-white/20"
              />
            </div>
            
            <div className="pt-4 space-y-3">
              {connectors.filter(c => c.id === 'injected' || c.name === 'MetaMask').map((connector) => (
                <button
                  key={connector.uid}
                  onClick={() => handleConnect(connector)}
                  disabled={loading}
                  className="w-full bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-medium py-3 px-4 rounded-lg shadow-lg shadow-purple-500/20 transition-all active:scale-95"
                >
                  {loading ? 'Entering...' : `Connect ${connector.name}`}
                </button>
              ))}
              <button
                  onClick={handleMockLogin}
                  disabled={loading}
                  className="w-full bg-white/5 hover:bg-white/10 border border-white/10 text-white font-medium py-3 px-4 rounded-lg overflow-hidden transition-all active:scale-95"
                >
                  {loading ? 'Entering...' : 'Mock Login (Hackathon Mode)'}
              </button>
            </div>
        </div>
      </div>
    </div>
  );
}
