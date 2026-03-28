import React, { useState, useRef, useEffect } from 'react';
import useStore from '../store/useStore';
import AdminPanel from './AdminPanel';
import { useAccount, useDisconnect } from 'wagmi';
import { LogOut, ExternalLink, ShieldCheck } from 'lucide-react';

const MODE_CONFIG = {
  WORK:   { icon: '💻', label: 'Work',   gradient: 'linear-gradient(135deg,#1d4ed8,#1e40af)', glow: '#3b82f6' },
  DEBATE: { icon: '🗣️', label: 'Debate', gradient: 'linear-gradient(135deg,#7c3aed,#a21caf)', glow: '#a855f7' },
  IDLE:   { icon: '☕', label: 'Idle',   gradient: 'linear-gradient(135deg,#b45309,#92400e)', glow: '#f59e0b' },
};

const AGENT_COLORS = {
  Bob:     '#60a5fa',
  Alice:   '#e879f9',
  Charlie: '#fbbf24',
  Dana:    '#34d399',
  Eve:     '#f87171',
  Frank:   '#a78bfa',
  Grace:   '#fb923c',
  Hank:    '#38bdf8',
  Iris:    '#f472b6',
  Jake:    '#facc15',
  CEO:     '#d4af37',  // altın — CEO
};

// ─── Chat Panel ───────────────────────────────────────────────────────────────
function ChatPanel({ agents }) {
  const chatHistory    = useStore(s => s.chatHistory);
  const sendUserMessage = useStore(s => s.sendUserMessage);

  const [input, setInput]             = useState('');
  const [targetAgent, setTargetAgent] = useState('');
  const [sending, setSending]         = useState(false);
  const bottomRef                     = useRef(null);

  // Otomatik kaydır
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatHistory]);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    sendUserMessage(text, targetAgent || null);
    setInput('');
    // Cevap için kısa bekleme sonrası aç
    setTimeout(() => setSending(false), 1500);
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const agentNames = agents.map(a => a.name);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: 340,
      background: 'rgba(255,255,255,0.03)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 12,
      overflow: 'hidden',
    }}>
      {/* Mesaj listesi */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        padding: '10px 12px',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        scrollbarWidth: 'thin',
        scrollbarColor: 'rgba(255,255,255,0.1) transparent',
      }}>
        {chatHistory.length === 0 && (
          <div style={{
            textAlign: 'center',
            color: 'rgba(255,255,255,0.2)',
            fontSize: 12,
            marginTop: 60,
            lineHeight: 1.6,
          }}>
            🤖 Agentlara soru sor<br />
            <span style={{ fontSize: 10 }}>Bir agent seç veya hepsine yaz</span>
          </div>
        )}

        {chatHistory.map((msg) => {
          const isUser  = msg.role === 'user';
          const color   = isUser ? '#818cf8' : (AGENT_COLORS[msg.agent_name] ?? '#94a3b8');
          const initial = isUser ? '👤' : (msg.agent_name?.[0] ?? '?');

          return (
            <div key={msg.id} style={{
              display: 'flex',
              flexDirection: isUser ? 'row-reverse' : 'row',
              gap: 7,
              alignItems: 'flex-start',
            }}>
              {/* Avatar */}
              <div style={{
                width: 24,
                height: 24,
                borderRadius: '50%',
                background: `${color}22`,
                border: `1.5px solid ${color}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: isUser ? 11 : 10,
                fontWeight: 700,
                color,
                flexShrink: 0,
              }}>
                {isUser ? '👤' : initial}
              </div>

              {/* Bubble */}
              <div style={{
                maxWidth: '78%',
                background: isUser
                  ? 'linear-gradient(135deg,#3730a3,#1e1b4b)'
                  : 'rgba(255,255,255,0.06)',
                border: `1px solid ${isUser ? 'rgba(99,102,241,0.3)' : 'rgba(255,255,255,0.07)'}`,
                borderRadius: isUser ? '12px 2px 12px 12px' : '2px 12px 12px 12px',
                padding: '7px 10px',
              }}>
                {!isUser && (
                  <div style={{ fontSize: 9, fontWeight: 700, color, marginBottom: 3, letterSpacing: '0.08em' }}>
                    {msg.agent_name}
                    {msg.reply_to_agent && (
                      <span style={{ fontWeight: 400, color: `${color}88`, marginLeft: 6 }}>
                        ↩ {msg.reply_to_agent}'e
                      </span>
                    )}
                  </div>
                )}
                <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', lineHeight: 1.5 }}>
                  {msg.text}
                </div>
              </div>
            </div>
          );
        })}

        {/* Cevap bekleniyor göstergesi */}
        {sending && (
          <div style={{ display: 'flex', gap: 7, alignItems: 'center' }}>
            <div style={{
              width: 24, height: 24, borderRadius: '50%',
              background: 'rgba(255,255,255,0.06)',
              border: '1.5px solid rgba(255,255,255,0.12)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10,
            }}>🤖</div>
            <div style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: '2px 12px 12px 12px',
              padding: '8px 14px',
              display: 'flex', gap: 4, alignItems: 'center',
            }}>
              {[0,1,2].map(i => (
                <div key={i} style={{
                  width: 5, height: 5, borderRadius: '50%',
                  background: 'rgba(255,255,255,0.4)',
                  animation: `bounce 1.2s ${i * 0.2}s infinite ease-in-out`,
                }} />
              ))}
            </div>
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Agent seçici + input */}
      <div style={{
        borderTop: '1px solid rgba(255,255,255,0.07)',
        padding: '8px 10px',
        display: 'flex',
        flexDirection: 'column',
        gap: 6,
      }}>
        {/* Agent dropdown */}
        <select
          value={targetAgent}
          onChange={e => setTargetAgent(e.target.value)}
          style={{
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: 7,
            color: targetAgent
              ? (AGENT_COLORS[targetAgent] ?? 'rgba(255,255,255,0.7)')
              : 'rgba(255,255,255,0.3)',
            fontSize: 11,
            padding: '5px 8px',
            cursor: 'pointer',
            outline: 'none',
            width: '100%',
          }}
        >
          <option value="">🌐 Tüm agentlar (rastgele seçilir)</option>
          {agentNames.map(name => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>

        {/* Mesaj input */}
        <div style={{ display: 'flex', gap: 6 }}>
          <input
            id="chat-input"
            type="text"
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKey}
            placeholder={targetAgent ? `${targetAgent}'e sor...` : 'Bir şey sor...'}
            disabled={sending}
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 8,
              color: '#e2e8f0',
              fontSize: 12,
              padding: '7px 10px',
              outline: 'none',
              transition: 'border-color 0.2s',
            }}
            onFocus={e => e.target.style.borderColor = 'rgba(129,140,248,0.5)'}
            onBlur={e => e.target.style.borderColor = 'rgba(255,255,255,0.12)'}
          />
          <button
            onClick={handleSend}
            disabled={!input.trim() || sending}
            style={{
              width: 34,
              height: 34,
              borderRadius: 8,
              border: 'none',
              cursor: input.trim() && !sending ? 'pointer' : 'not-allowed',
              background: input.trim() && !sending
                ? 'linear-gradient(135deg,#6366f1,#4f46e5)'
                : 'rgba(255,255,255,0.06)',
              color: input.trim() && !sending ? '#fff' : 'rgba(255,255,255,0.2)',
              fontSize: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s',
              flexShrink: 0,
              boxShadow: input.trim() && !sending ? '0 0 14px rgba(99,102,241,0.4)' : 'none',
            }}
            title="Gönder (Enter)"
          >
            ➤
          </button>
        </div>
      </div>

      <style>{`
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(1); opacity: 0.4; }
          40%            { transform: scale(1.3); opacity: 1; }
        }
      `}</style>
    </div>
  );
}

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function Dashboard() {
  const wallet           = useStore(s => s.wallet);
  const topic            = useStore(s => s.topic);
  const globalMode       = useStore(s => s.globalMode);
  const agents           = useStore(s => s.agents);
  const setGlobalMode    = useStore(s => s.setGlobalMode);
  const resetAdventure   = useStore(s => s.resetAdventure);
  const meetingActive    = useStore(s => s.meetingActive);
  const setMeetingActive = useStore(s => s.setMeetingActive);

  const { isConnected, isConnecting } = useAccount();
  const { disconnect } = useDisconnect();

  const isMock = wallet && wallet.startsWith('0xMock');

  const [confirmReset, setConfirmReset] = useState(false);

  const handleModeChange = async (newMode) => {
    setGlobalMode(newMode);
    try {
      await fetch('http://localhost:8000/mode', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ wallet, mode: newMode }),
      });
    } catch (e) {
      console.error('Failed to change mode:', e);
    }
  };

  const handleNewAdventure = () => {
    if (confirmReset) {
      if (isConnected) disconnect();
      resetAdventure();
      setConfirmReset(false);
    } else {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 3000);
    }
  };

  const handleDisconnect = () => {
    if (isConnected) disconnect();
    resetAdventure();
  };

  const short = (addr) => addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : '';

  const styles = {
    panel: {
      width: 300,
      height: '100%',
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      background: 'linear-gradient(180deg, rgba(14,18,36,0.97) 0%, rgba(8,10,22,0.99) 100%)',
      borderLeft: '1px solid rgba(255,255,255,0.08)',
      backdropFilter: 'blur(24px)',
      padding: '24px 20px',
      overflowY: 'auto',
      gap: 20,
    },
    header: {
      display: 'flex', flexDirection: 'column', gap: 6,
    },
    titleRow: {
      display: 'flex', alignItems: 'center', gap: 8,
    },
    dot: {
      width: 8, height: 8, borderRadius: '50%',
      background: '#22c55e',
      boxShadow: '0 0 8px #22c55e',
    },
    title: {
      fontSize: 18, fontWeight: 700, letterSpacing: '-0.3px',
      background: 'linear-gradient(90deg,#818cf8,#38bdf8)',
      WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
      margin: 0,
    },
    wallet: {
      fontSize: 11, color: 'rgba(255,255,255,0.3)',
      fontFamily: "'Courier New', monospace",
      letterSpacing: '0.05em',
    },
    divider: {
      height: 1,
      background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.1), transparent)',
      flexShrink: 0,
    },
    sectionLabel: {
      fontSize: 10, fontWeight: 600, letterSpacing: '0.12em',
      textTransform: 'uppercase', color: 'rgba(255,255,255,0.3)',
      marginBottom: 8,
    },
    topicBadge: {
      background: 'rgba(255,255,255,0.05)',
      border: '1px solid rgba(255,255,255,0.08)',
      borderRadius: 8, padding: '8px 12px',
      fontSize: 13, color: 'rgba(255,255,255,0.7)',
      lineHeight: 1.4,
    },
    modeGrid: {
      display: 'flex', flexDirection: 'column', gap: 8,
    },
    agentList: {
      display: 'flex', flexDirection: 'column', gap: 6,
    },
    agentCard: (name) => ({
      display: 'flex', alignItems: 'center', gap: 10,
      background: 'rgba(255,255,255,0.04)',
      border: `1px solid ${AGENT_COLORS[name] ?? '#fff'}22`,
      borderRadius: 10, padding: '8px 12px',
    }),
    agentAvatar: (name) => ({
      width: 26, height: 26, borderRadius: '50%',
      background: `${AGENT_COLORS[name] ?? '#888'}22`,
      border: `2px solid ${AGENT_COLORS[name] ?? '#888'}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 10, fontWeight: 700, color: AGENT_COLORS[name] ?? '#888',
      flexShrink: 0,
    }),
    footer: {
      marginTop: 'auto',
      padding: '12px 0 0',
      display: 'flex', flexDirection: 'column', gap: 6,
    },
    footerHint: {
      fontSize: 10, color: 'rgba(255,255,255,0.2)',
      textAlign: 'center', letterSpacing: '0.05em',
    },
  };

  return (
    <div style={styles.panel}>

      {/* Header */}
      <div style={styles.header}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <div style={styles.titleRow}>
            <span style={styles.dot} />
            <h2 style={styles.title}>Command Center</h2>
          </div>
          <button 
            onClick={handleDisconnect}
            title="Oturumu Kapat"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              padding: '6px',
              cursor: 'pointer',
              color: 'rgba(255,255,255,0.4)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s'
            }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.color = '#f87171'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.05)'; e.currentTarget.style.color = 'rgba(255,255,255,0.4)'; }}
          >
            <LogOut size={14} />
          </button>
        </div>
        
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
          <div style={{
            fontSize: 9, 
            fontWeight: 800,
            padding: '2px 6px',
            borderRadius: 4,
            background: isMock ? 'rgba(255,255,255,0.1)' : 'rgba(129,140,248,0.2)',
            color: isMock ? 'rgba(255,255,255,0.5)' : '#818cf8',
            border: `1px solid ${isMock ? 'rgba(255,255,255,0.1)' : 'rgba(129,140,248,0.3)'}`,
            textTransform: 'uppercase',
            display: 'flex',
            alignItems: 'center',
            gap: 4
          }}>
            {isMock ? 'Mock Session' : 'Monad Connected'}
            {!isMock && <ShieldCheck size={10} />}
          </div>
          <div style={styles.wallet}>{short(wallet)}</div>
        </div>
      </div>

      <div style={styles.divider} />

      {/* Topic */}
      <div>
        <div style={styles.sectionLabel}>Proje Konusu</div>
        <div style={styles.topicBadge}>💡 {topic}</div>
      </div>

      {/* ── New Adventure Button ── */}
      <div>
        <div style={styles.sectionLabel}>Aksiyon</div>
        <button
          id="new-adventure-btn"
          onClick={handleNewAdventure}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '11px 14px', borderRadius: 10, border: 'none',
            cursor: 'pointer', textAlign: 'left', width: '100%',
            background: confirmReset
              ? 'linear-gradient(135deg,#dc2626,#b91c1c)'
              : 'linear-gradient(135deg,#0ea5e9,#0284c7)',
            boxShadow: confirmReset
              ? '0 0 18px rgba(220,38,38,0.5), inset 0 1px 0 rgba(255,255,255,0.15)'
              : '0 0 18px rgba(14,165,233,0.35), inset 0 1px 0 rgba(255,255,255,0.15)',
            color: '#fff', fontWeight: 600, fontSize: 13,
            transition: 'all 0.25s ease', outline: 'none',
          }}
        >
          <span style={{ fontSize: 16 }}>{confirmReset ? '⚠️' : '🚀'}</span>
          <span>{confirmReset ? 'Emin misin? Tekrar bas!' : 'Yeni Serüven Başlat'}</span>
        </button>
        {confirmReset && (
          <div style={{ fontSize: 11, color: 'rgba(239,68,68,0.7)', marginTop: 6, paddingLeft: 4 }}>
            Oturum sıfırlanacak ve giriş ekranına döneceksin.
          </div>
        )}
      </div>

      {/* Mode selector */}
      <div>
        <div style={styles.sectionLabel}>Global Mode</div>
        <div style={styles.modeGrid}>
          {Object.entries(MODE_CONFIG).map(([id, cfg]) => {
            const active = globalMode === id;
            return (
              <button
                key={id}
                onClick={() => handleModeChange(id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '11px 14px', borderRadius: 10, border: 'none',
                  cursor: 'pointer', textAlign: 'left',
                  transition: 'all 0.2s ease',
                  background:   active ? cfg.gradient : 'rgba(255,255,255,0.05)',
                  boxShadow:    active ? `0 0 18px ${cfg.glow}55, inset 0 1px 0 rgba(255,255,255,0.15)` : 'none',
                  color:        active ? '#fff' : 'rgba(255,255,255,0.45)',
                  fontWeight:   active ? 600 : 400,
                  fontSize: 13,
                  outline: 'none',
                }}
              >
                <span style={{ fontSize: 16 }}>{cfg.icon}</span>
                <span>{cfg.label}</span>
                {active && (
                  <span style={{
                    marginLeft: 'auto', fontSize: 9, fontWeight: 700,
                    letterSpacing: '0.1em', opacity: 0.8,
                  }}>AKTİF</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div style={styles.divider} />

      {/* ── Toplantı Kontrolü (CEO) ── */}
      <div>
        <div style={styles.sectionLabel}>📋 CEO — Toplantı Yönetimi</div>
        <button
          id="meeting-toggle-btn"
          onClick={() => setMeetingActive(!meetingActive)}
          style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '13px 16px', borderRadius: 12, border: 'none',
            cursor: 'pointer', textAlign: 'left', width: '100%',
            background: meetingActive
              ? 'linear-gradient(135deg,#7c3aed,#9333ea)'
              : 'linear-gradient(135deg,#1e293b,#0f172a)',
            boxShadow: meetingActive
              ? '0 0 28px rgba(147,51,234,0.6), inset 0 1px 0 rgba(255,255,255,0.15)'
              : '0 0 10px rgba(0,0,0,0.3), inset 0 1px 0 rgba(255,255,255,0.06)',
            border: meetingActive
              ? '1px solid rgba(147,51,234,0.5)'
              : '1px solid rgba(255,255,255,0.08)',
            color: '#fff', fontWeight: 700, fontSize: 13,
            transition: 'all 0.3s ease', outline: 'none',
          }}
        >
          <span style={{ fontSize: 18 }}>{meetingActive ? '🟣' : '⚪'}</span>
          <div style={{ flex: 1 }}>
            <div>{meetingActive ? 'Toplantı Devam Ediyor' : 'Toplantı Başlat'}</div>
            <div style={{ fontSize: 10, fontWeight: 400, opacity: 0.6, marginTop: 2 }}>
              {meetingActive
                ? 'Tüm ekip toplantı odasında • Bitirmek için tıkla'
                : 'Ekip toplantı odasına geçer • CEO katılır'}
            </div>
          </div>
          {meetingActive && (
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              background: '#a855f7',
              boxShadow: '0 0 8px #a855f7',
              animation: 'meetPulse 1.5s ease-in-out infinite',
              flexShrink: 0,
            }} />
          )}
        </button>
        {meetingActive && (
          <div style={{
            marginTop: 8, padding: '8px 12px',
            background: 'rgba(147,51,234,0.08)',
            border: '1px solid rgba(147,51,234,0.2)',
            borderRadius: 8, fontSize: 11,
            color: 'rgba(196,148,255,0.9)', lineHeight: 1.5,
          }}>
            🎙️ CEO olarak toplantıyı yönetiyorsunuz. Bitirmek için butona tekrar basın.
          </div>
        )}
        <style>{`
          @keyframes meetPulse {
            0%, 100% { opacity: 1; transform: scale(1); }
            50% { opacity: 0.5; transform: scale(0.8); }
          }
        `}</style>
      </div>

      <div style={styles.divider} />

      {/* ── Chat Panel ── */}
      <div>
        <div style={styles.sectionLabel}>💬 Agent ile Konuş</div>
        <ChatPanel agents={agents} />
      </div>

      <div style={styles.divider} />

      {/* ── Admin Panel ── */}
      <div>
        <div style={styles.sectionLabel}>Yönetim</div>
        <AdminPanel />
      </div>

      <div style={styles.divider} />

      {/* Agents */}
      <div>
        <div style={styles.sectionLabel}>Agents Çevrimiçi ({agents.length})</div>
        <div style={styles.agentList}>
          {agents.map(agent => {
            const modeColor =
              agent.mode === 'WORK'   ? '#60a5fa' :
              agent.mode === 'DEBATE' ? '#a78bfa' : '#fbbf24';
            return (
              <div key={agent.name} style={styles.agentCard(agent.name)}>
                <div style={styles.agentAvatar(agent.name)}>
                  {agent.name[0]}
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 600, color: '#e2e8f0' }}>
                    {agent.name}
                  </div>
                  {agent.speech && (
                    <div style={{
                      fontSize: 10, color: 'rgba(255,255,255,0.35)',
                      overflow: 'hidden', textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap', marginTop: 1,
                    }}>
                      {agent.speech}
                    </div>
                  )}
                </div>
                {/* Mode badge */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 4,
                  fontSize: 9, fontWeight: 700, letterSpacing: '0.08em',
                  color: modeColor,
                }}>
                  <span style={{
                    width: 5, height: 5, borderRadius: '50%',
                    background: modeColor,
                    boxShadow: `0 0 5px ${modeColor}`,
                  }} />
                  {agent.mode}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer */}
      <div style={styles.footer}>
        <div style={styles.divider} />
        <div style={styles.footerHint}>Monad Blitz · AI Office Sim</div>
      </div>
    </div>
  );
}
