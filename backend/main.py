import asyncio
import json
from dotenv import load_dotenv
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import Any, List, Optional
import database
import agent_manager

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
async def startup_event():
    await database.init_db()

class SessionCreate(BaseModel):
    wallet: str
    topic: str

@app.post("/session")
async def create_session(session: SessionCreate):
    await database.save_session(session.wallet, session.topic)
    mgr = await agent_manager.get_or_create_manager(session.wallet, session.topic)
    mgr.topic = session.topic
    return {"status": "ok", "wallet": session.wallet, "topic": session.topic}

@app.get("/session/{wallet}")
async def fetch_session(wallet: str):
    session = await database.get_session(wallet)
    if not session:
        return {"error": "Session not found"}
    
    states = await database.get_agent_states(wallet)
    history = await database.get_chat_history(wallet, limit=20)
    
    return {
        "wallet": session["wallet"],
        "topic": session["topic"],
        "agents": states,
        "history": history
    }

class ModeChange(BaseModel):
    wallet: str
    mode: str

@app.post("/mode")
async def change_mode(req: ModeChange):
    mgr = await agent_manager.get_or_create_manager(req.wallet)
    await mgr.set_mode(req.mode)
    return {"status": "ok", "mode": req.mode}

# ─── Admin auth helper ────────────────────────────────────────────────────────
ADMIN_USER = "admin"
ADMIN_PASS = "admin"

def check_admin(user: str, pwd: str):
    from fastapi import HTTPException
    if user != ADMIN_USER or pwd != ADMIN_PASS:
        raise HTTPException(status_code=403, detail="Unauthorized")

# ─── Admin: update single agent position/mode/speech ─────────────────────────
class AdminAgentUpdate(BaseModel):
    admin_user: str
    admin_pass: str
    wallet: str
    agent_name: str
    position_x: float
    position_z: float
    mode: str
    speech: str = ""

@app.put("/admin/agent")
async def admin_update_agent(req: AdminAgentUpdate):
    check_admin(req.admin_user, req.admin_pass)

    position = [req.position_x, 0.0, req.position_z]
    await database.save_agent_state(req.wallet, req.agent_name, position, req.mode, req.speech)

    # Update live manager if it exists
    mgr = agent_manager.MANAGERS.get(req.wallet)
    if mgr:
        for a in mgr.agents:
            if a["name"] == req.agent_name:
                a["position"] = position
                a["mode"] = req.mode
                break
        else:
            mgr.agents.append({"name": req.agent_name, "position": position, "mode": req.mode})
        await mgr.broadcast({
            "type": "state",
            "agent": req.agent_name,
            "position": position,
            "mode": req.mode,
            "speech": req.speech,
        })

    return {"status": "ok", "agent": req.agent_name}

# ─── Admin: save full agent extras (rotationY, yOffset, poseLocked, etc.) ────
class AdminAgentExtras(BaseModel):
    admin_user: str
    admin_pass: str
    agent_name: str
    rotation_y: float = 0
    y_offset: float = 0
    pose_locked: bool = False
    pose_anim: str = "Idle"
    use_sitting_model: bool = False
    color: Optional[str] = None

@app.put("/admin/agent/extras")
async def admin_save_agent_extras(req: AdminAgentExtras):
    check_admin(req.admin_user, req.admin_pass)
    extras = {
        "rotationY": req.rotation_y,
        "yOffset": req.y_offset,
        "poseLocked": req.pose_locked,
        "poseAnim": req.pose_anim,
        "useSittingModel": req.use_sitting_model,
        "color": req.color,
    }
    await database.set_admin_config(f"agentExtras/{req.agent_name}", extras)
    return {"status": "ok", "agent": req.agent_name, "extras": extras}

# ─── Admin: save scene config (agentScale, groundY) ──────────────────────────────────
class AdminSceneConfig(BaseModel):
    admin_user: str
    admin_pass: str
    agent_scale: float
    ground_y: float

@app.put("/admin/scene")
async def admin_save_scene(req: AdminSceneConfig):
    check_admin(req.admin_user, req.admin_pass)
    cfg = {"agentScale": req.agent_scale, "groundY": req.ground_y}
    await database.set_admin_config("sceneConfig", cfg)
    return {"status": "ok", "config": cfg}

# ─── Admin: CEO koltuğu kaydet ────────────────────────────────────────────────────────────
class CeoChairPos(BaseModel):
    admin_user: str
    admin_pass: str
    ceo_chair_pos: List[float]   # [x, y, z]

@app.put("/admin/scene/ceo")
async def admin_save_ceo_chair(req: CeoChairPos):
    check_admin(req.admin_user, req.admin_pass)
    await database.set_admin_config("ceoChairPos", req.ceo_chair_pos)
    return {"status": "ok", "ceoChairPos": req.ceo_chair_pos}

# ─── Admin: save walk zones ───────────────────────────────────────────────────
class AdminWalkZones(BaseModel):
    admin_user: str
    admin_pass: str
    zones: List[Any]

@app.put("/admin/walkzones")
async def admin_save_walkzones(req: AdminWalkZones):
    check_admin(req.admin_user, req.admin_pass)
    await database.set_admin_config("walkZones", req.zones)
    return {"status": "ok", "count": len(req.zones)}

# ─── Admin: save paths (yol sistemi) ─────────────────────────────────────────
class AdminPaths(BaseModel):
    admin_user: str
    admin_pass: str
    paths: List[Any]

@app.put("/admin/paths")
async def admin_save_paths(req: AdminPaths):
    check_admin(req.admin_user, req.admin_pass)
    await database.set_admin_config("paths", req.paths)
    return {"status": "ok", "count": len(req.paths)}

# ─── Admin: save hotspots ─────────────────────────────────────────────────────
class AdminHotspots(BaseModel):
    admin_user: str
    admin_pass: str
    hotspots: List[Any]

@app.put("/admin/hotspots")
async def admin_save_hotspots(req: AdminHotspots):
    check_admin(req.admin_user, req.admin_pass)
    await database.set_admin_config("hotspots", req.hotspots)
    return {"status": "ok", "count": len(req.hotspots)}

# ─── Admin: save agent list (names + colors) ──────────────────────────────────
class AdminAgentList(BaseModel):
    admin_user: str
    admin_pass: str
    agents: List[Any]   # [{name, color?, ...}]

@app.put("/admin/agents/list")
async def admin_save_agent_list(req: AdminAgentList):
    check_admin(req.admin_user, req.admin_pass)
    await database.set_admin_config("agentList", req.agents)
    return {"status": "ok", "count": len(req.agents)}

# ─── Admin: load all config (called on app start) ────────────────────────────
@app.get("/admin/config")
async def admin_load_config():
    """Returns all persisted admin config in one call."""
    cfg = await database.get_all_admin_config()
    # Separate agentExtras from top-level keys
    agent_extras = {}
    top = {}
    for k, v in cfg.items():
        if k.startswith("agentExtras/"):
            agent_name = k[len("agentExtras/"):]
            agent_extras[agent_name] = v
        else:
            top[k] = v
    return {**top, "agentExtras": agent_extras}

# ─── Kullanıcı → agent mesajı (HTTP) ────────────────────────────────────────
class ChatMessage(BaseModel):
    wallet: str
    text: str
    target_agent: Optional[str] = None  # belirtilmezse rastgele agent seçilir

@app.post("/chat")
async def send_chat(msg: ChatMessage):
    mgr = await agent_manager.get_or_create_manager(msg.wallet)
    result = await mgr.handle_user_message(msg.text, msg.target_agent)
    return {"status": "ok", **result}

# ─── Sohbet geçmişi ───────────────────────────────────────────────────────────
@app.get("/chat/{wallet}")
async def get_chat(wallet: str, limit: int = 30):
    history = await database.get_chat_history(wallet, limit=limit)
    return {"history": history}

# ─── WebSocket ────────────────────────────────────────────────────────────────
@app.websocket("/ws/{wallet}")
async def websocket_endpoint(websocket: WebSocket, wallet: str):
    await websocket.accept()
    mgr = await agent_manager.get_or_create_manager(wallet)
    mgr.add_client(websocket)

    # Bağlantı sonrası son 15 mesajı gönder
    history = await database.get_chat_history(wallet, limit=15)
    if history:
        try:
            await websocket.send_text(json.dumps({"type": "history", "messages": history}))
        except Exception:
            pass

    try:
        while True:
            raw = await websocket.receive_text()
            try:
                msg = json.loads(raw)
            except Exception:
                continue

            if msg.get("type") == "user_message":
                user_text    = msg.get("text", "").strip()
                target_agent = msg.get("target_agent")  # None → rastgele
                if user_text:
                    asyncio.create_task(
                        mgr.handle_user_message(user_text, target_agent)
                    )
    except WebSocketDisconnect:
        mgr.remove_client(websocket)

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
