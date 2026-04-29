/**
 * useWebSocket.js — tek WebSocket bağlantısı, tüm mesaj tiplerini işler:
 *  - 'history'  → chatHistory state
 *  - 'speech'   → agentSpeech + chatHistory
 *  - 'state'    → agent position/mode
 *
 * wsRef store aracılığıyla ChatPanel'den sendUserMessage için kullanılır.
 */
import { useEffect, useRef } from 'react';
import useStore from '../store/useStore';

export function useWebSocket() {
  const wallet             = useStore(state => state.wallet);
  const updateAgentState   = useStore(state => state.updateAgentState);
  const updateAgentSpeech  = useStore(state => state.updateAgentSpeech);
  const updateAgentFull    = useStore(state => state.updateAgentFull);
  const addChatMessage     = useStore(state => state.addChatMessage);
  const setChatHistory     = useStore(state => state.setChatHistory);
  const wsRef              = useStore(state => state.wsRef);  // { current: WebSocket|null }
  const localWsRef         = useRef(null);

  useEffect(() => {
    if (!wallet) return;

    let reconnectTimer;
    let isClosing = false;

    const connect = () => {
      if (isClosing) return;
      const ws = new WebSocket(`ws://127.0.0.1:8000/ws/${wallet}`);
      localWsRef.current = ws;
      wsRef.current = ws;

      ws.onopen = () => {
        if (!isClosing) console.log('[WS] Bağlantı kuruldu ✓');
        else ws.close();
      };

      ws.onmessage = (event) => {
        if (isClosing) return;
        try {
          const data = JSON.parse(event.data);

          if (data.type === 'history') {
            const mapped = (data.messages || []).map((m, i) => ({
              id: i,
              role: m.role === 'user' ? 'user' : 'agent',
              agent_name: m.agent_name,
              text: m.content,
              ts: m.timestamp,
            }));
            setChatHistory(mapped);

          } else if (data.type === 'speech') {
            const replyTo = data.reply_to_agent ?? null;
            updateAgentFull(data.agent, { speech: data.text, replyTo });
            setTimeout(() => updateAgentFull(data.agent, { speech: '', replyTo: null }), 8000);
            addChatMessage({
              role: 'agent',
              agent_name: data.agent,
              text: data.text,
              reply_to_agent: replyTo,
              ts: new Date().toISOString(),
            });

          } else if (data.type === 'state') {
            updateAgentState(data.agent, data.position, data.mode);
            if (data.speech !== undefined) {
              updateAgentSpeech(data.agent, data.speech);
              if (data.speech) setTimeout(() => updateAgentSpeech(data.agent, ''), 7000);
            }
          }
        } catch (e) {
          console.error('[WS] Parse hatası:', e);
        }
      };

      ws.onclose = () => {
        if (!isClosing) {
          console.log('[WS] Bağlantı kapandı — 3s sonra tekrar bağlanılıyor');
          wsRef.current = null;
          reconnectTimer = setTimeout(connect, 3000);
        }
      };

      ws.onerror = (err) => {
        if (!isClosing) console.error('[WS] Hata:', err);
      };
    };

    connect();

    return () => {
      isClosing = true;
      clearTimeout(reconnectTimer);
      if (localWsRef.current) {
        if (localWsRef.current.readyState === WebSocket.OPEN || localWsRef.current.readyState === WebSocket.CONNECTING) {
          localWsRef.current.close();
        }
        localWsRef.current = null;
        wsRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wallet]);
}
