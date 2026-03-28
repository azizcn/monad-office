import aiosqlite
import json

DB_PATH = "monad_office.db"

async def init_db():
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute('''
            CREATE TABLE IF NOT EXISTS sessions (
                wallet TEXT PRIMARY KEY,
                topic TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        await db.execute('''
            CREATE TABLE IF NOT EXISTS agent_states (
                wallet TEXT,
                agent_name TEXT,
                position_x REAL,
                position_z REAL,
                mode TEXT,
                speech TEXT DEFAULT '',
                PRIMARY KEY (wallet, agent_name)
            )
        ''')
        # Migrate: add speech column if missing
        try:
            await db.execute("ALTER TABLE agent_states ADD COLUMN speech TEXT DEFAULT ''")
        except Exception:
            pass

        await db.execute('''
            CREATE TABLE IF NOT EXISTS chat_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                wallet TEXT,
                agent_name TEXT,
                role TEXT,
                content TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')

        # Admin config: stores all visual/layout settings as JSON blobs
        # key examples: 'walkZones', 'hotspots', 'sceneConfig', 'agentExtras/<name>'
        await db.execute('''
            CREATE TABLE IF NOT EXISTS admin_config (
                key   TEXT PRIMARY KEY,
                value TEXT NOT NULL,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        await db.commit()

# ─── Session ──────────────────────────────────────────────────────────────────
async def save_session(wallet: str, topic: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT OR REPLACE INTO sessions (wallet, topic) VALUES (?, ?)",
            (wallet, topic)
        )
        await db.commit()

async def get_session(wallet: str):
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute("SELECT topic, created_at FROM sessions WHERE wallet = ?", (wallet,)) as cursor:
            row = await cursor.fetchone()
            if row:
                return {"wallet": wallet, "topic": row[0], "created_at": row[1]}
            return None

# ─── Agent states (position/mode/speech) ─────────────────────────────────────
async def save_agent_state(wallet: str, agent_name: str, position: list, mode: str, speech: str = ''):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT OR REPLACE INTO agent_states (wallet, agent_name, position_x, position_z, mode, speech) VALUES (?, ?, ?, ?, ?, ?)",
            (wallet, agent_name, position[0], position[2], mode, speech)
        )
        await db.commit()

async def get_agent_states(wallet: str):
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute(
            "SELECT agent_name, position_x, position_z, mode, COALESCE(speech,'') FROM agent_states WHERE wallet = ?",
            (wallet,)
        ) as cursor:
            rows = await cursor.fetchall()
            return [{"name": r[0], "position": [r[1], 0, r[2]], "mode": r[3], "speech": r[4]} for r in rows]

# ─── Chat history ─────────────────────────────────────────────────────────────
async def append_chat(wallet: str, agent_name: str, role: str, content: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT INTO chat_history (wallet, agent_name, role, content) VALUES (?, ?, ?, ?)",
            (wallet, agent_name, role, content)
        )
        await db.commit()

async def get_chat_history(wallet: str, limit: int = 50):
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute(
            "SELECT agent_name, role, content, created_at FROM chat_history WHERE wallet = ? ORDER BY created_at DESC LIMIT ?",
            (wallet, limit)
        ) as cursor:
            rows = await cursor.fetchall()
            return [{"agent_name": r[0], "role": r[1], "content": r[2], "timestamp": r[3]} for r in reversed(rows)]

# ─── Admin config (generic key-value JSON store) ──────────────────────────────
async def set_admin_config(key: str, value):
    """Persist any JSON-serialisable value under `key`."""
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "INSERT OR REPLACE INTO admin_config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)",
            (key, json.dumps(value))
        )
        await db.commit()

async def get_admin_config(key: str, default=None):
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute("SELECT value FROM admin_config WHERE key = ?", (key,)) as cursor:
            row = await cursor.fetchone()
            return json.loads(row[0]) if row else default

async def get_all_admin_config():
    """Return all admin config as a dict {key: parsed_value}."""
    async with aiosqlite.connect(DB_PATH) as db:
        async with db.execute("SELECT key, value FROM admin_config") as cursor:
            rows = await cursor.fetchall()
            return {r[0]: json.loads(r[1]) for r in rows}
