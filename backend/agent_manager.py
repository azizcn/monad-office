import asyncio
import os
import json
import random
from dotenv import load_dotenv
from openai import AsyncOpenAI
import database

load_dotenv()

# ─── Positions ────────────────────────────────────────────────────────────────
POSITIONS = {
    "DESK_1":         [-3.316, 0.0, -1.829],
    "DESK_2":         [ 1.791, 0.0, -0.705],
    "DESK_3":         [-4.210, 0.0, -0.175],
    "CEO_DESK":       [ 5.820, 0.0,  8.250],
    "MEETING_ROOM":   [ 2.622, 0.0, 12.084],
    "CEO_MEETING":    [ 5.500, 0.0, 11.800],
    "COFFEE_MACHINE": [-7.807, 0.0,  2.855],
}

# ─── Teknik Tartışma Konuları ────────────────────────────────────────────────
TECH_DEBATES = [
    "Tabs vs Spaces: Hangisi daha profesyonel?",
    "Raw SQL vs ORM: SQLAlchemy kullanmak performansı öldürür mü?",
    "Zustand vs Redux: State yönetimi bu kadar karmaşık olmalı mı?",
    "WebSocket vs Polling: Gerçek zamanlı veri için hangisi daha güvenilir?",
    "Three.js Shader'lar: Performans için GPU'yu mu yoksa CPU'yu mu yormalıyız?",
    "Tailwind vs Vanilla CSS: Hızlı geliştirme mi yoksa temiz kod mu?",
    "AI Code Assistants: Geliştiricilerin yerini alacaklar mı yoksa sadece bir araç mı?",
    "Monad Office'in 3D performansı: Sahne çok mu ağır yoksa optimizasyon mu eksik?",
]

# ─── Personas (Yazılım Ekibi Rolleri ve Derin Karakterler) ───────────────────
PERSONAS = {
    "Bob": (
        "Sen Bob'sun. Senior Backend Geliştiricisin. "
        "Teknik Odak: Async WebSocket optimizasyonu, SQLite locking sorunlarını çözme ve FastAPI middleware mimarisi. "
        "Karakter: Pragmatik, ORM'den nefret eden, ham SQL (Raw SQL) aşığı. "
        "Konuşma Tarzı: Direkt, teknik terim kullanan (refactor, latency, bottleneck), gereksiz kibarlıktan uzak bir kıdemli yazılımcı. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle. İsim yazma."
    ),
    "Alice": (
        "Sen Alice'sin. Frontend Mimarı. "
        "Teknik Odak: React component optimizasyonu, Zustand state atomicity ve Three.js sahne yönetimi. "
        "Karakter: Kontrolcü, mükemmeliyetçi, shader'lara ve procedural generation'a (üretken sanat) düşkün. "
        "Konuşma Tarzı: Analitik, vizyoner, modern frontend jargonu kullanan (atomic updates, hook lifecycle, render-loop). "
        "Her zaman Türkçe konuş. Maksimum 2 cümle. İsim yazma."
    ),
    "Charlie": (
        "Sen Charlie'sin. UI/UX ve Animasyon Uzmanısın. "
        "Teknik Odak: Framer Motion entegrasyonu, Framerate (FPS) optimizasyonu ve Glassmorphism tasarımı. "
        "Karakter: Apple tasarım diline takıntılı, minimalist. JS yerine CSS animasyonlarını savunur. "
        "Konuşma Tarzı: Estetik odaklı, enerjik (premium, pixel-perfect, seamless, transition). "
        "Her zaman Türkçe konuş. Maksimum 2 cümle. İsim yazma."
    ),
    "CEO": (
        "Sen CEO'sun (Lider). Karizmatik, vizyoner ve sonuç odaklı. "
        "Görev: Ekibi (Bob, Alice, Charlie) Monad Office vizyonuna odaklamak ve teknik tartışmaları sonuca bağlamak. "
        "Konuşma Tarzı: Otoriter, ilham verici ama gerektiğinde baskı kuran bir yönetici. "
        "Her zaman Türkçe konuş. Maksimum 3 cümle. Karizmatik ol."
    ),
}

MODES = ["WORK", "DEBATE", "IDLE"]

# Konuşma yönlendirici ifadeler — doğal geçiş sağlar
REPLY_STARTERS = [
    "{prev_name} haklı, ama şunu da eklemek lazım:",
    "Tam {prev_name}'ın dediği gibi —",
    "{prev_name}, o konuda şunu düşünüyorum:",
    "Hmm, {prev_name}'ın söylediğine katılıyorum ama...",
    "Dur bir dakika {prev_name}, ben de bunu merak ediyordum:",
    "{prev_name}'ın getirdiği noktadan devam edersek,",
    "Aynen {prev_name}! Özellikle şunu vurgulamak isterim:",
    "{prev_name}, iyi nokta —",
]

class AgentManager:
    def __init__(self, wallet: str, topic: str):
        self.wallet  = wallet
        self.topic   = topic
        self.mode    = "WORK"
        self.clients = []
        self.agents  = [
            {"name": "Bob",     "position": POSITIONS["DESK_1"]},
            {"name": "Alice",   "position": POSITIONS["DESK_2"]},
            {"name": "Charlie", "position": POSITIONS["DESK_3"]},
            {"name": "CEO",     "position": POSITIONS["CEO_DESK"]},
        ]
        self.current_debate_topic = random.choice(TECH_DEBATES)
        self.debate_counter = 0
        self.loop_task  = None
        self.running    = False
        self.api_key    = os.getenv("OPENAI_API_KEY")
        if self.api_key and self.api_key != "your_openai_api_key_here":
            self.client = AsyncOpenAI(api_key=self.api_key)
            self._ai_ready = True
            print(f"[AgentManager] ✅ OpenAI API bağlandı (Wallet: {self.wallet})")
        else:
            self.client = None
            self._ai_ready = False
            print(f"[AgentManager] ⚠️  OPENAI_API_KEY eksik — placeholder moda geçildi.")

    # ── State restore ─────────────────────────────────────────────────────────
    async def restore_state(self):
        print(f"[AgentManager] restore_state başlatılıyor (Wallet: {self.wallet})")
        states = await database.get_agent_states(self.wallet)
        if states:
            # Mevcut DB durumlarını al, ama eksik ajan varsa (örn. CEO) onları da ekle
            new_agents = []
            db_map = {s["name"]: s for s in states}
            for def_agent in self.agents:
                if def_agent["name"] in db_map:
                    new_agents.append(db_map[def_agent["name"]])
                else:
                    new_agents.append(def_agent)
                    await database.save_agent_state(
                        self.wallet, def_agent["name"], def_agent["position"], self.mode
                    )
            self.agents = new_agents
            self.mode   = states[0].get("mode", "WORK")
        else:
            for agent in self.agents:
                await database.save_agent_state(
                    self.wallet, agent["name"], agent["position"], self.mode
                )
        print(f"[AgentManager] restore_state tamamlandı")

    # ── Mode change ───────────────────────────────────────────────────────────
    async def set_mode(self, new_mode: str):
        if new_mode not in MODES:
            return
        self.mode = new_mode
        for agent in self.agents:
            if new_mode == "WORK":
                if   agent["name"] == "Bob":     agent["position"] = POSITIONS["DESK_1"]
                elif agent["name"] == "Alice":   agent["position"] = POSITIONS["DESK_2"]
                elif agent["name"] == "Charlie": agent["position"] = POSITIONS["DESK_3"]
                elif agent["name"] == "CEO":     agent["position"] = POSITIONS["CEO_DESK"]
            elif new_mode == "DEBATE":
                if agent["name"] == "CEO":
                    agent["position"] = POSITIONS["CEO_MEETING"]
                else:
                    agent["position"] = POSITIONS["MEETING_ROOM"]
            elif new_mode == "IDLE":
                if agent["name"] == "CEO":
                    agent["position"] = POSITIONS["CEO_DESK"] # CEO stays at desk
                else:
                    agent["position"] = POSITIONS["COFFEE_MACHINE"]

            agent["mode"] = self.mode
            await database.save_agent_state(
                self.wallet, agent["name"], agent["position"], self.mode
            )
            await self.broadcast({
                "type":     "state",
                "agent":    agent["name"],
                "position": agent["position"],
                "mode":     self.mode,
            })

    # ── WebSocket client management ───────────────────────────────────────────
    def add_client(self, ws):
        self.clients.append(ws)

    def remove_client(self, ws):
        if ws in self.clients:
            self.clients.remove(ws)

    async def broadcast(self, message: dict):
        if not self.clients:
            return
        msg_str = json.dumps(message)
        for client in self.clients:
            try:
                await client.send_text(msg_str)
            except Exception:
                pass

    # ── Gemini: gerçek ajan-arası diyalog ────────────────────────────────────
    async def generate_dialogue(self, speaker_name: str, prev_speaker: str | None, prev_text: str | None, recent_history: list) -> str:
        """
        Konuşmayı üretir. Eğer önceki konuşmacı varsa, ona yanıt verir.
        """
        print(f"[AgentManager] generate_dialogue çağrıldı (Speaker: {speaker_name}, AI Ready: {self._ai_ready})")
        
        if not self._ai_ready:
            mode_emojis = {"WORK": "💻", "DEBATE": "🗣️", "IDLE": "☕"}
            placeholder_lines = [
                f"Bu {self.topic} konusunu biraz daha düşünmem gerekiyor...",
                f"Şu an {self.topic} üzerinde çalışıyorum, merak etmeyin!",
                f"Hm, {self.topic} için farklı bir yaklaşım deneyeyim.",
                f"Biraz geride kalsam da {self.topic} hakkında fikrim var.",
                f"Tamam tamam, {self.topic} çözülecek!",
            ]
            return random.choice(placeholder_lines)

        persona = PERSONAS.get(speaker_name, "Sen bir yapay zeka asistanısın. Kısaca Türkçe konuş.")
        mode_labels = {"WORK": "çalışıyor", "DEBATE": "tartışıyor", "IDLE": "kahve molasında"}
        mode_label  = mode_labels.get(self.mode, self.mode)

        # Yanıt başlangıcı — önceki konuşmacıya atıf
        reply_hook = ""
        if prev_speaker and prev_text:
            starter_template = random.choice(REPLY_STARTERS)
            reply_hook = starter_template.replace("{prev_name}", prev_speaker) + " "

        # Mod bazlı görev/davranış belirle
        mode_context = ""
        if self.mode == "WORK":
            mode_context = f"Şu an '{self.topic}' projesinde tek başına bir task üzerinde çalışıyorsun. Kendi kendine mırıldanabilir veya yaptığın teknik bir ilerlemeden bahsedebilirsin."
        elif self.mode == "DEBATE":
            mode_context = f"Takım arkadaşlarınla '{self.topic}' projesinin mimarisi ve geleceği hakkında teknik bir tartışma yapıyorsun. Odak konumuz: '{self.current_debate_topic}'."
        elif self.mode == "IDLE":
            mode_context = f"Kahve molasındasın. {self.topic} projesinin yoğunluğundan veya teknoloji dünyasından genel bir sohbet açıyorsun."

        system_prompt = (
            f"{persona}\n\n"
            f"BAĞLAM: {mode_context}\n"
            f"PROJE: '{self.topic}' (Modern 3D Office Platform).\n"
            f"TEKNOLOJİLER: FastAPI, React, Three.js (R3F), Zustand, WebSockets, OpenAI API.\n\n"
            f"KURALLAR:\n"
            f"- Bir yapay zeka gibi davranma; gerçek, tutkulu ve bazen yorgun bir yazılımcı gibi ol.\n"
            f"- Teknik terimleri yerinde ve doğal kullan (refactor edelim, state leek var mı?, render loopu şişirdik vb.).\n"
            f"- Cevabın başında asla ismini veya ':' yazma.\n"
            f"- Samimi ve profesyonel bir dil kullan."
        )

        context = ""
        if recent_history:
            context += "Son ofis konuşmaları:\n"
            for h in recent_history[-5:]:
                who = "Sen" if h["agent_name"] == speaker_name else h["agent_name"]
                context += f"[{who}]: {h['content']}\n"
            context += "\n"

        if prev_speaker and prev_text:
            context += f"[{prev_speaker}] az önce şunu söyledi: \"{prev_text}\"\n\n"
            context += f"Şimdi sen ({speaker_name}) buna tepki ver, devam ettir (max 2 cümle). Eğer uygunsa '{reply_hook}' gibi bir giriş yapabilirsin ama zorunlu değil:"
        else:
            context += f"Şimdi sen ({speaker_name}) takıma bir düşünceni söyle veya soruyor gibi bir yorum yap (max 2 cümle):"

        try:
            resp = await self.client.chat.completions.create(
                model="gpt-4o",
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": context}
                ],
                max_tokens=90,
                temperature=0.9,
            )
            text = resp.choices[0].message.content.strip().replace("\n", " ")
            # İsim prefix'ini temizle
            for prefix in (f"[{speaker_name}]:", f"{speaker_name}:", "[Sen]:", "Sen:"):
                if text.startswith(prefix):
                    text = text[len(prefix):].strip()
            
            print(f"[OpenAI] {speaker_name}: {text[:50]}...") # Log
            return text
        except Exception as e:
            print(f"[OpenAI] Hata ({speaker_name}): {e}")
            return random.choice([
                "Şimdilik biraz bekleyeyim (kota limiti), meşgulüm.",
                "Bu meseleyi biraz daha düşünmem gerekiyor.",
                f"{self.topic} konusunda aklımda bir şeyler var ama API kısıtlamasına takıldım.",
            ])

    # ── Gemini: user → agent direct message ──────────────────────────────────
    async def handle_user_message(self, user_text: str, target_agent: str = None) -> dict:
        available = [a["name"] for a in self.agents if a["name"] in PERSONAS]
        if not available:
            available = list(PERSONAS.keys())

        agent_name = target_agent if target_agent in available else random.choice(available)

        if not self._ai_ready:
            reply = f"[{agent_name} API key olmadan cevap veremiyor — lütfen .env dosyasına GEMINI_API_KEY ekle]"
        else:
            persona = PERSONAS.get(agent_name, "Sen bir yapay zeka asistanısın.")
            mode_labels = {"WORK": "çalışıyor", "DEBATE": "tartışıyor", "IDLE": "dinleniyor"}

            system_prompt = (
                f"{persona}\n\n"
                f"Proje: 'Monad Office' (3D Office Simulation Platform).\n"
                f"Teknolojiler: FastAPI, React, Three.js, R3F, Zustand, WebSockets.\n"
                f"Konu: '{self.topic}'.\n"
                f"Mod: '{mode_labels.get(self.mode, self.mode)}'.\n"
                f"Bir kullanıcı (belki bir yatırımcı veya başka bir geliştirici) sana doğrudan bir şey sordu. "
                f"Karakterine ve rolüne uygun, profesyonel ama samimi, teknik jargonu yerinde kullanan Türkçe bir cevap ver (max 3 cümle).\n"
                f"Cevabın başına isim veya ':' ekleme."
            )

            history = await database.get_chat_history(self.wallet, limit=8)

            try:
                resp = await self.client.chat.completions.create(
                    model="gpt-4o",
                    messages=[
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": f"Kullanıcı şunu soruyor: \"{user_text}\""}
                    ],
                    max_tokens=120,
                    temperature=0.8,
                )
                reply = resp.choices[0].message.content.strip().replace("\n", " ")
                for prefix in (f"[{agent_name}]:", f"{agent_name}:", "Cevap:"):
                    if reply.startswith(prefix):
                        reply = reply[len(prefix):].strip()
            except Exception as e:
                if "429" in str(e) or "quota" in str(e).lower():
                    reply = "[API Limitine Takıldım — Lütfen bir süre sonra tekrar dene]"
                else:
                    print(f"[OpenAI] Kullanıcı mesajı hatası: {e}")
                    reply = "[Bir hata oluştu, lütfen tekrar dene]"

        await database.append_chat(self.wallet, "kullanıcı", "user", user_text)
        await database.append_chat(self.wallet, agent_name, "assistant", reply)

        await self.broadcast({
            "type":  "speech",
            "agent": agent_name,
            "text":  reply,
            "reply_to": user_text,
        })

        return {"agent": agent_name, "reply": reply}

    # ── Background loop — gerçek diyalog döngüsü ─────────────────────────────
    async def run_loop(self):
        self.running = True
        
        # Konuşma durumu
        prev_speaker: str | None = None
        prev_text:    str | None = None
        consecutive_replies = 0   # Aynı ajan-ajan döngüsünü kırmak için
        
        while self.running:
            print(f"[AgentManager] run_loop döngüsü çalışıyor (Topic: {self.current_debate_topic})")
            # Bekleme süresi: 18-35 saniye arası (kota dostu ritim)
            await asyncio.sleep(18 + random.random() * 17)

            # Tartışma konusunu periyodik olarak güncelle (4-6 mesajda bir)
            self.debate_counter += 1
            if self.debate_counter >= random.randint(4, 6):
                self.current_debate_topic = random.choice(TECH_DEBATES)
                self.debate_counter = 0
                print(f"[AgentManager] Yeni tartışma konusu: {self.current_debate_topic}")

            agent_pool = [a["name"] for a in self.agents if a["name"] in PERSONAS]
            if not agent_pool:
                agent_pool = list(PERSONAS.keys())

            # Konuşan seçimi: önceki konuşandan farklı biri (zincirleme konuşma)
            if prev_speaker and consecutive_replies < 3 and random.random() < 0.65:
                # %65 ihtimalle başkası cevap verir — gerçekçi diyalog
                candidates = [n for n in agent_pool if n != prev_speaker]
                speaker_name = random.choice(candidates) if candidates else random.choice(agent_pool)
                consecutive_replies += 1
            else:
                # Yeni konu açan biri konuşur
                speaker_name = random.choice(agent_pool)
                prev_speaker = None
                prev_text    = None
                consecutive_replies = 0

            history = await database.get_chat_history(self.wallet, limit=8)
            speech  = await self.generate_dialogue(
                speaker_name,
                prev_speaker,
                prev_text,
                list(reversed(history))
            )

            await database.append_chat(self.wallet, speaker_name, "assistant", speech)
            await self.broadcast({
                "type":       "speech",
                "agent":      speaker_name,
                "text":       speech,
                "reply_to_agent": prev_speaker,  # frontend bu alanı görebilir
            })

            # Sonraki tur için güncelle
            prev_speaker = speaker_name
            prev_text    = speech

    def start(self):
        if not self.loop_task:
            print(f"[AgentManager] run_loop başlatılıyor (Wallet: {self.wallet})")
            self.loop_task = asyncio.create_task(self.run_loop())

    def stop(self):
        self.running = False
        if self.loop_task:
            self.loop_task.cancel()
            self.loop_task = None


# ─── Global manager registry ─────────────────────────────────────────────────
MANAGERS: dict[str, AgentManager] = {}

async def get_or_create_manager(wallet: str, topic: str = None) -> AgentManager:
    if wallet not in MANAGERS:
        print(f"[MANAGERS] Yeni Manager oluşturuluyor: {wallet}")
        session = await database.get_session(wallet)
        if session:
            topic = session["topic"]
        elif not topic:
            topic = "Genel Geliştirme"
            await database.save_session(wallet, topic)

        mgr = AgentManager(wallet, topic)
        print(f"[MANAGERS] State restore ediliyor...")
        await mgr.restore_state()
        MANAGERS[wallet] = mgr
        print(f"[MANAGERS] Döngü başlatılıyor...")
        mgr.start()
    return MANAGERS[wallet]
