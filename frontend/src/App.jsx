import { useEffect, useCallback } from 'react';
import { WagmiProvider, createConfig, http, useAccount, useDisconnect } from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';
import { defineChain } from 'viem';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useStore from './store/useStore';
import LoginScreen from './components/LoginScreen';
import Dashboard from './components/Dashboard';
import Scene from './components/Scene';

const queryClient = new QueryClient();

export const monadTestnet = defineChain({
  id: 10143,
  name: 'Monad Testnet',
  nativeCurrency: { name: 'MON', symbol: 'MON', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://testnet-rpc.monad.xyz/'] },
  },
  blockExplorers: {
    default: { name: 'MonadExplorer', url: 'https://testnet.monadexplorer.com/' },
  },
});

export const config = createConfig({
  chains: [monadTestnet],
  connectors: [injected()],
  transports: {
    [monadTestnet.id]: http(),
  },
});

function AppContent() {
  const wallet          = useStore(state => state.wallet);
  const setSession      = useStore(state => state.setSession);
  const setAgents       = useStore(state => state.setAgents);
  const setGlobalMode   = useStore(state => state.setGlobalMode);
  const loadAdminConfig = useStore(state => state.loadAdminConfig);
  const resetAdventure   = useStore(state => state.resetAdventure);

  const { address, isConnected } = useAccount();
  const { disconnect } = useDisconnect();

  // Sync Wagmi account with Store
  useEffect(() => {
    if (isConnected && address && wallet !== address) {
      // If connected via Wagmi but store is different, sync
      // Note: We might need a topic to call setSession properly
      const savedTopic = localStorage.getItem('monad_topic') || 'New Project';
      setSession(address, savedTopic);
    } else if (!isConnected && wallet && !wallet.startsWith('0xMock')) {
      // If disconnected in Wagmi but store still has a real wallet, clear store
      resetAdventure();
    }
  }, [isConnected, address, wallet, setSession, resetAdventure]);

  // Admin config + CEO chair yükle
  useEffect(() => {
    loadAdminConfig();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-login
  useEffect(() => {
    const savedWallet = localStorage.getItem('monad_wallet');
    const savedTopic  = localStorage.getItem('monad_topic');
    if (savedWallet && savedTopic && !wallet) {
      fetch(`http://localhost:8000/session/${savedWallet}`)
        .then(res => res.json())
        .then(data => {
          if (!data.error) {
            setSession(data.wallet, data.topic);
            if (data.agents && data.agents.length > 0) {
              const currentAgents = useStore.getState().agents;
              const mappedAgents = data.agents.map(a => {
                const existing = currentAgents.find(ca => ca.name === a.name);
                return {
                  ...(existing ?? {}),
                  name: a.name,
                  position: a.position,
                  mode: a.mode,
                  speech: a.speech ?? '',
                };
              });
              setAgents(mappedAgents);
              setGlobalMode(data.agents[0].mode);
            }
          } else {
            setSession(savedWallet, savedTopic);
          }
        }).catch(err => {
          console.error('Session yüklenemedi:', err);
          setSession(savedWallet, savedTopic);
        });
    }
  }, [wallet, setSession, setAgents, setGlobalMode]);

  if (!wallet) return <LoginScreen />;

  return (
    <div style={{
      display: 'flex', width: '100vw', height: '100vh',
      background: '#080c18', overflow: 'hidden', color: '#fff',
      fontFamily: "'Inter', 'Segoe UI', system-ui, sans-serif",
    }}>
      <div style={{ flex: 1, position: 'relative', minWidth: 0 }}>
        <Scene />
      </div>
      <Dashboard />
    </div>
  );
}

function App() {
  return (
    <WagmiProvider config={config}>
      <QueryClientProvider client={queryClient}>
        <AppContent />
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export default App;
