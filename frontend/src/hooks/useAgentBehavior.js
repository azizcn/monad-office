/**
 * useAgentBehavior.js
 *
 * Autonomous agent movement logic (runs on the client):
 *  - Normal employees: sit at their desk, occasionally walk to printer/coffee, come back
 *  - CEO (name === 'CEO'): sits at ceoChairPos always; only moves during meetings
 *
 * This hook runs a setInterval and updates agent positions in the store directly.
 * It does NOT call the backend — movement is purely visual/client-side.
 */

import { useEffect, useRef } from 'react';
import useStore from '../store/useStore';

// ── Named POIs in the same coordinate space used by active hotspots ──────────
// These should roughly match where you placed your hotspots.
// We use relative offsets so the printer/coffee are just "somewhere away from desk".
const PRINTER_POSITIONS = [
  [-8, 0, 4],
  [-6, 0, 6],
  [-9, 0, 2],
];

const COFFEE_POSITIONS = [
  [-7.8, 0, 2.9],
  [-7, 0, 4],
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// Jitter so agents don't stack on the same desk point
function jitter(pos, amount = 0.4) {
  return [
    pos[0] + (Math.random() - 0.5) * amount,
    pos[1],
    pos[2] + (Math.random() - 0.5) * amount,
  ];
}

// ── Per-agent state machine ──────────────────────────────────────────────────
// state: 'desk' | 'going_out' | 'out' | 'returning' | 'meeting'
const agentStates = {};  // { agentName: { state, deskPos, returnTimer } }

function getAgentState(name) {
  if (!agentStates[name]) {
    agentStates[name] = { state: 'desk', deskPos: null, ticks: 0 };
  }
  return agentStates[name];
}

export function useAgentBehavior() {
  const agents             = useStore(s => s.agents);
  const globalMode         = useStore(s => s.globalMode);
  const updateAgentPosition = useStore(s => s.updateAgentPosition);
  const meetingActive      = useStore(s => s.meetingActive);
  const ceoChairPos        = useStore(s => s.ceoChairPos);

  // Hold refs so the interval always sees latest values
  const agentsRef      = useRef(agents);
  const modeRef        = useRef(globalMode);
  const meetingRef     = useRef(meetingActive);
  const ceoChairRef    = useRef(ceoChairPos);

  useEffect(() => { agentsRef.current = agents; },     [agents]);
  useEffect(() => { modeRef.current = globalMode; },   [globalMode]);
  useEffect(() => { meetingRef.current = meetingActive; }, [meetingActive]);
  useEffect(() => { ceoChairRef.current = ceoChairPos; }, [ceoChairPos]);

  useEffect(() => {
    // Tick every 4-6 seconds: decide what each agent does next
    const interval = setInterval(() => {
      const currentAgents = agentsRef.current;
      const mode          = modeRef.current;
      const meeting       = meetingRef.current;
      const ceoChair      = ceoChairRef.current;

      currentAgents.forEach(agent => {
        const isCEO = agent.name === 'CEO';
        const as    = getAgentState(agent.name);

        // ── CEO logic ──────────────────────────────────────────────────────
        if (isCEO) {
          if (meeting) {
            // CEO goes to meeting room
            const meetingPos = [2.6, 0, 12.1];
            as.state = 'meeting';
            updateAgentPosition('CEO', jitter(meetingPos, 0.3));
          } else {
            // CEO always stays at their chair
            as.state = 'desk';
            if (ceoChair) {
              updateAgentPosition('CEO', jitter(ceoChair, 0.15));
            }
          }
          return;
        }

        // ── Regular employee logic ─────────────────────────────────────────
        if (meeting || mode === 'DEBATE') {
          // Everyone goes to the meeting room
          const meetingSpots = [
            [2.0, 0, 11.5], [3.0, 0, 11.5], [2.0, 0, 12.7],
            [3.0, 0, 12.7], [1.5, 0, 12.1], [3.5, 0, 12.1],
            [2.5, 0, 10.8], [2.5, 0, 13.4],
          ];
          as.state = 'meeting';
          if (!as.meetingSpot) {
            as.meetingSpot = jitter(pick(meetingSpots), 0.2);
          }
          updateAgentPosition(agent.name, as.meetingSpot);
          return;
        } else {
          // Clear meeting spot so they get a new one next time
          as.meetingSpot = null;
        }

        if (mode === 'IDLE') {
          // Idle — everyone wanders near coffee
          const coffeeSpot = jitter(pick(COFFEE_POSITIONS), 0.8);
          updateAgentPosition(agent.name, coffeeSpot);
          return;
        }

        // WORK mode — desk + occasional excursion
        // Remember home desk
        if (!as.deskPos) {
          as.deskPos = [...agent.position];
        }

        as.ticks = (as.ticks || 0) + 1;

        switch (as.state) {
          case 'desk': {
            // 15% chance every tick to go somewhere
            if (Math.random() < 0.15) {
              const dest = Math.random() < 0.6 ? 'printer' : 'coffee';
              as.state    = 'going_out';
              as.destType = dest;
              as.destPos  = jitter(
                dest === 'printer' ? pick(PRINTER_POSITIONS) : pick(COFFEE_POSITIONS),
                0.4
              );
              updateAgentPosition(agent.name, as.destPos);
            } else {
              // Stay at desk with slight fidget
              updateAgentPosition(agent.name, jitter(as.deskPos, 0.1));
            }
            break;
          }
          case 'going_out': {
            // After 2-3 ticks at destination, return
            as.outTicks = (as.outTicks || 0) + 1;
            if (as.outTicks >= 2 + Math.floor(Math.random() * 2)) {
              as.state    = 'returning';
              as.outTicks = 0;
              updateAgentPosition(agent.name, jitter(as.deskPos, 0.15));
            }
            break;
          }
          case 'returning': {
            // Back at desk
            as.state    = 'desk';
            as.destPos  = null;
            as.destType = null;
            break;
          }
          default:
            as.state = 'desk';
        }
      });
    }, 5000 + Math.random() * 2000);

    return () => clearInterval(interval);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
