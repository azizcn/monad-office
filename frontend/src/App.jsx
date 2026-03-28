import { useEffect } from 'react';
import { WagmiProvider, createConfig, http } from 'wagmi';
import { mainnet } from 'wagmi/chains';
import { injected } from 'wagmi/connectors';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import useStore from './store/useStore';
import LoginScreen from './components/LoginScreen';
import Dashboard from './components/Dashboard';
import Scene from './components/Scene';

const queryClient = new QueryClient();

export const config = createConfig({
  chains: [mainnet],
  connectors: [injected()],
  transports: {
    [mainnet.id]: http(),
  },
});

function AppContent() {
  const wallet          = useStore(state => state.wallet);
  const setSession      = useStore(state => state.setSession);
  const setAgents       = useStore(state => state.setAgents);
  const setGlobalMode   = useStore(state => state.setGlobalMode);
  const loadAdminConfig = useStore(state => state.loadAdminConfig);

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
              const mappedAgents = data.agents.map(a => ({
                name: a.name, position: a.position, mode: a.mode, speech: a.speech ?? '',
              }));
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
