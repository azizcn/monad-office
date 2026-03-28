import React, { Suspense, useRef, useMemo, useEffect, useState, useCallback } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, useGLTF, useAnimations } from '@react-three/drei';
import * as THREE from 'three';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import useStore from '../store/useStore';
import { useWebSocket } from '../hooks/useWebSocket';
import { useAgentBehavior } from '../hooks/useAgentBehavior';
import SpeechBubble from './SpeechBubble';

// ── Preload models ────────────────────────────────────────────────────────────
useGLTF.preload('/office.glb');
useGLTF.preload('/character.glb');
useGLTF.preload('/agent.glb');

const GROUND_PLANE = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);


// ─── Camera Rig ───────────────────────────────────────────────────────────────
function CameraRig({ fov, panRef }) {
  const { camera } = useThree();
  useEffect(() => {
    if (camera.isPerspectiveCamera) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
  }, [camera, fov]);

  useFrame(() => {
    const { x: px, z: pz } = panRef.current;
    camera.position.set(20 + px, 20, 20 + pz);
    camera.lookAt(px, 0.5, pz);
  });
  return null;
}

// ─── Office Model ─────────────────────────────────────────────────────────────
const OfficeModel = () => {
  const { scene } = useGLTF('/office.glb');
  const cloned = useMemo(() => {
    const c = scene.clone(true);
    c.traverse((child) => {
      if (child.isMesh) {
        child.castShadow    = true;
        child.receiveShadow = true;
        if (child.material) {
          child.material             = child.material.clone();
          child.material.needsUpdate = true;
        }
      }
    });
    return c;
  }, [scene]);
  return <primitive object={cloned} scale={1} position={[0, 1.4, 0]} rotation={[0, 0, 0]} />;
};

// ─── Agent Colors ─────────────────────────────────────────────────────────────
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
  CEO:     '#1a1a2a',  // siyah — CEO
};

// ─── Sitting Agent (agent.glb – static pose, no animations needed) ───────────
const SittingAgent = ({ agent, agentScale, AGENT_Y, onPointerDown, dragMode }) => {
  const groupRef  = useRef();
  const targetPos = useRef(new THREE.Vector3(agent.position[0], AGENT_Y, agent.position[2]));
  const { scene: rawScene } = useGLTF('/agent.glb');

  const clonedScene = useMemo(() => {
    const c = skeletonClone(rawScene);
    const hexColor = agent.color ?? AGENT_COLORS[agent.name] ?? '#ffffff';
    const color = new THREE.Color(hexColor);
    c.traverse((child) => {
      if (child.isMesh && child.material) {
        const mat      = child.material.clone();
        mat.color      = color;
        mat.emissive   = color.clone().multiplyScalar(0.12);
        child.material = mat;
        child.castShadow = true;
      }
    });
    return c;
  }, [rawScene, agent.name, agent.color]);

  const rotationY = agent.rotationY ?? 0;

  // Lerp fix: position prop yerine sadece useEffect + useFrame kontrol eder.
  // R3F her render'da position prop'u THREE.js objesine yazardı — bu lerp'i ezerdi.
  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.position.set(agent.position[0], AGENT_Y, agent.position[2]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Sadece mount'ta

  useEffect(() => {
    targetPos.current.set(agent.position[0], AGENT_Y, agent.position[2]);
  }, [agent.position, AGENT_Y]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    groupRef.current.position.lerp(targetPos.current, Math.min(delta * 6, 1));
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y, rotationY, delta * 10
    );
  });

  const agentHex = agent.color ?? AGENT_COLORS[agent.name] ?? '#ffffff';

  return (
    <group
      ref={groupRef}
      scale={agentScale}
      onPointerDown={dragMode ? (e) => { e.stopPropagation(); onPointerDown(e, agent.name); } : undefined}
    >
      <primitive object={clonedScene} />

      {/* Floating orb – gold for sitting agents */}
      <mesh position={[0, 14, 0]}>
        <octahedronGeometry args={[1]} />
        <meshBasicMaterial color={dragMode ? '#f59e0b' : agentHex} wireframe />
      </mesh>

      {/* Gold ring for sitting agents */}
      {!dragMode && (
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.0, 1.3, 32]} />
          <meshBasicMaterial color="#fbbf24" side={THREE.DoubleSide} transparent opacity={0.5} />
        </mesh>
      )}

      {dragMode && (
        <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.2, 1.5, 32]} />
          <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} transparent opacity={0.6} />
        </mesh>
      )}

      <SpeechBubble name={agent.name} text={agent.speech} replyTo={agent.replyTo ?? null} position={[0, 0, 0]} />
    </group>
  );
};

// ─── Walking Agent (character.glb – full animation) ──────────────────────────
const WalkingAgent = ({ agent, agentScale, AGENT_Y, onPointerDown, dragMode, hotspotAnim }) => {
  const groupRef    = useRef();
  const rotationY   = agent.rotationY  ?? 0;
  const poseLocked  = agent.poseLocked ?? false;
  const poseAnim    = agent.poseAnim   ?? 'Idle';

  const { scene: rawScene, animations } = useGLTF('/character.glb');

  const clonedScene = useMemo(() => {
    const c = skeletonClone(rawScene);
    const hexColor = agent.color ?? AGENT_COLORS[agent.name] ?? '#ffffff';
    const color = new THREE.Color(hexColor);
    c.traverse((child) => {
      if (child.isMesh && child.material) {
        const mat        = child.material.clone();
        mat.color        = color;
        mat.emissive     = color.clone().multiplyScalar(0.15);
        child.material   = mat;
        child.castShadow = true;
      }
    });
    return c;
  }, [rawScene, agent.name, agent.color]);

  const { actions, mixer } = useAnimations(animations, groupRef);
  const targetPos   = useRef(new THREE.Vector3(agent.position[0], AGENT_Y, agent.position[2]));
  const currentAnim = useRef(null);

  // Lerp fix: mount'ta bir kez pozisyonu ayarla, sonra sadece useFrame kontrol eder
  useEffect(() => {
    if (groupRef.current) {
      groupRef.current.position.set(agent.position[0], AGENT_Y, agent.position[2]);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // Sadece mount'ta

  useEffect(() => {
    targetPos.current.set(agent.position[0], AGENT_Y, agent.position[2]);
  }, [agent.position, AGENT_Y]);

  // Pose lock effect
  useEffect(() => {
    if (poseLocked) {
      mixer?.stopAllAction();
      const lockedAction = actions[poseAnim] ?? actions['Idle'] ?? actions['Idle2'];
      if (lockedAction) { lockedAction.reset().play(); currentAnim.current = poseAnim; }
    } else {
      const idle = actions['Idle'] ?? actions['Idle2'];
      if (idle && currentAnim.current !== 'Idle' && currentAnim.current !== 'Idle2') {
        idle.reset().play();
        currentAnim.current = idle === actions['Idle'] ? 'Idle' : 'Idle2';
      }
    }
  }, [poseLocked, poseAnim, actions, mixer]);

  // Mount idle
  useEffect(() => {
    if (!poseLocked) {
      const idle = actions['Idle'] ?? actions['Idle2'];
      if (idle) { idle.reset().play(); currentAnim.current = idle === actions['Idle'] ? 'Idle' : 'Idle2'; }
    }
    return () => mixer?.stopAllAction();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actions, mixer]);

  useFrame((_, delta) => {
    if (!groupRef.current) return;
    const pos = groupRef.current.position;

    if (poseLocked) {
      pos.lerp(targetPos.current, Math.min(delta * 5, 1));
      groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, rotationY, delta * 10);
    } else {
      const dist = pos.distanceTo(targetPos.current);
      pos.lerp(targetPos.current, Math.min(delta * 4, 1));

      if (dist > 0.05) {
        const dir   = targetPos.current.clone().sub(pos).normalize();
        const angle = Math.atan2(dir.x, dir.z);
        groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, angle, delta * 8);
      } else {
        groupRef.current.rotation.y = THREE.MathUtils.lerp(groupRef.current.rotation.y, rotationY, delta * 8);
      }

      const isMoving = dist > 0.1;
      const desired  = isMoving ? (actions['Walk'] ? 'Walk' : 'Run') : (hotspotAnim || 'Idle');
      if (currentAnim.current !== desired && actions[desired]) {
        const from = currentAnim.current && actions[currentAnim.current];
        const to   = actions[desired];
        to.reset().play();
        if (from) from.crossFadeTo(to, 0.25, true);
        currentAnim.current = desired;
      }
    }
    mixer?.update(delta);
  });

  const agentHex = agent.color ?? AGENT_COLORS[agent.name] ?? '#ffffff';
  const isCEO    = agent.name === 'CEO';

  return (
    <group
      ref={groupRef}
      scale={agentScale}
      onPointerDown={dragMode ? (e) => { e.stopPropagation(); onPointerDown(e, agent.name); } : undefined}
    >
      <primitive object={clonedScene} />

      {/* CEO crown — altın taç */}
      {isCEO && (
        <mesh position={[0, 15.5, 0]}>
          <cylinderGeometry args={[0.9, 1.1, 0.8, 6]} />
          <meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.4} roughness={0.3} metalness={0.8} />
        </mesh>
      )}

      <mesh position={[0, 14, 0]}>
        <octahedronGeometry args={[1]} />
        <meshBasicMaterial color={dragMode ? '#f59e0b' : isCEO ? '#f59e0b' : poseLocked ? '#fbbf24' : agentHex} wireframe />
      </mesh>

      {dragMode && (
        <mesh position={[0, 0.1, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.2, 1.5, 32]} />
          <meshBasicMaterial color="#f59e0b" side={THREE.DoubleSide} transparent opacity={0.6} />
        </mesh>
      )}
      {poseLocked && !dragMode && (
        <mesh position={[0, 0.05, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.0, 1.3, 32]} />
          <meshBasicMaterial color={isCEO ? '#f59e0b' : '#fbbf24'} side={THREE.DoubleSide} transparent opacity={0.5} />
        </mesh>
      )}

      <SpeechBubble name={agent.name} text={agent.speech} replyTo={agent.replyTo ?? null} position={[0, 0, 0]} />
    </group>
  );
};

// ─── Agent dispatcher ───────────────────────────────────────────────────────────────────
const Agent = ({ agent, onPointerDown }) => {
  const agentScale = useStore(s => s.agentScale);
  const groundY    = useStore(s => s.groundY);
  const dragMode      = useStore(s => s.dragMode);
  const meetingActive = useStore(s => s.meetingActive);
  const globalMode    = useStore(s => s.globalMode);
  const hotspots      = useStore(s => s.hotspots);

  // Aktif moda göre sahipli hotspot'u bul (Work: desk, Meeting: meeting)
  const targetType = (meetingActive || globalMode === 'DEBATE') ? 'meeting' : 'desk';
  const assignedHotspot = hotspots.find(h => h.type === targetType && h.assignedAgent === agent.name);

  // Sonra proximity ile aktif hotspot'u bul (offset hesaba katılarak)
  const proximityHotspot = hotspots.find(h => {
    const targetX = h.cx + (h.offsetX || 0);
    const targetZ = h.cz + (h.offsetZ || 0);
    const dx = agent.position[0] - targetX;
    const dz = agent.position[2] - targetZ;
    const radiusSq = Math.max(h.radius, 2) * Math.max(h.radius, 2);
    return (dx * dx + dz * dz) <= radiusSq;
  });

  // Atanmış hotspot öncelikli; yoksa proximity ile bulunan kullanılır
  const activeHotspot = assignedHotspot ?? proximityHotspot;

  const hAnim = activeHotspot?.anim || 'Idle2';
  // Koltuk/masa tipi hotspot'larda otomatik oturma; ya da anim=SittingModel ise
  const autoSit  = activeHotspot && (hAnim === 'SittingModel');
  const useSitting   = agent.useSittingModel || autoSit;
  const hotspotAnim  = activeHotspot && !autoSit ? hAnim : null;

  // Final overrides
  const targetX   = activeHotspot ? activeHotspot.cx + (activeHotspot.offsetX || 0) : agent.position[0];
  const targetZ   = activeHotspot ? activeHotspot.cz + (activeHotspot.offsetZ || 0) : agent.position[2];
  const targetY   = groundY + agentScale * 1.0 + (agent.yOffset ?? 0) + (activeHotspot ? (activeHotspot.yOffset || 0) : 0);
  const rotationY = activeHotspot && activeHotspot.rotationY !== undefined ? activeHotspot.rotationY : (agent.rotationY ?? 0);

  const overridenAgent = {
    ...agent,
    position: [targetX, agent.position[1], targetZ],
    rotationY,
  };

  if (useSitting) {
    return (
      <SittingAgent
        agent={overridenAgent}
        agentScale={agentScale}
        AGENT_Y={targetY}
        onPointerDown={onPointerDown}
        dragMode={dragMode}
      />
    );
  }
  return (
    <WalkingAgent
      agent={overridenAgent}
      agentScale={agentScale}
      AGENT_Y={targetY}
      onPointerDown={onPointerDown}
      dragMode={dragMode}
      hotspotAnim={hotspotAnim}
    />
  );
};

// Capsule fallback
const AgentFallback = ({ agent }) => {
  const color = AGENT_COLORS[agent.name] ?? '#888';
  return (
    <mesh position={[agent.position[0], 1, agent.position[2]]} castShadow>
      <capsuleGeometry args={[0.3, 0.9, 4, 16]} />
      <meshStandardMaterial color={color} roughness={0.4} />
    </mesh>
  );
};

// ─── Zone Editor Layer (inside Canvas) ────────────────────────────────────────
// walkZone mode: drag to draw rectangle. hotspot mode: click to place.
function ZoneEditorLayer() {
  const { camera, gl } = useThree();
  const zoneEditorMode     = useStore(s => s.zoneEditorMode);
  const setZoneEditorMode  = useStore(s => s.setZoneEditorMode);
  const hotspots           = useStore(s => s.hotspots);
  const removeHotspot      = useStore(s => s.removeHotspot);
  const addHotspot         = useStore(s => s.addHotspot);
  const paths              = useStore(s => s.paths);
  const currentPathPoints  = useStore(s => s.currentPathPoints);
  const addPathPoint       = useStore(s => s.addPathPoint);
  const clearPathPoints    = useStore(s => s.clearPathPoints);
  const addPath            = useStore(s => s.addPath);
  const removePath         = useStore(s => s.removePath);
  const agents             = useStore(s => s.agents);

  const raycaster  = useRef(new THREE.Raycaster());
  const floorPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), []);

  const screenToGround = useCallback((clientX, clientY) => {
    const rect = gl.domElement.getBoundingClientRect();
    const ndc  = new THREE.Vector2(
      ((clientX - rect.left) / rect.width)  *  2 - 1,
      ((clientY - rect.top)  / rect.height) * -2 + 1,
    );
    raycaster.current.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    return raycaster.current.ray.intersectPlane(floorPlane, hit) ? hit : null;
  }, [camera, gl, floorPlane]);

  // ── PATH: click-to-add waypoints ──────────────────────────────────────────
  useEffect(() => {
    if (zoneEditorMode !== 'path') return;
    const canvas = gl.domElement;

    let lastClickTime = 0;

    const onClick = (e) => {
      const now = Date.now();
      const hit = screenToGround(e.clientX, e.clientY);
      if (!hit) return;

      // Çift tıklama → yolu tamamla
      if (now - lastClickTime < 350 && currentPathPoints.length >= 1) {
        addPath(currentPathPoints, `Yol ${paths.length + 1}`);
        setZoneEditorMode(null);
        return;
      }
      lastClickTime = now;
      addPathPoint({ x: parseFloat(hit.x.toFixed(2)), z: parseFloat(hit.z.toFixed(2)) });
    };

    canvas.addEventListener('click', onClick);
    return () => canvas.removeEventListener('click', onClick);
  }, [zoneEditorMode, screenToGround, addPathPoint, addPath, clearPathPoints, setZoneEditorMode, currentPathPoints, paths.length, gl]);

  // ── HOTSPOT: click to place ────────────────────────────────────────────────
  useEffect(() => {
    if (zoneEditorMode !== 'hotspot') return;
    const canvas = gl.domElement;
    const handleClick = (e) => {
      const hit = screenToGround(e.clientX, e.clientY);
      if (!hit) return;
      addHotspot({ cx: parseFloat(hit.x.toFixed(2)), cz: parseFloat(hit.z.toFixed(2)), radius: 2, type: 'desk' });
    };
    canvas.addEventListener('click', handleClick);
    return () => canvas.removeEventListener('click', handleClick);
  }, [zoneEditorMode, screenToGround, addHotspot, gl]);

  // ── Render ─────────────────────────────────────────────────────────────────
  // Tüm yollar (kaydedilmiş) + şu an çizilmekte olan yol
  const allPathLines = useMemo(() => {
    const lines = [];

    // Kayıtlı yollar (turuncu)
    paths.forEach(path => {
      if (path.points.length >= 2) {
        for (let i = 0; i < path.points.length - 1; i++) {
          lines.push({
            id: `${path.id}_${i}`, pathId: path.id,
            x1: path.points[i].x,   z1: path.points[i].z,
            x2: path.points[i+1].x, z2: path.points[i+1].z,
            color: '#f59e0b', saved: true,
          });
        }
      }
    });

    // Çizilmekte olan yol (beyaz/sarı)
    if (currentPathPoints.length >= 2) {
      for (let i = 0; i < currentPathPoints.length - 1; i++) {
        lines.push({
          id: `cur_${i}`, pathId: null,
          x1: currentPathPoints[i].x,   z1: currentPathPoints[i].z,
          x2: currentPathPoints[i+1].x, z2: currentPathPoints[i+1].z,
          color: '#fde68a', saved: false,
        });
      }
    }

    return lines;
  }, [paths, currentPathPoints]);

  const HOTSPOT_COLORS = {
    desk: '#38bdf8', printer: '#fb923c', coffee: '#fbbf24',
    meeting: '#a78bfa', default: '#60a5fa',
  };

  return (
    <group>
      {/* Kayıtlı yollar — turuncu çizgiler */}
      {allPathLines.map(line => {
        const dx = line.x2 - line.x1, dz = line.z2 - line.z1;
        const len = Math.sqrt(dx*dx + dz*dz);
        const mx  = (line.x1 + line.x2) / 2;
        const mz  = (line.z1 + line.z2) / 2;
        const angle = Math.atan2(dx, dz);
        return (
          <group key={line.id} position={[mx, 0.1, mz]} rotation={[0, angle, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <planeGeometry args={[0.25, len]} />
              <meshBasicMaterial color={line.color} transparent opacity={line.saved ? 0.75 : 0.5} side={THREE.DoubleSide} />
            </mesh>
            {/* Waypoint noktaları */}
            {[[-len/2, line.x1, line.z1], [len/2, line.x2, line.z2]].map(([offset, , ], idx) => (
              <mesh key={idx} position={[0, 0, offset]}>
                <sphereGeometry args={[0.18, 8, 8]} />
                <meshBasicMaterial color={line.color} />
              </mesh>
            ))}
          </group>
        );
      })}

      {/* Silme modunda yol silme trigger'ları */}
      {zoneEditorMode === 'delete' && paths.map(path => {
        if (!path.points.length) return null;
        const cx = path.points.reduce((s, p) => s + p.x, 0) / path.points.length;
        const cz = path.points.reduce((s, p) => s + p.z, 0) / path.points.length;
        return (
          <mesh key={path.id} position={[cx, 0.3, cz]}
            onClick={(e) => { e.stopPropagation(); removePath(path.id); }}>
            <sphereGeometry args={[0.4, 8, 8]} />
            <meshBasicMaterial color="#f87171" />
          </mesh>
        );
      })}

      {/* Hotspots */}
      {hotspots.map(hs => {
        const color = HOTSPOT_COLORS[hs.type] ?? HOTSPOT_COLORS.default;
        const assignedAgent = hs.assignedAgent
          ? agents.find(a => a.name === hs.assignedAgent)
          : null;
        const agentColor = assignedAgent
          ? (AGENT_COLORS[assignedAgent.name] ?? '#94a3b8')
          : color;

        return (
          <group key={hs.id} position={[hs.cx, 0.06, hs.cz]}>
            {/* Temel daire */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}
              onClick={zoneEditorMode === 'delete' ? (e) => { e.stopPropagation(); removeHotspot(hs.id); } : undefined}>
              <circleGeometry args={[hs.radius, 32]} />
              <meshBasicMaterial color={assignedAgent ? agentColor : color} transparent opacity={0.18} side={THREE.DoubleSide} />
            </mesh>
            {/* Dış halka */}
            <mesh rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[hs.radius - 0.2, hs.radius, 48]} />
              <meshBasicMaterial color={assignedAgent ? agentColor : color} transparent opacity={assignedAgent ? 0.9 : 0.6} side={THREE.DoubleSide} />
            </mesh>
            {/* Atanmış ajan — ortada parlayan küçük top */}
            {assignedAgent && (
              <mesh position={[0, 0.5, 0]}>
                <sphereGeometry args={[0.35, 12, 12]} />
                <meshBasicMaterial color={agentColor} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}

// ─── DragController ───────────────────────────────────────────────────────────
function DragController({ agents }) {
  const { camera, gl } = useThree();
  const dragMode            = useStore(s => s.dragMode);
  const updateAgentPosition = useStore(s => s.updateAgentPosition);
  const updateAgentFull     = useStore(s => s.updateAgentFull);

  const dragging  = useRef(null);
  const raycaster = useRef(new THREE.Raycaster());

  const screenToWorld = useCallback((clientX, clientY) => {
    const rect = gl.domElement.getBoundingClientRect();
    const ndc  = new THREE.Vector2(
      ((clientX - rect.left) / rect.width)  *  2 - 1,
      ((clientY - rect.top)  / rect.height) * -2 + 1,
    );
    raycaster.current.setFromCamera(ndc, camera);
    const hit = new THREE.Vector3();
    return raycaster.current.ray.intersectPlane(GROUND_PLANE, hit)
      ? [hit.x, 0, hit.z]
      : null;
  }, [camera, gl]);

  const handleAgentPointerDown = useCallback((e, name) => {
    if (!dragMode) return;
    dragging.current = { name };
  }, [dragMode]);

  useEffect(() => {
    if (!dragMode) { dragging.current = null; return; }

    const onMove = (e) => {
      if (!dragging.current) return;
      const pos = screenToWorld(e.clientX, e.clientY);
      if (pos) updateAgentPosition(dragging.current.name, pos);
    };

    const onUp = (e) => {
      if (!dragging.current) return;
      const name = dragging.current.name;
      dragging.current = null;
      const pos = screenToWorld(e.clientX, e.clientY);
      if (pos) updateAgentFull(name, { position: pos });
    };

    const canvas = gl.domElement;
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup',   onUp);
    return () => {
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup',   onUp);
    };
  }, [dragMode, screenToWorld, updateAgentPosition, updateAgentFull, gl]);

  return (
    <>
      {agents.map((agent) => (
        <Agent key={agent.name} agent={agent} onPointerDown={handleAgentPointerDown} />
      ))}
    </>
  );
}

// ─── Hotspot Dummy Model ──────────────────────────────────────────────────────
function HotspotDummyModel() {
  const editingHotspotId = useStore(s => s.editingHotspotId);
  const hotspots = useStore(s => s.hotspots);
  const agentScale = useStore(s => s.agentScale);
  const groundY = useStore(s => s.groundY);

  if (!editingHotspotId) return null;
  const hs = hotspots.find(h => h.id === editingHotspotId);
  if (!hs) return null;

  const anim = hs.anim || 'Idle2';
  const targetY = groundY + agentScale * 1.0 + (hs.yOffset || 0);

  const dummyAgent = {
    name: "👻 TEST",
    color: "#38bdf8",
    speech: "",
    position: [hs.cx + (hs.offsetX || 0), 0, hs.cz + (hs.offsetZ || 0)],
    rotationY: hs.rotationY ?? 0,
    yOffset: hs.yOffset ?? 0,
    poseLocked: true,
    poseAnim: anim !== 'SittingModel' ? anim : 'Idle',
  };

  return (
    <group>
      {/* Visual ring to mark true hotspot center */}
      <mesh position={[hs.cx, 0.08, hs.cz]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.2, 0.5, 32]} />
        <meshBasicMaterial color="#f87171" transparent opacity={0.6} side={THREE.DoubleSide} />
      </mesh>
      
      {anim === 'SittingModel' ? (
        <SittingAgent agent={dummyAgent} agentScale={agentScale} AGENT_Y={targetY} dragMode={false} />
      ) : (
        <WalkingAgent agent={dummyAgent} agentScale={agentScale} AGENT_Y={targetY} dragMode={false} hotspotAnim={anim} />
      )}
    </group>
  );
}

// ─── Scene Root ───────────────────────────────────────────────────────────────
export default function Scene() {
  useWebSocket();
  useAgentBehavior();   // ← otonom hareket
  const agents         = useStore((state) => state.agents);
  const dragMode       = useStore((state) => state.dragMode);
  const zoneEditorMode = useStore((state) => state.zoneEditorMode);

  const [fov, setFov] = useState(28);
  const containerRef  = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      setFov((prev) => Math.max(8, Math.min(160, prev + e.deltaY * 0.04)));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const panRef  = useRef({ x: 0, z: 3.5 });
  const dragRef = useRef(null);

  const handleMouseDown = useCallback((e) => {
    if (e.button !== 0) return;
    if (dragMode || zoneEditorMode) return;
    dragRef.current = {
      startPanX:   panRef.current.x,
      startPanZ:   panRef.current.z,
      startMouseX: e.clientX,
      startMouseY: e.clientY,
    };
  }, [dragMode, zoneEditorMode]);

  const handleMouseMove = useCallback((e) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startMouseX;
    const dy = e.clientY - dragRef.current.startMouseY;
    const SCALE = 0.04;
    panRef.current.x = dragRef.current.startPanX + (-dx * 0.707 - dy * 0.707) * SCALE;
    panRef.current.z = dragRef.current.startPanZ + ( dx * 0.707 - dy * 0.707) * SCALE;
  }, []);

  const handleMouseUp    = useCallback(() => { dragRef.current = null; }, []);
  const handleMouseLeave = useCallback(() => { dragRef.current = null; }, []);

  const ZONE_CURSORS = {
    path:    'crosshair',
    hotspot: 'crosshair',
    delete:  'not-allowed',
  };
  const cursor = zoneEditorMode
    ? (ZONE_CURSORS[zoneEditorMode] ?? 'crosshair')
    : dragMode
    ? 'crosshair'
    : dragRef.current ? 'grabbing' : 'grab';

  const ZONE_BANNERS = {
    path:    { icon: '🛤️', text: 'YOL ÇİZİM MODU — Tıkla: nokta ekle | Çift tıkla: yolu tamamla', color: '#f59e0b' },
    hotspot: { icon: '🔵', text: 'HOT-SPOT MODU — Sahneye tıklayarak etkileşim noktası ekle',    color: '#38bdf8' },
    delete:  { icon: '🗑', text: 'SİLME MODU — Bölge/noktaya tıklayarak sil',                    color: '#f87171' },
  };
  const zoneBanner = zoneEditorMode ? ZONE_BANNERS[zoneEditorMode] : null;

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%', height: '100%',
        background: '#080c18',
        cursor,
        userSelect: 'none',
        position: 'relative',
        outline: dragMode ? '2px solid rgba(245,158,11,0.35)'
               : zoneEditorMode ? '2px solid rgba(245,158,11,0.25)'
               : 'none',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseLeave}
    >
      {/* Drag mode banner */}
      {dragMode && (
        <div style={{
          position: 'absolute', top: 12, left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(245,158,11,0.15)',
          border: '1px solid rgba(245,158,11,0.4)',
          borderRadius: 20, padding: '5px 16px',
          fontSize: 11, fontWeight: 700, color: '#f59e0b',
          letterSpacing: '0.08em', zIndex: 20,
          pointerEvents: 'none',
          animation: 'modePulse 2s ease-in-out infinite',
        }}>
          ✋ SÜRÜKLEME MODU AKTİF — Ajanlara tıklayıp sürükleyin
        </div>
      )}

      {/* Zone editor banner */}
      {zoneBanner && (
        <div style={{
          position: 'absolute', top: 12, left: '50%',
          transform: 'translateX(-50%)',
          background: `${zoneBanner.color}18`,
          border: `1px solid ${zoneBanner.color}55`,
          borderRadius: 20, padding: '5px 18px',
          fontSize: 11, fontWeight: 700, color: zoneBanner.color,
          letterSpacing: '0.08em', zIndex: 20,
          pointerEvents: 'none',
          animation: 'modePulse 2s ease-in-out infinite',
          whiteSpace: 'nowrap',
        }}>
          {zoneBanner.icon} {zoneBanner.text}
        </div>
      )}

      {/* Controls hint */}
      <div style={{
        position: 'absolute', bottom: 16, left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex', gap: 10,
        pointerEvents: 'none', zIndex: 10,
      }}>
        {(zoneEditorMode
          ? [zoneEditorMode === 'walkZone' ? '🟩 bas + sürükle' : `${ZONE_BANNERS[zoneEditorMode]?.icon} tıkla`, '⚙ scroll to zoom']
          : dragMode
          ? ['✋ ajana tıkla & sürükle', '⚙ scroll to zoom']
          : ['🖱 drag to pan', '⚙ scroll to zoom']
        ).map((t) => (
          <div key={t} style={{
            background: zoneEditorMode ? 'rgba(34,197,94,0.1)'
                       : dragMode ? 'rgba(245,158,11,0.1)'
                       : 'rgba(255,255,255,0.06)',
            border: zoneEditorMode ? '1px solid rgba(34,197,94,0.25)'
                   : dragMode ? '1px solid rgba(245,158,11,0.25)'
                   : '1px solid rgba(255,255,255,0.12)',
            borderRadius: 20, padding: '4px 12px',
            fontSize: 11,
            color: zoneEditorMode ? 'rgba(34,197,94,0.8)'
                  : dragMode ? 'rgba(245,158,11,0.8)'
                  : 'rgba(255,255,255,0.4)',
            letterSpacing: '0.05em',
          }}>{t}</div>
        ))}
      </div>

      <Canvas
        shadows
        gl={{
          antialias:           true,
          toneMapping:         THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.3,
        }}
        camera={{ position: [20, 20, 23.5], fov: 28, near: 0.1, far: 500 }}
      >
        <color attach="background" args={['#080c18']} />

        <CameraRig fov={fov} panRef={panRef} />

        {/* Lighting */}
        <ambientLight intensity={1.0} color="#b8ccf0" />
        <directionalLight
          castShadow position={[14, 28, 10]} intensity={2.8} color="#ffe9c8"
          shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005}
        >
          <orthographicCamera attach="shadow-camera" args={[-20, 20, 20, -20, 0.1, 80]} />
        </directionalLight>
        <directionalLight position={[-10, 10, -10]} intensity={0.6} color="#6080ff" />
        <hemisphereLight skyColor="#bfd4f5" groundColor="#1a1a2e" intensity={0.7} />
        <pointLight position={[-6, 6, -6]} intensity={1.2} color="#7c8fff" distance={20} />
        <pointLight position={[ 6, 4,  6]} intensity={0.8} color="#ffd580" distance={15} />

        <Suspense
          fallback={
            <group>
              {agents.map((a) => (
                <AgentFallback key={a.name} agent={a} />
              ))}
            </group>
          }
        >
          <Environment preset="city" />
          <OfficeModel />
          <DragController agents={agents} />
          {/* Active editor dummy */}
          <HotspotDummyModel />
          {/* Zone editor overlay – always rendered when zoneEditorMode is set */}
          <ZoneEditorLayer />

          {/* Hedef noktı marker’ları (printer=turuncu, coffee=sarı) */}
          {/* Printer spots */}
          {[[-8.0,4.0],[-6.5,5.5],[-9.0,2.5]].map(([x,z],i) => (
            <mesh key={`pr${i}`} position={[x, 0.15, z]}>
              <cylinderGeometry args={[0.25, 0.25, 0.12, 16]} />
              <meshBasicMaterial color="#fb923c" transparent opacity={0.7} />
            </mesh>
          ))}
          {/* Coffee spots */}
          {[[-7.8,2.9],[-7.2,4.2],[-8.5,3.6]].map(([x,z],i) => (
            <mesh key={`cf${i}`} position={[x, 0.15, z]}>
              <cylinderGeometry args={[0.25, 0.25, 0.12, 16]} />
              <meshBasicMaterial color="#fbbf24" transparent opacity={0.7} />
            </mesh>
          ))}
        </Suspense>
      </Canvas>

      <style>{`
        @keyframes modePulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.6; }
        }
      `}</style>
    </div>
  );
}
