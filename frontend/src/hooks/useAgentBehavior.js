/**
 * useAgentBehavior.js — Path-tabanlı otonom hareket sistemi
 *
 * Yeni özellikler:
 * - Ajana atanmış hotspot varsa, masası o hotspot'tur (1-to-1)
 * - Hedefe giderken en yakın path waypoint'inden geçer (basit navmesh)
 * - poseLocked ajanlar hareket etmez
 */

import { useEffect } from 'react';
import useStore from '../store/useStore';

// ─── Sabit POI noktaları (path yoksa fallback) ───────────────────────────────
// Koordinatlar sahne görünür sınırlarına göre ayarlandı
// Ajanlar X: -4..+4, Z: -2..+8 aralığında spawn oluyor
const PRINTER_SPOTS = [
  [ 3.5, 0,  7.5], [ 4.0, 0,  5.5], [ 3.0, 0,  8.5],
];
const COFFEE_SPOTS = [
  [-3.5, 0,  7.5], [-4.0, 0,  5.5], [-3.0, 0,  8.5],
];
// Toplantı alanı — sahne merkezinde, ajanların etrafında
const MEETING_SPOTS = [
  [ 1.0, 0,  0.5], [-1.0, 0,  0.5],
  [ 1.5, 0, -0.5], [-1.5, 0, -0.5],
  [ 0.5, 0,  1.5], [-0.5, 0,  1.5],
];

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function jitter(pos, r = 0.4) {
  return [pos[0] + (Math.random() - 0.5) * r, 0, pos[2] + (Math.random() - 0.5) * r];
}

function dist2D(a, b) {
  const dx = a[0] - b[0], dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dz * dz);
}

/**
 * En yakın path waypoint'ini bul ve oradan geç.
 * Basit yaklaşım: tüm yollardaki tüm noktalardan, mevcut pozisyona en yakın olanı döndür.
 * Eğer path yoksa direkt hedefi döndür.
 */
function nearestPathWaypoint(currentPos, targetPos, paths) {
  if (!paths || paths.length === 0) return targetPos;

  // Tüm path'ların tüm noktalarını düzleştir
  const allPoints = [];
  paths.forEach(path => {
    path.points.forEach(pt => {
      allPoints.push([pt.x, 0, pt.z]);
    });
  });

  if (allPoints.length === 0) return targetPos;

  // Hedeften en yakın waypoint'i bul (oraya gitmek için bir waypoint gerekiyor)
  let closestToTarget = allPoints[0];
  let minDistToTarget = dist2D(targetPos, closestToTarget);
  allPoints.forEach(pt => {
    const d = dist2D(targetPos, pt);
    if (d < minDistToTarget) {
      minDistToTarget = d;
      closestToTarget = pt;
    }
  });

  // Eğer mevcut konumdan waypoint, doğrudan hedefe gitmekten daha uzaksa doğrudan git
  const directDist = dist2D(currentPos, targetPos);
  const viaWaypoint = dist2D(currentPos, closestToTarget) + minDistToTarget;
  if (viaWaypoint > directDist * 1.4) return targetPos;

  return closestToTarget;
}

// Ajan başına durum makinesi — modül seviyesinde, persist eder
// { phase: 'desk'|'out'|'meeting', deskPos: [...], returnAt: timestamp, nextWaypoint: [...] }
const agentPhases = {};

function getPhase(name) {
  if (!agentPhases[name]) {
    agentPhases[name] = { phase: 'desk', deskPos: null, returnAt: 0, nextWaypoint: null };
  }
  return agentPhases[name];
}

export function useAgentBehavior() {
  useEffect(() => {
    const intervalId = setInterval(() => {
      const state = useStore.getState();
      const {
        agents,
        globalMode,
        meetingActive,
        ceoChairPos,
        hotspots,
        paths,
        updateAgentPosition,
      } = state;

      const now = Date.now();

      agents.forEach(agent => {
        const { name, position, poseLocked } = agent;
        const isCEO = name === 'CEO';
        const p     = getPhase(name);

        // poseLocked ajanlar hareket etmez
        if (poseLocked && !isCEO) return;

        // ─── CEO özel mantığı ─────────────────────────────────────────────
        if (isCEO) {
          if (meetingActive && p.phase !== 'meeting') {
            p.phase = 'meeting';
            // 1. Atanmış toplantı hotspotunu ara
            const hs = hotspots?.find(h => h.type === 'meeting' && h.assignedAgent === name);
            let target;
            if (hs) {
              target = [hs.cx + (hs.offsetX ?? 0), 0, hs.cz + (hs.offsetZ ?? 0)];
            } else {
              // 2. Boştaki toplantı hotspotunu ara
              const unassigned = hotspots?.filter(h => h.type === 'meeting' && !h.assignedAgent);
              if (unassigned && unassigned.length > 0) {
                const picked = pick(unassigned);
                target = [picked.cx + (picked.offsetX ?? 0), 0, picked.cz + (picked.offsetZ ?? 0)];
              } else {
                // 3. Fallback
                target = jitter(pick(MEETING_SPOTS), 0.5);
              }
            }
            updateAgentPosition(name, target);
          } else if (!meetingActive && p.phase === 'meeting') {
            p.phase = 'desk';
            const chair = ceoChairPos ?? [5, 0, 8];
            updateAgentPosition(name, [...chair]);
          }
          return;
        }

        // ─── Toplantı / DEBATE modu ───────────────────────────────────────
        if (meetingActive || globalMode === 'DEBATE') {
          if (p.phase !== 'meeting') {
            p.deskPos = [...position];
            p.phase   = 'meeting';

            // 1. Atanmış toplantı hotspotunu ara (Sahipli)
            const hs = hotspots?.find(h => h.type === 'meeting' && h.assignedAgent === name);
            let target;
            if (hs) {
              target = [hs.cx + (hs.offsetX ?? 0), 0, hs.cz + (hs.offsetZ ?? 0)];
            } else {
              // 2. Boştaki toplantı hotspotunu ara
              const unassigned = hotspots?.filter(h => h.type === 'meeting' && !h.assignedAgent);
              if (unassigned && unassigned.length > 0) {
                const picked = pick(unassigned);
                target = [picked.cx + (picked.offsetX ?? 0), 0, picked.cz + (picked.offsetZ ?? 0)];
              } else {
                // 3. Fallback: Merkezi toplantı alanları
                target = jitter(pick(MEETING_SPOTS), 0.5);
              }
            }

            // Path üzerinden git
            const via = nearestPathWaypoint(position, target, paths);
            p.nextWaypoint = via;
            updateAgentPosition(name, via);
            // Bir sonraki tick'te hedefe ulaşmasını sağla
            setTimeout(() => updateAgentPosition(name, target), 2400);
          }
          return;
        }
        // Toplantıdan çıkış
        if (p.phase === 'meeting') {
          p.phase = 'desk';
          if (p.deskPos) updateAgentPosition(name, [...p.deskPos]);
          return;
        }

        // ─── IDLE modu ────────────────────────────────────────────────────
        if (globalMode === 'IDLE') {
          if (p.phase !== 'out') {
            p.deskPos  = [...position];
            p.phase    = 'out';
            p.returnAt = now + 9999999;
            updateAgentPosition(name, jitter(pick(COFFEE_SPOTS), 0.7));
          }
          return;
        }
        // IDLE → WORK geçişi
        if (p.phase === 'out' && p.returnAt > now + 9998000) {
          p.phase    = 'desk';
          p.returnAt = 0;
          if (p.deskPos) updateAgentPosition(name, [...p.deskPos]);
          return;
        }

        // ─── WORK modu — Hotspot atama varsa desk'e kilitle ──────────────
        // Ajana atanmış hotspot'u bul (1-to-1)
        const assignedHotspot = hotspots?.find(hs => hs.type === 'desk' && hs.assignedAgent === name);

        if (p.phase === 'desk') {
          if (assignedHotspot) {
            // ── Atanmış hotspot'u olan ajan: KESİNLİKLE o pozisyonda kal ──
            const deskTarget = [
              assignedHotspot.cx + (assignedHotspot.offsetX ?? 0),
              0,
              assignedHotspot.cz + (assignedHotspot.offsetZ ?? 0),
            ];
            p.deskPos = deskTarget;
            // Konuma gönder ve WANDER etme — erken return
            if (dist2D(position, deskTarget) > 0.3) {
              updateAgentPosition(name, deskTarget);
            }
            return; // assignedHotspot varsa hiçbir şekilde wandering yapma
          }

          // ── Atanmış hotspot yoksa serbest dolaş ──────────────────────────
          if (!p.deskPos) p.deskPos = [...position];

          // %30 şansla dışarı çık
          if (Math.random() < 0.30) {
            const isPrinter = Math.random() < 0.55;
            const targetType = isPrinter ? 'printer' : 'coffee';
            const availableHotspots = (hotspots || []).filter(h => h.type === targetType);
            
            let dest;
            if (availableHotspots.length > 0) {
              const hs = pick(availableHotspots);
              dest = [hs.cx + (hs.offsetX ?? 0), 0, hs.cz + (hs.offsetZ ?? 0)];
            } else {
              dest = isPrinter ? pick(PRINTER_SPOTS) : pick(COFFEE_SPOTS);
            }

            p.phase    = 'out';
            p.returnAt = now + 8000 + Math.random() * 14000;

            const via = nearestPathWaypoint(position, dest, paths);
            if (dist2D(position, via) > 0.5 && dist2D(via, dest) > 0.3) {
              updateAgentPosition(name, jitter(via, 0.2));
              setTimeout(() => updateAgentPosition(name, dest), 1600);
            } else {
              updateAgentPosition(name, dest);
            }
          }

        } else if (p.phase === 'out') {
          if (now >= p.returnAt) {
            p.phase = 'desk';
            const returnPos = assignedHotspot
              ? [
                  assignedHotspot.cx + (assignedHotspot.offsetX ?? 0),
                  0,
                  assignedHotspot.cz + (assignedHotspot.offsetZ ?? 0),
                ]
              : p.deskPos;
            if (returnPos) {
              updateAgentPosition(name, [
                returnPos[0] + (Math.random() - 0.5) * 0.08,
                returnPos[1] ?? 0,
                returnPos[2] + (Math.random() - 0.5) * 0.08,
              ]);
            }
          }
        }
      });
    }, 2000); // Her 2 saniyede bir tick

    return () => clearInterval(intervalId);
  }, []); // Sadece mount/unmount'ta çalış
}
