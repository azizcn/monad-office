import React from 'react';
import { Html } from '@react-three/drei';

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
  CEO:     '#d4af37',
};

export default function SpeechBubble({ name, text, replyTo, position }) {
  if (!text) return null;

  const color = AGENT_COLORS[name] ?? '#94a3b8';

  return (
    <Html position={[position[0], position[1] + 2.4, position[2]]} center zIndexRange={[100, 0]}>
      <div style={{
        position: 'relative',
        maxWidth: 220,
        minWidth: 110,
        background: 'rgba(8, 10, 22, 0.88)',
        backdropFilter: 'blur(12px)',
        border: `1.5px solid ${color}55`,
        borderRadius: 14,
        padding: '8px 12px 10px',
        boxShadow: `0 4px 24px rgba(0,0,0,0.6), 0 0 12px ${color}22`,
        pointerEvents: 'none',
        animation: 'speechIn 0.25s ease-out',
      }}>
        {/* Yanıt bağlantısı */}
        {replyTo && (
          <div style={{
            fontSize: 9,
            color: `${color}99`,
            marginBottom: 4,
            fontStyle: 'italic',
            letterSpacing: '0.04em',
          }}>
            ↩ {replyTo}'e yanıt
          </div>
        )}

        {/* İsim */}
        <div style={{
          fontSize: 9,
          fontWeight: 800,
          color,
          marginBottom: 4,
          textTransform: 'uppercase',
          letterSpacing: '0.12em',
        }}>
          {name}
        </div>

        {/* Metin */}
        <div style={{
          fontSize: 11,
          color: 'rgba(255,255,255,0.90)',
          lineHeight: 1.55,
          wordBreak: 'break-word',
        }}>
          {text}
        </div>

        {/* Kuyruk */}
        <div style={{
          position: 'absolute',
          bottom: -7,
          left: '50%',
          transform: 'translateX(-50%) rotate(45deg)',
          width: 12,
          height: 12,
          background: 'rgba(8,10,22,0.88)',
          border: `1.5px solid ${color}55`,
          borderTop: 'none',
          borderLeft: 'none',
        }} />
      </div>

      <style>{`
        @keyframes speechIn {
          from { opacity: 0; transform: translateY(6px) scale(0.95); }
          to   { opacity: 1; transform: translateY(0)  scale(1); }
        }
      `}</style>
    </Html>
  );
}
