import { create } from 'zustand';

// ─── Constants ────────────────────────────────────────────────────────────────
const API = 'http://localhost:8000';
const ADMIN = { admin_user: 'admin', admin_pass: 'admin' };

const DESK_POOL = [
  [-139.577, 0, -93.5807],
  [-142.969, 0, -19.2259],
  [-231.691, 0, -79.4214],
  [-156.608, 0, -180.014],
  [-258.069, 0, -196.214],
  [-287.059, 0, -81.4141],
  [-200.081, 0, -84.8015],
];

function shuffledDesks() {
  const arr = [...DESK_POOL];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const desks = shuffledDesks();

const DEFAULT_AGENT_EXTRAS = {
  rotationY: 0,
  yOffset: 0,
  poseLocked: false,
  poseAnim: 'Idle',
  useSittingModel: false,
};

// ─── Zone ID helpers ──────────────────────────────────────────────────────────
let _zoneId = 1;
export const nextZoneId = () => `zone_${_zoneId++}`;
let _hotspotId = 1;
export const nextHotspotId = () => `hs_${_hotspotId++}`;

// ─── Persist helpers (fire-and-forget) ───────────────────────────────────────
function persistJSON(path, body) {
  fetch(`${API}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...ADMIN, ...body }),
  }).catch(err => console.error(`[Admin persist] ${path}:`, err));
}

// ─── Default agents ───────────────────────────────────────────────────────────
const DEFAULT_AGENTS = [
  { name: 'Bob',     position: [ 2,    0,  3], mode: 'WORK', speech: '', desk: DESK_POOL[0], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Alice',   position: [-2,    0,  3], mode: 'WORK', speech: '', desk: DESK_POOL[1], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Charlie', position: [ 0,    0,  5], mode: 'WORK', speech: '', desk: DESK_POOL[2], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Dana',    position: [-2.8,  0,  1], mode: 'WORK', speech: '', desk: DESK_POOL[3 % DESK_POOL.length], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Eve',     position: [ 2.8,  0,  1], mode: 'WORK', speech: '', desk: DESK_POOL[4 % DESK_POOL.length], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Frank',   position: [ 0,    0,  7], mode: 'WORK', speech: '', desk: DESK_POOL[5 % DESK_POOL.length], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Grace',   position: [-3.5,  0, -1], mode: 'WORK', speech: '', desk: DESK_POOL[6 % DESK_POOL.length], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Hank',    position: [ 3.5,  0, -1], mode: 'WORK', speech: '', desk: DESK_POOL[0], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Iris',    position: [-1.5,  0, -2], mode: 'WORK', speech: '', desk: DESK_POOL[1], ...DEFAULT_AGENT_EXTRAS },
  { name: 'Jake',    position: [ 1.5,  0, -2], mode: 'WORK', speech: '', desk: DESK_POOL[2], ...DEFAULT_AGENT_EXTRAS },
  // CEO — siyah temalı, sadece koltukta oturur
  {
    name: 'CEO', position: [5, 0, 8], mode: 'WORK', speech: '',
    desk: [5, 0, 8], color: '#1a1a2a',
    ...DEFAULT_AGENT_EXTRAS,
    poseLocked: true, poseAnim: 'Idle', useSittingModel: false,
  },
];

// ─── Store ────────────────────────────────────────────────────────────────────
const useStore = create((set, get) => ({
  wallet: null,
  topic: null,
  globalMode: 'WORK',
  agents: DEFAULT_AGENTS,

  // ── Meeting / CEO controls ────────────────────────────────────────────────
  meetingActive: false,
  setMeetingActive: (val) => {
    set({ meetingActive: val });
    // Sync with backend mode
    const wallet = get().wallet;
    if (wallet) {
      fetch('http://localhost:8000/mode', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ wallet, mode: val ? 'DEBATE' : 'WORK' }),
      }).catch(() => {});
    }
  },

  // CEO koltuk pozisyonu — admin panelinden kaydedilir
  ceoChairPos: [5, 0, 8],
  setCeoChairPos: (pos) => {
    set({ ceoChairPos: pos });
    persistJSON('/admin/scene/ceo', { ceo_chair_pos: pos });
  },

  // ── Chat ────────────────────────────────────────────────────────────────
  chatHistory: [],  // [{ id, role:'user'|'agent', agent_name, text, ts }]
  wsRef: { current: null },  // persisted across renders

  addChatMessage: (msg) => set((state) => ({
    chatHistory: [...state.chatHistory.slice(-100), { id: Date.now() + Math.random(), ...msg }],
  })),

  setChatHistory: (msgs) => set({ chatHistory: msgs }),

  sendUserMessage: (text, targetAgent = null) => {
    const ws = get().wsRef.current;
    if (!ws || ws.readyState !== 1) {
      console.warn('[WS] Bağlantı yok');
      return;
    }
    // Optimistik: kullanıcı mesajını hemen ekle
    get().addChatMessage({ role: 'user', agent_name: 'Sen', text, ts: new Date().toISOString() });
    ws.send(JSON.stringify({ type: 'user_message', text, target_agent: targetAgent }));
  },

  // Walk & Interaction Zones
  walkZones: [],
  hotspots:  [],

  // Zone editor mode: null | 'walkZone' | 'hotspot' | 'delete'
  zoneEditorMode: null,
  setZoneEditorMode: (mode) => set({ zoneEditorMode: mode }),

  editingHotspotId: null,
  setEditingHotspotId: (id) => set({ editingHotspotId: id }),

  // ── Scene visual config ──────────────────────────────────────────────────
  dragMode:   false,
  setDragMode: (val) => set({ dragMode: val }),

  agentScale: 8,
  setAgentScale: (val) => {
    set({ agentScale: val });
    persistJSON('/admin/scene', { agent_scale: val, ground_y: get().groundY });
  },

  groundY: 0,
  setGroundY: (val) => {
    set({ groundY: val });
    persistJSON('/admin/scene', { agent_scale: get().agentScale, ground_y: val });
  },

  // ── Walk zones ────────────────────────────────────────────────────────────
  addWalkZone: (zone) => {
    set((state) => {
      const next = [...state.walkZones, { id: nextZoneId(), label: 'Yürüme Alanı', ...zone }];
      persistJSON('/admin/walkzones', { zones: next });
      return { walkZones: next };
    });
  },
  updateWalkZone: (id, patch) => {
    set((state) => {
      const next = state.walkZones.map(z => z.id === id ? { ...z, ...patch } : z);
      persistJSON('/admin/walkzones', { zones: next });
      return { walkZones: next };
    });
  },
  removeWalkZone: (id) => {
    set((state) => {
      const next = state.walkZones.filter(z => z.id !== id);
      persistJSON('/admin/walkzones', { zones: next });
      return { walkZones: next };
    });
  },

  // ── Hotspots ──────────────────────────────────────────────────────────────
  addHotspot: (hs) => {
    set((state) => {
      const next = [...state.hotspots, { id: nextHotspotId(), type: 'desk', label: 'Etkileşim', radius: 5, ...hs }];
      persistJSON('/admin/hotspots', { hotspots: next });
      return { hotspots: next };
    });
  },
  updateHotspot: (id, patch) => {
    set((state) => {
      const next = state.hotspots.map(h => h.id === id ? { ...h, ...patch } : h);
      persistJSON('/admin/hotspots', { hotspots: next });
      return { hotspots: next };
    });
  },
  removeHotspot: (id) => {
    set((state) => {
      const next = state.hotspots.filter(h => h.id !== id);
      persistJSON('/admin/hotspots', { hotspots: next });
      return { hotspots: next };
    });
  },

  // ── Core agent controls ───────────────────────────────────────────────────
  setSession: (wallet, topic) => set({ wallet, topic }),
  setGlobalMode: (mode) => set({ globalMode: mode }),

  updateAgentPosition: (agentName, position) => set((state) => ({
    agents: state.agents.map(a => a.name === agentName ? { ...a, position } : a),
  })),

  updateAgentState: (agentName, position, mode) => set((state) => ({
    agents: state.agents.map(a => a.name === agentName ? { ...a, position, mode } : a),
  })),

  updateAgentSpeech: (agentName, speech) => set((state) => ({
    agents: state.agents.map(a => a.name === agentName ? { ...a, speech } : a),
  })),

  setAgentRotationY: (agentName, rotationY) => set((state) => ({
    agents: state.agents.map(a => a.name === agentName ? { ...a, rotationY } : a),
  })),

  setAgentYOffset: (agentName, yOffset) => set((state) => ({
    agents: state.agents.map(a => a.name === agentName ? { ...a, yOffset } : a),
  })),

  setAgentPoseLocked: (agentName, poseLocked, poseAnim) => set((state) => ({
    agents: state.agents.map(a =>
      a.name === agentName ? { ...a, poseLocked, poseAnim: poseAnim ?? a.poseAnim } : a
    ),
  })),

  setAgentSittingModel: (agentName, useSittingModel) => set((state) => ({
    agents: state.agents.map(a => a.name === agentName ? { ...a, useSittingModel } : a),
  })),

  // ── updateAgentFull: persist position/mode/speech → DB + extras → admin_config
  updateAgentFull: (agentName, { position, mode, speech, rotationY, yOffset, poseLocked, poseAnim, useSittingModel }) => {
    set((state) => ({
      agents: state.agents.map(a =>
        a.name === agentName
          ? {
              ...a,
              position:  position  ?? a.position,
              mode:      mode      ?? a.mode,
              speech:    speech    ?? a.speech,
              rotationY: rotationY !== undefined ? rotationY : a.rotationY,
              yOffset:   yOffset   !== undefined ? yOffset   : a.yOffset,
              poseLocked: poseLocked !== undefined ? poseLocked : a.poseLocked,
              poseAnim:  poseAnim  ?? a.poseAnim,
              useSittingModel: useSittingModel !== undefined ? useSittingModel : a.useSittingModel,
            }
          : a
      ),
    }));

    const wallet = get().wallet;
    const agent  = get().agents.find(a => a.name === agentName);
    if (!agent) return;

    // 1. Persist position/mode/speech → agent_states table
    if (wallet) {
      fetch(`${API}/admin/agent`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...ADMIN,
          wallet,
          agent_name: agentName,
          position_x: (position ?? agent.position)[0],
          position_z: (position ?? agent.position)[2],
          mode:   mode   ?? agent.mode,
          speech: speech ?? agent.speech,
        }),
      }).catch(err => console.error('[Admin] Position persist failed:', err));
    }

    // 2. Persist visual extras → admin_config table (always, no wallet needed)
    fetch(`${API}/admin/agent/extras`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...ADMIN,
        agent_name: agentName,
        rotation_y:        rotationY        !== undefined ? rotationY        : agent.rotationY,
        y_offset:          yOffset          !== undefined ? yOffset          : agent.yOffset,
        pose_locked:       poseLocked       !== undefined ? poseLocked       : agent.poseLocked,
        pose_anim:         poseAnim         ?? agent.poseAnim,
        use_sitting_model: useSittingModel  !== undefined ? useSittingModel  : agent.useSittingModel,
        color: agent.color ?? null,
      }),
    }).catch(err => console.error('[Admin] Extras persist failed:', err));
  },

  // ── Agent list management ─────────────────────────────────────────────────
  addAgent: (name, color) => {
    set((state) => {
      if (state.agents.find(a => a.name === name)) return state;
      const next = [
        ...state.agents,
        { name, position: [0, 0, 0], mode: 'IDLE', speech: '', desk: DESK_POOL[0], color: color ?? null, ...DEFAULT_AGENT_EXTRAS },
      ];
      // Persist the new list
      persistJSON('/admin/agents/list', { agents: next.map(a => ({ name: a.name, color: a.color ?? null })) });
      return { agents: next };
    });
  },

  removeAgent: (name) => {
    set((state) => {
      const next = state.agents.filter(a => a.name !== name);
      persistJSON('/admin/agents/list', { agents: next.map(a => ({ name: a.name, color: a.color ?? null })) });
      return { agents: next };
    });
  },

  setAgents: (agents) => set({ agents }),

  // ── Load all admin config from backend on startup ─────────────────────────
  loadAdminConfig: async () => {
    try {
      const res = await fetch(`${API}/admin/config`);
      if (!res.ok) return;
      const cfg = await res.json();

      const patch = {};

      // Scene config (agentScale, groundY)
      if (cfg.sceneConfig) {
        patch.agentScale = cfg.sceneConfig.agentScale ?? 8;
        patch.groundY    = cfg.sceneConfig.groundY    ?? 0;
      }

      // Walk zones
      if (Array.isArray(cfg.walkZones) && cfg.walkZones.length > 0) {
        patch.walkZones = cfg.walkZones;
        // Sync internal ID counter so new zones don't clash
        const maxId = cfg.walkZones
          .map(z => parseInt((z.id ?? '').replace('zone_', '')) || 0)
          .reduce((a, b) => Math.max(a, b), 0);
        _zoneId = maxId + 1;
      }

      // Hotspots
      if (Array.isArray(cfg.hotspots) && cfg.hotspots.length > 0) {
        patch.hotspots = cfg.hotspots;
        const maxId = cfg.hotspots
          .map(h => parseInt((h.id ?? '').replace('hs_', '')) || 0)
          .reduce((a, b) => Math.max(a, b), 0);
        _hotspotId = maxId + 1;
      }

      // Agent extras — apply on top of current agent list
      if (cfg.agentExtras && typeof cfg.agentExtras === 'object') {
        const extras = cfg.agentExtras;
        patch.agents = get().agents.map(a =>
          extras[a.name]
            ? { ...a, ...extras[a.name] }
            : a
        );
      }

      // CEO chair position
      if (cfg.ceoChairPos && Array.isArray(cfg.ceoChairPos)) {
        patch.ceoChairPos = cfg.ceoChairPos;
      }

      if (Object.keys(patch).length > 0) {
        set(patch);
      }

      console.log('[Admin] Config loaded from backend ✓');
    } catch (err) {
      console.warn('[Admin] Could not load config from backend:', err);
    }
  },

  resetAdventure: () => {
    localStorage.removeItem('monad_wallet');
    localStorage.removeItem('monad_topic');
    set({ wallet: null, topic: null, globalMode: 'WORK' });
  },
}));

export default useStore;
