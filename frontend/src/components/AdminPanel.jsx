import React, { useState, useCallback } from 'react';
import useStore from '../store/useStore';

const ADMIN_USER = 'admin';
const ADMIN_PASS = 'admin';

const DEFAULT_COLORS = [
  '#60a5fa','#e879f9','#fbbf24','#34d399',
  '#f87171','#a78bfa','#fb923c','#38bdf8',
  '#f472b6','#facc15','#4ade80','#c084fc',
];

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
};

const POSE_ANIMS = ['Idle', 'Idle2', 'Walk', 'Run', 'Sit', 'Type', 'Wave'];

const MODES = ['WORK', 'IDLE', 'DEBATE'];
const MODE_COLORS = { WORK: '#22c55e', IDLE: '#f59e0b', DEBATE: '#f87171' };

// ─── Login Modal ──────────────────────────────────────────────────────────────
function AdminLogin({ onSuccess, onClose }) {
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');
  const [shake, setShake] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (user === ADMIN_USER && pass === ADMIN_PASS) {
      onSuccess();
    } else {
      setError('Geçersiz kullanıcı adı veya şifre');
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        background: 'linear-gradient(135deg,#0f1629,#1a0a2e)',
        border: '1px solid rgba(139,92,246,0.35)',
        borderRadius: 16, padding: '32px 28px', width: 360,
        boxShadow: '0 0 60px rgba(139,92,246,0.2)',
        animation: shake ? 'shake 0.4s ease' : 'none',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 24 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, background: 'rgba(139,92,246,0.2)',
            border: '1px solid rgba(139,92,246,0.4)', display: 'flex',
            alignItems: 'center', justifyContent: 'center', fontSize: 18,
          }}>🛡️</div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: '#e2e8f0' }}>Admin Girişi</div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>Tüm Ajan Özellikleri Yönetimi</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
              textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: 6 }}>
              Kullanıcı Adı
            </label>
            <input
              type="text" value={user} onChange={e => setUser(e.target.value)}
              placeholder="admin" autoFocus
              style={{
                width: '100%', boxSizing: 'border-box',
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: 14, outline: 'none',
              }}
            />
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
              textTransform: 'uppercase', color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: 6 }}>
              Şifre
            </label>
            <input
              type="password" value={pass} onChange={e => setPass(e.target.value)}
              placeholder="••••••"
              style={{
                width: '100%', boxSizing: 'border-box',
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8, padding: '10px 14px', color: '#fff', fontSize: 14, outline: 'none',
              }}
            />
          </div>

          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#f87171', textAlign: 'center',
            }}>{error}</div>
          )}

          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <button type="button" onClick={onClose} style={{
              flex: 1, padding: '10px 0', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)',
              background: 'transparent', color: 'rgba(255,255,255,0.5)', cursor: 'pointer',
              fontSize: 13, fontWeight: 500,
            }}>İptal</button>
            <button type="submit" style={{
              flex: 2, padding: '10px 0', borderRadius: 8, border: 'none',
              background: 'linear-gradient(135deg,#7c3aed,#4f46e5)',
              color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 600,
              boxShadow: '0 0 16px rgba(124,58,237,0.4)',
            }}>Giriş Yap</button>
          </div>
        </form>
      </div>

      <style>{`
        @keyframes shake {
          0%,100%{transform:translateX(0)}
          20%{transform:translateX(-8px)}
          40%{transform:translateX(8px)}
          60%{transform:translateX(-6px)}
          80%{transform:translateX(6px)}
        }
      `}</style>
    </div>
  );
}

// ─── Add Agent Modal ───────────────────────────────────────────────────────────
function AddAgentModal({ onAdd, onClose, existingNames }) {
  const [name, setName]   = useState('');
  const [color, setColor] = useState(DEFAULT_COLORS[0]);
  const [error, setError] = useState('');

  const handleAdd = () => {
    const trimmed = name.trim();
    if (!trimmed) { setError('İsim boş olamaz'); return; }
    if (existingNames.includes(trimmed)) { setError('Bu isimde ajan zaten var'); return; }
    onAdd(trimmed, color);
    onClose();
  };

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1100,
      background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(10px)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
    }}>
      <div style={{
        background: 'linear-gradient(135deg,#0d1b2a,#1a0a2e)',
        border: '1px solid rgba(52,211,153,0.35)',
        borderRadius: 16, padding: '28px 24px', width: 360,
        boxShadow: '0 0 60px rgba(52,211,153,0.15)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: 'rgba(52,211,153,0.15)',
            border: '1px solid rgba(52,211,153,0.4)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18,
          }}>🤖</div>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: '#e2e8f0' }}>Yeni Ajan Ekle</div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.35)' }}>Sahnede yeni bir karakter oluştur</div>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: 6 }}>
              Ajan Adı
            </label>
            <input
              value={name} onChange={e => setName(e.target.value)} placeholder="Örn: Zara"
              autoFocus
              onKeyDown={e => e.key === 'Enter' && handleAdd()}
              style={{
                width: '100%', boxSizing: 'border-box',
                background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: 8, padding: '9px 12px', color: '#fff', fontSize: 13, outline: 'none',
              }}
            />
          </div>

          <div>
            <label style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.4)', display: 'block', marginBottom: 8 }}>
              Renk
            </label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {DEFAULT_COLORS.map(c => (
                <button key={c} onClick={() => setColor(c)} style={{
                  width: 28, height: 28, borderRadius: '50%', border: 'none',
                  background: c, cursor: 'pointer',
                  outline: color === c ? `3px solid ${c}` : '2px solid transparent',
                  outlineOffset: 2,
                  boxShadow: color === c ? `0 0 10px ${c}80` : 'none',
                  transition: 'all 0.15s',
                }} />
              ))}
            </div>
          </div>

          {error && (
            <div style={{
              background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)',
              borderRadius: 7, padding: '7px 10px', fontSize: 11, color: '#f87171',
            }}>{error}</div>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
            <button onClick={onClose} style={{
              flex: 1, padding: '9px 0', borderRadius: 8, border: '1px solid rgba(255,255,255,0.1)',
              background: 'transparent', color: 'rgba(255,255,255,0.45)', cursor: 'pointer', fontSize: 12,
            }}>İptal</button>
            <button onClick={handleAdd} style={{
              flex: 2, padding: '9px 0', borderRadius: 8, border: 'none',
              background: 'linear-gradient(135deg,#059669,#047857)',
              color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 700,
              boxShadow: '0 0 14px rgba(5,150,105,0.4)',
            }}>➕ Ekle</button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Compact slider row ────────────────────────────────────────────────────────
function SliderRow({ label, value, min, max, step, color, onChange, displayFn }) {
  const display = displayFn ? displayFn(value) : value;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.08em',
        textTransform: 'uppercase', color: color ?? 'rgba(255,255,255,0.4)',
        minWidth: 60, flexShrink: 0 }}>{label}</span>
      <button onClick={() => onChange(Math.max(min, parseFloat((value - step).toFixed(4))))} style={{
        width: 20, height: 20, borderRadius: 5, border: `1px solid ${color ?? 'rgba(255,255,255,0.15)'}40`,
        background: `${color ?? '#fff'}10`, color: color ?? '#fff',
        cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0, padding: 0,
      }}>−</button>
      <input type="range" min={min} max={max} step={step} value={value}
        onChange={e => onChange(Number(e.target.value))}
        style={{ flex: 1, accentColor: color ?? '#7c3aed', height: 3, cursor: 'pointer' }}
      />
      <button onClick={() => onChange(Math.min(max, parseFloat((value + step).toFixed(4))))} style={{
        width: 20, height: 20, borderRadius: 5, border: `1px solid ${color ?? 'rgba(255,255,255,0.15)'}40`,
        background: `${color ?? '#fff'}10`, color: color ?? '#fff',
        cursor: 'pointer', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0, padding: 0,
      }}>+</button>
      <span style={{
        minWidth: 42, textAlign: 'right', fontSize: 11, fontWeight: 800,
        color: color ?? '#e2e8f0', fontFamily: "'Courier New', monospace",
      }}>{display}</span>
    </div>
  );
}

// ─── Full Agent Editor Card ────────────────────────────────────────────────────
function AgentEditor({ agent, onSave, onRemove }) {
  const color = agent.color ?? AGENT_COLORS[agent.name] ?? '#888';
  const [expanded, setExpanded]       = useState(false);
  const [x, setX]                     = useState(String(agent.position[0].toFixed(3)));
  const [z, setZ]                     = useState(String(agent.position[2].toFixed(3)));
  const [mode, setMode]               = useState(agent.mode ?? 'WORK');
  const [speech, setSpeech]           = useState(agent.speech ?? '');
  const [rotationY, setRotationY]     = useState(agent.rotationY ?? 0);
  const [yOffset, setYOffset]         = useState(agent.yOffset ?? 0);
  const [poseLocked, setPoseLocked]   = useState(agent.poseLocked ?? false);
  const [poseAnim, setPoseAnim]       = useState(agent.poseAnim ?? 'Idle');
  const [useSitting, setUseSitting]   = useState(agent.useSittingModel ?? false);
  const [status, setStatus]           = useState(null);

  const isDirty =
    parseFloat(x) !== agent.position[0] ||
    parseFloat(z) !== agent.position[2] ||
    mode !== agent.mode ||
    speech !== (agent.speech ?? '') ||
    rotationY !== (agent.rotationY ?? 0) ||
    yOffset !== (agent.yOffset ?? 0) ||
    poseLocked !== (agent.poseLocked ?? false) ||
    poseAnim !== (agent.poseAnim ?? 'Idle') ||
    useSitting !== (agent.useSittingModel ?? false);

  const save = async () => {
    setStatus('saving');
    try {
      await onSave(agent.name, {
        position: [parseFloat(x) || 0, 0, parseFloat(z) || 0],
        mode, speech, rotationY, yOffset, poseLocked, poseAnim,
        useSittingModel: useSitting,
      });
      setStatus('ok');
      setTimeout(() => setStatus(null), 2000);
    } catch {
      setStatus('err');
      setTimeout(() => setStatus(null), 2000);
    }
  };

  const inputStyle = {
    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
    borderRadius: 6, padding: '5px 8px', color: '#e2e8f0', fontSize: 11, outline: 'none',
    fontFamily: "'Courier New', monospace", width: '100%', boxSizing: 'border-box',
  };
  const labelStyle = {
    fontSize: 9, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.35)', marginBottom: 3, display: 'block',
  };

  const degToRad = (d) => parseFloat((d * Math.PI / 180).toFixed(4));
  const radToDeg = (r) => Math.round(r * 180 / Math.PI);

  return (
    <div style={{
      background: 'rgba(255,255,255,0.025)', border: `1px solid ${color}28`,
      borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 0,
      transition: 'border-color 0.2s',
    }}>
      {/* ── Header row (always visible) ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: expanded ? 10 : 0 }}>
        <div style={{
          width: 24, height: 24, borderRadius: '50%',
          background: `${color}22`, border: `2px solid ${color}`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          fontSize: 10, fontWeight: 700, color, flexShrink: 0,
        }}>{agent.name[0]}</div>
        <span style={{ fontSize: 13, fontWeight: 700, color: '#e2e8f0', flex: 1 }}>{agent.name}</span>

        {/* Sitting model badge */}
        {useSitting && (
          <span style={{
            fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 20,
            background: 'rgba(99,102,241,0.2)', border: '1px solid rgba(99,102,241,0.45)',
            color: '#818cf8', letterSpacing: '0.04em',
          }}>🪑 OTURUYOR</span>
        )}
        {/* Pose Lock badge */}
        {poseLocked && !useSitting && (
          <span style={{
            fontSize: 9, fontWeight: 700, padding: '2px 6px', borderRadius: 20,
            background: 'rgba(251,191,36,0.15)', border: '1px solid rgba(251,191,36,0.4)',
            color: '#fbbf24', letterSpacing: '0.04em',
          }}>🔒 {poseAnim}</span>
        )}

        <span style={{
          fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 20,
          letterSpacing: '0.05em',
          background: `${MODE_COLORS[agent.mode] ?? '#888'}22`,
          border: `1px solid ${MODE_COLORS[agent.mode] ?? '#888'}66`,
          color: MODE_COLORS[agent.mode] ?? '#888',
        }}>{agent.mode}</span>

        {/* Expand/collapse */}
        <button onClick={() => setExpanded(v => !v)} style={{
          width: 20, height: 20, borderRadius: 5, border: '1px solid rgba(255,255,255,0.1)',
          background: 'rgba(255,255,255,0.04)', color: 'rgba(255,255,255,0.45)',
          cursor: 'pointer', fontSize: 10, display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexShrink: 0, padding: 0,
        }}>{expanded ? '▲' : '▼'}</button>
      </div>

      {/* ── Expanded editor ── */}
      {expanded && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>

          {/* Position X/Z */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <div>
              <label style={{ ...labelStyle, color: '#f87171' }}>X Pozisyon</label>
              <input style={inputStyle} value={x} onChange={e => setX(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && save()} />
            </div>
            <div>
              <label style={{ ...labelStyle, color: '#4ade80' }}>Z Pozisyon</label>
              <input style={inputStyle} value={z} onChange={e => setZ(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && save()} />
            </div>
          </div>

          {/* ── Rotation Y ── */}
          <div style={{
            background: 'rgba(196,132,252,0.06)', border: '1px solid rgba(196,132,252,0.18)',
            borderRadius: 8, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4,
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(196,132,252,0.9)',
              letterSpacing: '0.08em', marginBottom: 2 }}>↻ Döndürme (Y Ekseni)</div>
            <SliderRow
              label="Derece" value={radToDeg(rotationY)}
              min={-180} max={180} step={5} color="#c084fc"
              onChange={d => setRotationY(degToRad(d))}
              displayFn={v => `${v}°`}
            />
            {/* Quick direction buttons */}
            <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
              {[0, 45, 90, 135, 180, -135, -90, -45].map(deg => (
                <button key={deg} onClick={() => setRotationY(degToRad(deg))} style={{
                  flex: 1, padding: '3px 0', borderRadius: 5, border: 'none', fontSize: 8, fontWeight: 700,
                  background: Math.abs(radToDeg(rotationY) - deg) < 3
                    ? 'rgba(196,132,252,0.35)' : 'rgba(255,255,255,0.05)',
                  color: Math.abs(radToDeg(rotationY) - deg) < 3
                    ? '#c084fc' : 'rgba(255,255,255,0.35)',
                  cursor: 'pointer', transition: 'all 0.15s',
                }}>{deg}°</button>
              ))}
            </div>
          </div>

          {/* ── Y Offset ── */}
          <div style={{
            background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.18)',
            borderRadius: 8, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 4,
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(34,211,238,0.9)',
              letterSpacing: '0.08em', marginBottom: 2 }}>↕ Y Yükseklik Offset</div>
            <SliderRow
              label="Offset" value={yOffset} min={-20} max={20} step={0.1}
              color="#22d3ee" onChange={setYOffset}
              displayFn={v => v.toFixed(1)}
            />
            <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
              {[-5, -2, -1, 0, 1, 2, 5, 10].map(v => (
                <button key={v} onClick={() => setYOffset(v)} style={{
                  flex: 1, padding: '3px 0', borderRadius: 5, border: 'none', fontSize: 8, fontWeight: 700,
                  background: yOffset === v ? 'rgba(34,211,238,0.3)' : 'rgba(255,255,255,0.05)',
                  color: yOffset === v ? '#22d3ee' : 'rgba(255,255,255,0.35)',
                  cursor: 'pointer', transition: 'all 0.15s',
                }}>{v}</button>
              ))}
            </div>
          </div>

          {/* ── Sitting Model Toggle ── */}
          <div style={{
            background: useSitting ? 'rgba(99,102,241,0.08)' : 'rgba(255,255,255,0.03)',
            border: `1px solid ${useSitting ? 'rgba(99,102,241,0.35)' : 'rgba(255,255,255,0.08)'}`,
            borderRadius: 8, padding: '8px 10px', display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <span style={{ fontSize: 14 }}>🪑</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, fontWeight: 700,
                color: useSitting ? '#818cf8' : 'rgba(255,255,255,0.5)', letterSpacing: '0.06em' }}>
                Masa Başı Pozu (agent.glb)
              </div>
              <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', marginTop: 1 }}>
                {useSitting ? 'Özel oturma modeli aktif' : 'Standart karakter modeli kullanılıyor'}
              </div>
            </div>
            <div onClick={() => setUseSitting(v => !v)} style={{
              width: 36, height: 20, borderRadius: 10, cursor: 'pointer',
              background: useSitting ? 'rgba(99,102,241,0.7)' : 'rgba(255,255,255,0.12)',
              border: `1px solid ${useSitting ? 'rgba(99,102,241,0.5)' : 'rgba(255,255,255,0.15)'}`,
              position: 'relative', transition: 'all 0.2s', flexShrink: 0,
            }}>
              <div style={{
                position: 'absolute', top: 2, left: useSitting ? 17 : 2,
                width: 14, height: 14, borderRadius: '50%',
                background: useSitting ? '#fff' : 'rgba(255,255,255,0.4)',
                transition: 'left 0.2s, background 0.2s',
              }} />
            </div>
          </div>

          {/* ── Pose Lock (only when not using sitting model) ── */}
          {!useSitting && <div style={{
            background: poseLocked ? 'rgba(251,191,36,0.08)' : 'rgba(255,255,255,0.03)',
            border: `1px solid ${poseLocked ? 'rgba(251,191,36,0.3)' : 'rgba(255,255,255,0.08)'}`,
            borderRadius: 8, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 8,
          }}>
            {/* Toggle */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 13 }}>{poseLocked ? '🔒' : '🔓'}</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: poseLocked ? '#fbbf24' : 'rgba(255,255,255,0.5)',
                  letterSpacing: '0.06em' }}>Pose Kilidi</div>
                <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', marginTop: 1 }}>
                  {poseLocked ? 'Ajan sabit durur, seçili animasyon oynar' : 'Ajan serbest hareket eder'}
                </div>
              </div>
              {/* Toggle switch */}
              <div onClick={() => setPoseLocked(v => !v)} style={{
                width: 36, height: 20, borderRadius: 10, cursor: 'pointer',
                background: poseLocked ? 'rgba(251,191,36,0.7)' : 'rgba(255,255,255,0.12)',
                border: `1px solid ${poseLocked ? 'rgba(251,191,36,0.5)' : 'rgba(255,255,255,0.15)'}`,
                position: 'relative', transition: 'all 0.2s', flexShrink: 0,
              }}>
                <div style={{
                  position: 'absolute', top: 2, left: poseLocked ? 17 : 2,
                  width: 14, height: 14, borderRadius: '50%',
                  background: poseLocked ? '#fff' : 'rgba(255,255,255,0.4)',
                  transition: 'left 0.2s, background 0.2s',
                }} />
              </div>
            </div>

            {/* Anim selector – only shown when locked */}
            {poseLocked && (
              <div>
                <label style={{ ...labelStyle, color: 'rgba(251,191,36,0.6)', marginBottom: 6 }}>Animasyon</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {POSE_ANIMS.map(anim => (
                    <button key={anim} onClick={() => setPoseAnim(anim)} style={{
                      padding: '4px 9px', borderRadius: 6, border: 'none',
                      background: poseAnim === anim ? 'rgba(251,191,36,0.25)' : 'rgba(255,255,255,0.05)',
                      color: poseAnim === anim ? '#fbbf24' : 'rgba(255,255,255,0.4)',
                      cursor: 'pointer', fontSize: 10, fontWeight: 700,
                      border: poseAnim === anim ? '1px solid rgba(251,191,36,0.4)' : '1px solid rgba(255,255,255,0.08)',
                      transition: 'all 0.15s',
                    }}>{anim}</button>
                  ))}
                </div>
              </div>
            )}
          </div>}

          {/* Mode selector */}
          <div>
            <label style={labelStyle}>Mod</label>
            <div style={{ display: 'flex', gap: 5 }}>
              {MODES.map(m => (
                <button key={m} onClick={() => setMode(m)} style={{
                  flex: 1, padding: '5px 0', borderRadius: 6,
                  border: mode === m ? `1px solid ${MODE_COLORS[m]}90` : '1px solid rgba(255,255,255,0.08)',
                  background: mode === m ? `${MODE_COLORS[m]}22` : 'transparent',
                  color: mode === m ? MODE_COLORS[m] : 'rgba(255,255,255,0.4)',
                  cursor: 'pointer', fontSize: 10, fontWeight: 700,
                  letterSpacing: '0.06em', transition: 'all 0.15s',
                }}>{m}</button>
              ))}
            </div>
          </div>

          {/* Speech text */}
          <div>
            <label style={labelStyle}>Konuşma Balonu Metni</label>
            <input
              style={{ ...inputStyle, fontFamily: "'Inter', sans-serif" }}
              value={speech}
              onChange={e => setSpeech(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && save()}
              placeholder="Boş bırakılırsa AI üretir…"
              maxLength={120}
            />
          </div>

          {/* Action buttons row */}
          <div style={{ display: 'flex', gap: 6 }}>
            <button onClick={save} disabled={status === 'saving'} style={{
              flex: 4, padding: '7px 0', borderRadius: 7, border: 'none',
              background: status === 'ok'
                ? 'linear-gradient(135deg,#16a34a,#15803d)'
                : status === 'err'
                ? 'linear-gradient(135deg,#dc2626,#b91c1c)'
                : isDirty
                ? 'linear-gradient(135deg,#7c3aed,#4f46e5)'
                : 'rgba(255,255,255,0.06)',
              color: isDirty || status ? '#fff' : 'rgba(255,255,255,0.35)',
              cursor: status === 'saving' ? 'wait' : 'pointer',
              fontSize: 11, fontWeight: 700, letterSpacing: '0.06em',
              boxShadow: isDirty ? '0 0 12px rgba(124,58,237,0.35)' : 'none',
              transition: 'all 0.2s',
            }}>
              {status === 'saving' ? '⏳ KAYDEDİLİYOR…'
               : status === 'ok'   ? '✓ KALİCİ KAYDEDİLDİ'
               : status === 'err'  ? '✗ HATA'
               : isDirty           ? '💾 KAYDET & UYGULA'
               :                     '✓ GÜNCEL'}
            </button>
            <button onClick={() => onRemove(agent.name)} style={{
              flex: 1, padding: '7px 0', borderRadius: 7, border: '1px solid rgba(239,68,68,0.25)',
              background: 'rgba(239,68,68,0.08)', color: '#f87171',
              cursor: 'pointer', fontSize: 11, fontWeight: 700,
              transition: 'all 0.15s',
            }} title="Ajanı kaldır">🗑</button>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Hotspot type labels ──────────────────────────────────────────────────────
const HOTSPOT_TYPES = [
  { id: 'desk',    label: 'Masa',     icon: '💼', color: '#38bdf8' },
  { id: 'printer', label: 'Yazıcı',   icon: '🖨', color: '#fb923c' },
  { id: 'coffee',  label: 'Kahve',    icon: '☕', color: '#fbbf24' },
  { id: 'meeting', label: 'Toplantı', icon: '📋', color: '#a78bfa' },
];

// ─── Hotspot Dummy Editor ─────────────────────────────────────────────────────
function HotspotDummyEditor({ hs, onClose, updateHotspot }) {
  const rotationY = hs.rotationY ?? 0;
  const yOffset = hs.yOffset ?? 0;
  const offsetX = hs.offsetX ?? 0;
  const offsetZ = hs.offsetZ ?? 0;
  const anim = hs.anim || 'Idle';

  const degToRad = (d) => parseFloat((d * Math.PI / 180).toFixed(4));
  const radToDeg = (r) => Math.round(r * 180 / Math.PI);

  const labelStyle = {
    fontSize: 9, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase',
    color: 'rgba(255,255,255,0.35)', marginBottom: 3, display: 'block',
  };

  return (
    <div style={{
      background: 'rgba(56,189,248,0.06)', border: '1px solid rgba(56,189,248,0.2)',
      borderRadius: 10, padding: '12px', display: 'flex', flexDirection: 'column', gap: 12,
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#38bdf8' }}>👻 Hayalet Model Editörü</div>
          <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.4)', marginTop: 2 }}>
            Sahnede beliren yedek modeli kullanarak oturuş/duruş ayarla.
          </div>
        </div>
        <button onClick={onClose} style={{
          padding: '6px 14px', borderRadius: 8, border: 'none',
          background: 'linear-gradient(135deg,#0ea5e9,#0284c7)', color: '#fff',
          cursor: 'pointer', fontSize: 11, fontWeight: 700,
        }}>✓ Kaydet & Çık</button>
      </div>

      {/* Offsets (X / Z) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '6px', borderRadius: 6 }}>
          <label style={{ ...labelStyle, color: '#f87171' }}>X Sapması</label>
          <SliderRow label="" value={offsetX} min={-10} max={10} step={0.1} color="#f87171"
            onChange={v => updateHotspot(hs.id, { offsetX: v })} displayFn={v => v.toFixed(1)} />
        </div>
        <div style={{ background: 'rgba(255,255,255,0.03)', padding: '6px', borderRadius: 6 }}>
          <label style={{ ...labelStyle, color: '#4ade80' }}>Z Sapması</label>
          <SliderRow label="" value={offsetZ} min={-10} max={10} step={0.1} color="#4ade80"
            onChange={v => updateHotspot(hs.id, { offsetZ: v })} displayFn={v => v.toFixed(1)} />
        </div>
      </div>

      {/* Rotation Y */}
      <div style={{ background: 'rgba(196,132,252,0.06)', border: '1px solid rgba(196,132,252,0.15)', padding: '8px', borderRadius: 8 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(196,132,252,0.9)', marginBottom: 4 }}>↻ Bakış Açısı (Y Dönüşü)</div>
        <SliderRow label="Derece" value={radToDeg(rotationY)} min={-180} max={180} step={5} color="#c084fc"
          onChange={d => updateHotspot(hs.id, { rotationY: degToRad(d) })} displayFn={v => `${v}°`} />
      </div>

      {/* Y Offset */}
      <div style={{ background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.15)', padding: '8px', borderRadius: 8 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'rgba(34,211,238,0.9)', marginBottom: 4 }}>↕ Yükselti (Y Offset)</div>
        <SliderRow label="Yükseklik" value={yOffset} min={-10} max={10} step={0.05} color="#22d3ee"
          onChange={v => updateHotspot(hs.id, { yOffset: v })} displayFn={v => v.toFixed(2)} />
      </div>

      {/* Anim selector */}
      <div style={{ background: 'rgba(255,255,255,0.03)', padding: '8px', borderRadius: 8 }}>
        <label style={labelStyle}>Oynatılacak Animasyon / Model</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
          {['Idle', 'Idle2', 'Walk', 'Run', 'Sit', 'Type', 'Wave', 'SittingModel'].map(a => (
            <button key={a} onClick={() => updateHotspot(hs.id, { anim: a })} style={{
              padding: '6px 10px', borderRadius: 6, border: anim === a ? '1px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
              background: anim === a ? 'rgba(56,189,248,0.2)' : 'rgba(255,255,255,0.05)',
              color: anim === a ? '#38bdf8' : 'rgba(255,255,255,0.4)',
              cursor: 'pointer', fontSize: 10, fontWeight: 700,
            }}>
              {a === 'SittingModel' ? '🪑 SittingModel' : a}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Zone/Path/Hotspot Editor Panel ──────────────────────────────────────────
function ZoneEditorPanel() {
  const zoneEditorMode      = useStore(s => s.zoneEditorMode);
  const setZoneMode         = useStore(s => s.setZoneEditorMode);
  const hotspots            = useStore(s => s.hotspots);
  const paths               = useStore(s => s.paths);
  const currentPathPoints   = useStore(s => s.currentPathPoints);
  const updateHotspot       = useStore(s => s.updateHotspot);
  const removeHotspot       = useStore(s => s.removeHotspot);
  const removePath          = useStore(s => s.removePath);
  const addPath             = useStore(s => s.addPath);
  const clearPathPoints     = useStore(s => s.clearPathPoints);
  const editingHotspotId    = useStore(s => s.editingHotspotId);
  const setEditingHotspotId = useStore(s => s.setEditingHotspotId);
  const agents              = useStore(s => s.agents);

  if (editingHotspotId) {
    const hs = hotspots.find(h => h.id === editingHotspotId);
    if (!hs) { setEditingHotspotId(null); return null; }
    return <HotspotDummyEditor hs={hs} onClose={() => setEditingHotspotId(null)} updateHotspot={updateHotspot} />;
  }

  const ZONE_MODES = [
    { id: 'path',    label: 'Yol Çiz',        icon: '🛤️', color: '#f59e0b' },
    { id: 'hotspot', label: 'Hotspot Ekle',   icon: '🔵', color: '#38bdf8' },
    { id: 'delete',  label: 'Sil',            icon: '🗑', color: '#f87171' },
  ];



  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>

      {/* Mode selector */}
      <div style={{ display: 'flex', gap: 5 }}>
        {ZONE_MODES.map(m => (
          <button key={m.id}
            onClick={() => {
              if (m.id === 'path' && zoneEditorMode === 'path') {
                // Butona tekrar basılınca → yolu tamamla veya iptal
                if (currentPathPoints.length >= 2) {
                  addPath(currentPathPoints, `Yol ${paths.length + 1}`);
                } else {
                  clearPathPoints();
                  setZoneMode(null);
                }
              } else {
                setZoneMode(zoneEditorMode === m.id ? null : m.id);
              }
            }}
            style={{
              flex: 1, padding: '7px 0', borderRadius: 8, border: 'none',
              background: zoneEditorMode === m.id ? `${m.color}30` : 'rgba(255,255,255,0.05)',
              color: zoneEditorMode === m.id ? m.color : 'rgba(255,255,255,0.45)',
              cursor: 'pointer', fontSize: 10, fontWeight: 700,
              outline: zoneEditorMode === m.id ? `1px solid ${m.color}60` : '1px solid rgba(255,255,255,0.08)',
              transition: 'all 0.15s',
            }}
          >
            <div style={{ fontSize: 14 }}>{m.icon}</div>
            <div style={{ marginTop: 2, whiteSpace: 'nowrap' }}>
              {m.id === 'path' && zoneEditorMode === 'path' && currentPathPoints.length >= 2
                ? '✓ Tamamla' : m.label}
            </div>
          </button>
        ))}
      </div>

      {/* Hints */}
      {zoneEditorMode === 'path' && (
        <div style={{
          background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)',
          borderRadius: 8, padding: '7px 10px', fontSize: 10,
          color: 'rgba(245,158,11,0.9)', lineHeight: 1.6,
        }}>
          🛤️ <strong>Sahneye tıkla</strong> — her tıklamada yol noktası eklenir.<br/>
          <span style={{ opacity: 0.7 }}>Çift tıkla veya <strong>Tamamla</strong> butonuna bas → yol kaydedilir.</span>
          {currentPathPoints.length > 0 && (
            <div style={{ marginTop: 4, opacity: 0.8 }}>
              📍 {currentPathPoints.length} nokta eklendi
              <button onClick={() => clearPathPoints()} style={{
                marginLeft: 8, padding: '1px 8px', borderRadius: 4, border: '1px solid rgba(245,158,11,0.4)',
                background: 'transparent', color: '#f59e0b', cursor: 'pointer', fontSize: 9,
              }}>İptal</button>
            </div>
          )}
        </div>
      )}
      {zoneEditorMode === 'hotspot' && (
        <div style={{
          background: 'rgba(56,189,248,0.07)', border: '1px solid rgba(56,189,248,0.2)',
          borderRadius: 8, padding: '7px 10px', fontSize: 10,
          color: 'rgba(56,189,248,0.8)', lineHeight: 1.5,
        }}>
          🔵 <strong>3D sahnede boş bir yere tıklayın</strong> — etkileşim noktası oluşturulacak.
          <span style={{ color: 'rgba(56,189,248,0.5)' }}> DB'ye otomatik kaydedilir.</span>
        </div>
      )}

      {/* Paths list */}
      {paths.length > 0 && (
        <div style={{
          background: 'rgba(245,158,11,0.05)', border: '1px solid rgba(245,158,11,0.15)',
          borderRadius: 8, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 5,
        }}>
          <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
            color: 'rgba(245,158,11,0.7)', marginBottom: 2 }}>🛤️ Çizili Yollar ({paths.length})</div>
          {paths.map(p => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ flex: 1, fontSize: 10, color: '#e2e8f0' }}>{p.label}</span>
              <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)' }}>{p.points.length} nokta</span>
              <button onClick={() => removePath(p.id)} style={{
                background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
                borderRadius: 5, color: '#f87171', cursor: 'pointer', fontSize: 10, padding: '2px 6px',
              }}>✕</button>
            </div>
          ))}
        </div>
      )}

      {/* Hotspots list */}
      {hotspots.length > 0 && (
        <div style={{
          background: 'rgba(56,189,248,0.05)', border: '1px solid rgba(56,189,248,0.15)',
          borderRadius: 8, padding: '8px 10px', display: 'flex', flexDirection: 'column', gap: 8,
        }}>
          <div style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
            color: 'rgba(56,189,248,0.7)', marginBottom: 2 }}>🔵 Etkileşim Noktaları ({hotspots.length})</div>
          {hotspots.map(h => {
            const htDef      = HOTSPOT_TYPES.find(t => t.id === h.type) ?? HOTSPOT_TYPES[0];
            const agentColor = h.assignedAgent
              ? (AGENT_COLORS[h.assignedAgent] ?? '#94a3b8') : null;
            // Bu hotspot'a atanabilecek ajanlar = bu türdeki (type) BAŞKA bir hotspot'a atanmamış olanlar + kendisi
            const availableAgents = agents.filter(a => {
              if (a.name === h.assignedAgent) return true;
              return !hotspots.some(other => other.id !== h.id && other.type === h.type && other.assignedAgent === a.name);
            });
            return (
              <div key={h.id} style={{ display: 'flex', flexDirection: 'column', gap: 5,
                background: 'rgba(255,255,255,0.03)', borderRadius: 7, padding: '7px 8px',
                border: h.assignedAgent ? `1px solid ${agentColor}44` : '1px solid rgba(255,255,255,0.06)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {/* Label */}
                  <input value={h.label} onChange={e => updateHotspot(h.id, { label: e.target.value })}
                    style={{
                      flex: 1, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.08)',
                      borderRadius: 5, padding: '3px 7px', color: '#e2e8f0', fontSize: 10, outline: 'none',
                    }} />
                  {/* Type */}
                  <select value={h.type} onChange={e => updateHotspot(h.id, { type: e.target.value })}
                    style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 5, padding: '3px 5px', color: '#e2e8f0', fontSize: 9, outline: 'none' }}>
                    {HOTSPOT_TYPES.map(t => <option key={t.id} value={t.id}>{t.icon} {t.label}</option>)}
                  </select>
                  {/* Edit/Delete */}
                  <button onClick={() => setEditingHotspotId(h.id)} style={{
                    background: 'rgba(56,189,248,0.1)', border: '1px solid rgba(56,189,248,0.25)',
                    borderRadius: 5, color: '#38bdf8', cursor: 'pointer', fontSize: 10, padding: '2px 6px',
                  }}>✏️</button>
                  <button onClick={() => removeHotspot(h.id)} style={{
                    background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
                    borderRadius: 5, color: '#f87171', cursor: 'pointer', fontSize: 10, padding: '2px 6px',
                  }}>✕</button>
                </div>

                {/* Agent assignment (1-to-1) */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {agentColor && (
                    <div style={{ width: 10, height: 10, borderRadius: '50%',
                      background: agentColor, flexShrink: 0 }} />
                  )}
                  <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.4)', minWidth: 38 }}>Ajan:</span>
                  <select
                    value={h.assignedAgent ?? ''}
                    onChange={e => updateHotspot(h.id, { assignedAgent: e.target.value || null })}
                    style={{
                      flex: 1, background: 'rgba(255,255,255,0.06)', border: h.assignedAgent
                        ? `1px solid ${agentColor}77` : '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 5, padding: '3px 5px',
                      color: h.assignedAgent ? (agentColor ?? '#e2e8f0') : '#e2e8f0',
                      fontSize: 9, outline: 'none',
                    }}>
                    <option value="">— Atanmamış —</option>
                    {availableAgents.map(a => (
                      <option key={a.name} value={a.name}>{a.name}</option>
                    ))}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {paths.length === 0 && hotspots.length === 0 && (
        <div style={{ textAlign: 'center', padding: '12px 0',
          color: 'rgba(255,255,255,0.2)', fontSize: 11 }}>
          Henüz yol veya hotspot yok — yukarıdan mod seçip sahneye tıkla
        </div>
      )}
    </div>
  );
}

// ─── Main Admin Panel ──────────────────────────────────────────────────────────
export default function AdminPanel() {
  const [showLogin, setShowLogin]       = useState(false);
  const [showAddAgent, setShowAddAgent] = useState(false);
  const [isOpen, setIsOpen]             = useState(false);
  const [search, setSearch]             = useState('');
  const [activeTab, setActiveTab]       = useState('agents'); // 'agents' | 'zones'
  const agents                          = useStore(s => s.agents);
  const updateAgentFull                 = useStore(s => s.updateAgentFull);
  const addAgent                        = useStore(s => s.addAgent);
  const removeAgent                     = useStore(s => s.removeAgent);
  const dragMode                        = useStore(s => s.dragMode);
  const setDragMode                     = useStore(s => s.setDragMode);
  const agentScale                      = useStore(s => s.agentScale);
  const setAgentScale                   = useStore(s => s.setAgentScale);
  const groundY                         = useStore(s => s.groundY);
  const setGroundY                      = useStore(s => s.setGroundY);
  const zoneEditorMode                  = useStore(s => s.zoneEditorMode);
  const setZoneEditorMode               = useStore(s => s.setZoneEditorMode);
  const paths                           = useStore(s => s.paths);
  const hotspots                        = useStore(s => s.hotspots);
  const ceoChairPos                     = useStore(s => s.ceoChairPos);
  const setCeoChairPos                  = useStore(s => s.setCeoChairPos);

  const handleOpen         = () => setShowLogin(true);
  const handleLoginSuccess = () => { setShowLogin(false); setIsOpen(true); };
  const handleClose        = () => {
    setIsOpen(false);
    setDragMode(false);
    setZoneEditorMode(null);
  };

  const handleSave   = useCallback(async (name, props) => { updateAgentFull(name, props); }, [updateAgentFull]);
  const handleRemove = useCallback((name) => {
    if (window.confirm(`"${name}" ajanını kaldırmak istediğinize emin misiniz?`)) removeAgent(name);
  }, [removeAgent]);
  const handleAddAgent = useCallback((name, color) => { addAgent(name, color); }, [addAgent]);

  const filtered = agents.filter(a => a.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <>
      {/* Trigger Button */}
      <button
        onClick={isOpen ? handleClose : handleOpen}
        id="admin-panel-btn"
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '11px 14px', borderRadius: 10, border: '1px solid rgba(139,92,246,0.3)',
          cursor: 'pointer', textAlign: 'left', width: '100%',
          background: isOpen
            ? 'linear-gradient(135deg,#7c3aed,#4f46e5)'
            : 'rgba(139,92,246,0.08)',
          color: isOpen ? '#fff' : 'rgba(255,255,255,0.55)',
          fontWeight: 600, fontSize: 13, transition: 'all 0.2s ease',
          boxShadow: isOpen ? '0 0 18px rgba(124,58,237,0.4)' : 'none',
          outline: 'none',
        }}
      >
        <span style={{ fontSize: 16 }}>🛡️</span>
        <span>Admin Modu</span>
        {isOpen && (
          <span style={{
            marginLeft: 'auto', fontSize: 9, fontWeight: 700,
            letterSpacing: '0.1em', opacity: 0.8,
            background: 'rgba(255,255,255,0.15)',
            padding: '2px 6px', borderRadius: 4,
          }}>AKTİF</span>
        )}
      </button>

      {/* Login modal */}
      {showLogin && (
        <AdminLogin
          onSuccess={handleLoginSuccess}
          onClose={() => setShowLogin(false)}
        />
      )}

      {/* Add Agent modal */}
      {showAddAgent && (
        <AddAgentModal
          existingNames={agents.map(a => a.name)}
          onAdd={handleAddAgent}
          onClose={() => setShowAddAgent(false)}
        />
      )}

      {/* Full editor panel */}
      {isOpen && (
        <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 6 }}>

          {/* Header */}
          <div style={{
            background: 'rgba(139,92,246,0.08)', border: '1px solid rgba(139,92,246,0.2)',
            borderRadius: 10, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 8,
          }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em',
                textTransform: 'uppercase', color: 'rgba(139,92,246,0.9)' }}>🛡️ Admin Kontrol Paneli</div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.28)', marginTop: 2 }}>
                Tüm değişiklikler veritabanına kalıcı olarak kaydedilir
              </div>
            </div>
            <button onClick={handleClose} style={{
              background: 'transparent', border: 'none',
              color: 'rgba(255,255,255,0.3)', cursor: 'pointer', fontSize: 14, padding: '0 4px',
            }}>✕</button>
          </div>

          {/* ─── Tab Switcher ─── */}
          <div style={{ display: 'flex', gap: 4, background: 'rgba(255,255,255,0.04)',
            borderRadius: 8, padding: 3 }}>
            {[
              { id: 'agents', icon: '🤖', label: 'Ajanlar' },
              { id: 'zones',  icon: '🗺️', label: 'Yollar & Hotspot’lar',
                badge: paths.length + hotspots.length > 0
                  ? paths.length + hotspots.length : null },
            ].map(tab => (
              <button key={tab.id} onClick={() => {
                setActiveTab(tab.id);
                // Exit zone editor when switching away
                if (tab.id !== 'zones') setZoneEditorMode(null);
              }} style={{
                flex: 1, padding: '7px 0', borderRadius: 6, border: 'none',
                background: activeTab === tab.id
                  ? tab.id === 'zones' ? 'linear-gradient(135deg,#16a34a,#15803d)'
                  : 'linear-gradient(135deg,#7c3aed,#4f46e5)' : 'transparent',
                color: activeTab === tab.id ? '#fff' : 'rgba(255,255,255,0.45)',
                cursor: 'pointer', fontSize: 11, fontWeight: 700,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                transition: 'all 0.2s',
                boxShadow: activeTab === tab.id ? '0 0 12px rgba(124,58,237,0.3)' : 'none',
              }}>
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
                {tab.badge && (
                  <span style={{
                    background: 'rgba(255,255,255,0.2)', borderRadius: 10,
                    padding: '1px 6px', fontSize: 9, fontWeight: 800,
                  }}>{tab.badge}</span>
                )}
              </button>
            ))}
          </div>

          {/* ════ AGENTS TAB ════ */}
          {activeTab === 'agents' && <>

          {/* ─── Add Agent Button ─── */}
          <button
            onClick={() => setShowAddAgent(true)}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(52,211,153,0.3)',
              cursor: 'pointer', width: '100%', textAlign: 'left',
              background: 'rgba(52,211,153,0.08)',
              transition: 'all 0.2s ease', outline: 'none',
            }}
          >
            <span style={{ fontSize: 16 }}>➕</span>
            <span style={{ fontSize: 12, fontWeight: 700, color: 'rgba(52,211,153,0.85)',
              letterSpacing: '0.04em' }}>Yeni Ajan Ekle</span>
            <span style={{ marginLeft: 'auto', fontSize: 9, fontWeight: 700,
              color: 'rgba(52,211,153,0.5)', letterSpacing: '0.08em' }}>
              {agents.length} ajan aktif
            </span>
          </button>

          {/* ─── Drag Mode Toggle ─── */}
          <button
            id="drag-mode-toggle"
            onClick={() => setDragMode(!dragMode)}
            style={{
              display: 'flex', alignItems: 'center', gap: 8,
              padding: '10px 14px', borderRadius: 10, border: 'none',
              cursor: 'pointer', width: '100%', textAlign: 'left',
              background: dragMode
                ? 'linear-gradient(135deg,#f59e0b,#d97706)'
                : 'rgba(245,158,11,0.08)',
              boxShadow: dragMode ? '0 0 18px rgba(245,158,11,0.45)' : 'none',
              transition: 'all 0.25s ease', outline: 'none',
            }}
          >
            <span style={{ fontSize: 16 }}>{dragMode ? '✋' : '🖱️'}</span>
            <span style={{
              fontSize: 12, fontWeight: 700, letterSpacing: '0.04em',
              color: dragMode ? '#fff' : 'rgba(245,158,11,0.75)',
            }}>
              {dragMode ? 'Sürükleme Modu AKTİF' : 'Sürükleme Modunu Etkinleştir'}
            </span>
            <span style={{
              marginLeft: 'auto',
              width: 32, height: 18, borderRadius: 9,
              background: dragMode ? 'rgba(255,255,255,0.3)' : 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.15)',
              position: 'relative', flexShrink: 0, transition: 'background 0.2s',
            }}>
              <span style={{
                position: 'absolute', top: 2,
                left: dragMode ? 15 : 2,
                width: 12, height: 12, borderRadius: '50%',
                background: dragMode ? '#fff' : 'rgba(255,255,255,0.4)',
                transition: 'left 0.2s, background 0.2s',
              }} />
            </span>
          </button>

          {dragMode && (
            <div style={{
              background: 'rgba(245,158,11,0.07)', border: '1px solid rgba(245,158,11,0.2)',
              borderRadius: 8, padding: '7px 12px', fontSize: 10, color: 'rgba(245,158,11,0.8)', lineHeight: 1.5,
            }}>
              💡 <strong>3D sahnede</strong> bir ajana tıklayıp tutun, ardından sürükleyerek yeni pozisyona bırakın.
              Bıraktığınızda koordinatlar otomatik DB'ye kaydedilir.
            </div>
          )}

          {/* ─── Ground Y Slider ─── */}
          <div style={{
            background: 'rgba(34,211,238,0.06)', border: '1px solid rgba(34,211,238,0.18)',
            borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 7,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 14 }}>📐</span>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em',
                color: 'rgba(34,211,238,0.9)', flex: 1 }}>Zemin Seviyesi (Y)</span>
              {[-2, -1, 0, 1, 2, 3].map(v => (
                <button key={v} onClick={() => setGroundY(v)} style={{
                  padding: '2px 6px', borderRadius: 5, border: 'none',
                  background: groundY === v ? 'rgba(34,211,238,0.3)' : 'rgba(255,255,255,0.06)',
                  color: groundY === v ? '#22d3ee' : 'rgba(255,255,255,0.4)',
                  cursor: 'pointer', fontSize: 10, fontWeight: 700, transition: 'all 0.15s',
                }}>{v}</button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button onClick={() => setGroundY(parseFloat((groundY - 0.1).toFixed(2)))} style={{
                width: 24, height: 24, borderRadius: 6, border: '1px solid rgba(34,211,238,0.25)',
                background: 'rgba(34,211,238,0.08)', color: '#22d3ee', cursor: 'pointer', fontSize: 14,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>−</button>
              <input type="range" min={-10} max={20} step={0.05} value={groundY}
                onChange={e => setGroundY(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#22d3ee', height: 4, cursor: 'pointer' }}
              />
              <button onClick={() => setGroundY(parseFloat((groundY + 0.1).toFixed(2)))} style={{
                width: 24, height: 24, borderRadius: 6, border: '1px solid rgba(34,211,238,0.25)',
                background: 'rgba(34,211,238,0.08)', color: '#22d3ee', cursor: 'pointer', fontSize: 14,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>+</button>
              <span style={{ minWidth: 44, textAlign: 'right', fontSize: 12, fontWeight: 800,
                color: '#22d3ee', fontFamily: "'Courier New', monospace" }}>{groundY.toFixed(2)}</span>
            </div>
            <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', letterSpacing: '0.04em', textAlign: 'center' }}>
              Ajanların ayakları bu Y seviyesine oturur · − aşağı, + yukarı
            </div>
          </div>

          {/* ─── Agent Scale ─── */}
          <div style={{
            background: 'rgba(56,189,248,0.06)', border: '1px solid rgba(56,189,248,0.18)',
            borderRadius: 10, padding: '10px 12px', display: 'flex', flexDirection: 'column', gap: 7,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 14 }}>📐</span>
              <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.06em',
                color: 'rgba(56,189,248,0.9)', flex: 1 }}>Ajan Boyutu</span>
              {[4, 6, 8, 12, 16].map(v => (
                <button key={v} onClick={() => setAgentScale(v)} style={{
                  padding: '2px 7px', borderRadius: 5, border: 'none',
                  background: agentScale === v ? 'rgba(56,189,248,0.3)' : 'rgba(255,255,255,0.06)',
                  color: agentScale === v ? '#38bdf8' : 'rgba(255,255,255,0.4)',
                  cursor: 'pointer', fontSize: 10, fontWeight: 700, transition: 'all 0.15s',
                }}>{v}</button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button onClick={() => setAgentScale(Math.max(1, agentScale - 1))} style={{
                width: 24, height: 24, borderRadius: 6, border: '1px solid rgba(56,189,248,0.25)',
                background: 'rgba(56,189,248,0.08)', color: '#38bdf8', cursor: 'pointer', fontSize: 14,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>−</button>
              <input type="range" min={1} max={24} step={0.5} value={agentScale}
                onChange={e => setAgentScale(Number(e.target.value))}
                style={{ flex: 1, accentColor: '#38bdf8', height: 4, cursor: 'pointer' }}
              />
              <button onClick={() => setAgentScale(Math.min(24, agentScale + 1))} style={{
                width: 24, height: 24, borderRadius: 6, border: '1px solid rgba(56,189,248,0.25)',
                background: 'rgba(56,189,248,0.08)', color: '#38bdf8', cursor: 'pointer', fontSize: 14,
                display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
              }}>+</button>
              <span style={{ minWidth: 32, textAlign: 'right', fontSize: 12, fontWeight: 800,
                color: '#38bdf8', fontFamily: "'Courier New', monospace" }}>{agentScale}</span>
            </div>
            <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', letterSpacing: '0.04em', textAlign: 'center' }}>
              Tüm ajanlar aynı anda güncellenir · Min 1 / Max 24
            </div>
          </div>

          {/* ─── CEO Chair Position ─── */}
          <div style={{
            background: 'rgba(15,15,25,0.6)',
            border: '1px solid rgba(255,255,255,0.12)',
            borderRadius: 10, padding: '10px 12px',
            display: 'flex', flexDirection: 'column', gap: 8,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2 }}>
              <span style={{ fontSize: 16 }}>👑</span>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#e2e8f0', letterSpacing: '0.04em' }}>CEO Koltuk Pozisyonu</div>
                <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)', marginTop: 1 }}>CEO sadece bu noktada oturur</div>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <div>
                <label style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
                  color: '#f87171', display: 'block', marginBottom: 4 }}>X</label>
                <input
                  type="number" step="0.1"
                  value={ceoChairPos[0].toFixed(2)}
                  onChange={e => setCeoChairPos([parseFloat(e.target.value)||0, ceoChairPos[1], ceoChairPos[2]])}
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(248,113,113,0.3)',
                    borderRadius: 6, padding: '5px 8px', color: '#f87171',
                    fontSize: 12, outline: 'none', fontFamily: "'Courier New',monospace",
                  }}
                />
              </div>
              <div>
                <label style={{ fontSize: 9, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase',
                  color: '#4ade80', display: 'block', marginBottom: 4 }}>Z</label>
                <input
                  type="number" step="0.1"
                  value={ceoChairPos[2].toFixed(2)}
                  onChange={e => setCeoChairPos([ceoChairPos[0], ceoChairPos[1], parseFloat(e.target.value)||0])}
                  style={{
                    width: '100%', boxSizing: 'border-box',
                    background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(74,222,128,0.3)',
                    borderRadius: 6, padding: '5px 8px', color: '#4ade80',
                    fontSize: 12, outline: 'none', fontFamily: "'Courier New',monospace",
                  }}
                />
              </div>
            </div>
            <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.25)', textAlign: 'center' }}>
              📍 {ceoChairPos[0].toFixed(1)}, {ceoChairPos[2].toFixed(1)} · Değiştirince CEO anında taşınır
            </div>
          </div>

          {/* Search / filter */}
          <input
            placeholder="🔍 Ajan ara…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.08)',
              borderRadius: 8, padding: '7px 11px', color: '#e2e8f0', fontSize: 12, outline: 'none',
              width: '100%', boxSizing: 'border-box',
            }}
          />

          {/* Stat bar */}
          <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
            {MODES.map(m => {
              const count = agents.filter(a => a.mode === m).length;
              return (
                <div key={m} style={{
                  flex: 1, minWidth: 60, textAlign: 'center',
                  background: `${MODE_COLORS[m]}12`, border: `1px solid ${MODE_COLORS[m]}30`,
                  borderRadius: 7, padding: '4px 0',
                }}>
                  <div style={{ fontSize: 14, fontWeight: 800, color: MODE_COLORS[m] }}>{count}</div>
                  <div style={{ fontSize: 8, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.1em' }}>{m}</div>
                </div>
              );
            })}
            <div style={{
              flex: 1, minWidth: 60, textAlign: 'center',
              background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.3)',
              borderRadius: 7, padding: '4px 0',
            }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#fbbf24' }}>
                {agents.filter(a => a.poseLocked).length}
              </div>
              <div style={{ fontSize: 8, color: 'rgba(255,255,255,0.35)', letterSpacing: '0.1em' }}>KİLİTLİ</div>
            </div>
          </div>

          {/* Agent cards */}
          <div style={{
            display: 'flex', flexDirection: 'column', gap: 7,
            maxHeight: 560, overflowY: 'auto', paddingRight: 4,
          }}>
            {filtered.map(agent => (
              <AgentEditor
                key={agent.name}
                agent={agent}
                onSave={handleSave}
                onRemove={handleRemove}
              />
            ))}
            {filtered.length === 0 && (
              <div style={{ textAlign: 'center', padding: '24px 0',
                color: 'rgba(255,255,255,0.25)', fontSize: 12 }}>Eşleşen ajan bulunamadı</div>
            )}
          </div>

          </> /* end AGENTS TAB */}

          {/* ════ ZONES TAB ════ */}
          {activeTab === 'zones' && (
            <ZoneEditorPanel />
          )}

          {/* Footer */}
          <div style={{
            fontSize: 9, color: 'rgba(255,255,255,0.2)',
            textAlign: 'center', padding: '4px 0', letterSpacing: '0.05em',
          }}>
            {activeTab === 'agents'
              ? `${agents.length} ajan · Değişiklikler anlık etki eder ve DB'ye kaydedilir`
              : `${paths.length} yol · ${hotspots.length} hotspot`}
          </div>
        </div>
      )}

      <style>{`
        div::-webkit-scrollbar { width: 4px; }
        div::-webkit-scrollbar-track { background: transparent; }
        div::-webkit-scrollbar-thumb { background: rgba(139,92,246,0.3); border-radius: 2px; }
      `}</style>
    </>
  );
}
