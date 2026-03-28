import React from 'react';
import { Html } from '@react-three/drei';

export default function SpeechBubble({ name, text, position }) {
  if (!text) return null;

  return (
    <Html position={[position[0], position[1] + 2.5, position[2]]} center zIndexRange={[100, 0]}>
      <div className="bg-white/90 backdrop-blur-md rounded-2xl shadow-xl p-4 max-w-xs transition-all duration-300 pointer-events-none transform scale-100 opacity-100">
        <div className="text-xs font-bold text-gray-500 mb-1 uppercase tracking-wider">{name}</div>
        <div className="text-sm text-gray-800 leading-relaxed break-words">{text}</div>
        {/* Bubble tail */}
        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-4 h-4 bg-white/90 rotate-45 transform origin-center"></div>
      </div>
    </Html>
  );
}
