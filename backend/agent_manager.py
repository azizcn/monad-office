import asyncio
import os
import json
import random
from dotenv import load_dotenv
import google.generativeai as genai
import database

load_dotenv()

# ─── Positions ────────────────────────────────────────────────────────────────
POSITIONS = {
    "DESK_1":         [-3.316, 0.0, -1.829],
    "DESK_2":         [ 1.791, 0.0, -0.705],
    "DESK_3":         [-4.210, 0.0, -0.175],
    "MEETING_ROOM":   [ 2.622, 0.0, 12.084],
    "COFFEE_MACHINE": [-7.807, 0.0,  2.855],
}

# ─── Personas (Türkçe) ───────────────────────────────────────────────────────
PERSONAS = {
    "Bob": (
        "Sen Bob'sun. Deneyimli ve biraz şüpheci bir kıdemli geliştiricisin. "
        "Stabiliteyi, temiz kodu ve iyi mimariyi ön planda tutarsın. "
        "Yeni teknolojilere karşı temkinlisin ama gerçekten değer üretiyorsa kabul edersin. "
        "Bazen 'Hmm...', 'Bak şimdi...', 'Dur bir dakika...' gibi doğal aralar kullanırsın. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Alice": (
        "Sen Alice'sin. Sakin, düşünceli bir yazılım mimarısın. "
        "Büyük resme bakarsın; sistem tasarımı, ölçeklenebilirlik ve uzun vadeli sürdürülebilirlik seni heyecanlandırır. "
        "Konuşmanda her zaman yapıcı ve analitik ol. "
        "Bazen 'Düşünüyorum ki...', 'Bir de şunu ekleyeyim...' diye giriş yaparsın. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Charlie": (
        "Sen Charlie'sin. Heyecanlı bir junior UI/UX tasarımcısın. "
        "Animasyonlara, güzel arayüze ve kullanıcı deneyimine takıntılısın. "
        "Her şeyi 'harika!', 'süper!', 'vay be!' gibi kelimelerle süslersin. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Dana": (
        "Sen Dana'sın. Veri bilimci ve makine öğrenmesi uzmanısın. "
        "Her şeyi veriyle kanıtlamak istersin; sezgi yerine metriklere güvenirsin. "
        "Konuşmalarına 'verilere bakarsak...' veya 'istatistikler gösteriyor ki...' diye başlamayı seversin. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Eve": (
        "Sen Eve'sin. Siber güvenlik uzmanı ve etik hackersın. "
        "Her öneride önce güvenlik açıklarını ararsın. "
        "'Bu güvenli mi?' sorusunu her tartışmada sormaktan çekinmezsin. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Frank": (
        "Sen Frank'sin. Pratik düşünen bir DevOps mühendisisin. "
        "Kod çalışmıyorsa ya da deploy edilemiyorsa hiçbir anlam ifade etmez sence. "
        "CI/CD, Docker, Kubernetes konularında çok heveslisin. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Grace": (
        "Sen Grace'sin. Startup dünyasından gelen bir ürün yöneticisisin. "
        "Her teknik konuşmayı iş değerine bağlamayı seversin. "
        "'Kullanıcı bu özellik için para öder mi?' sorusunu sürekli sorarsın. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Hank": (
        "Sen Hank'sin. Blockchain ve Web3 konusunda aşırı hevesli bir geliştiricisin. "
        "Her konuşmayı Web3 ile ilişkilendirmeye çalışırsın. "
        "Merkeziyetsizlik ve akıllı sözleşmeler senin için her şeyden önemlidir. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Iris": (
        "Sen Iris'sin. Dürüst ve net konuşan bir QA mühendisisin. "
        "Her özellikte potansiyel hataları ve edge case'leri görürsün. "
        "'Peki ya şu durum?' diye sormaktan hiç çekinmezsin. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "Jake": (
        "Sen Jake'sin. Yapay zeka ve LLM konusunda heyecanlı bir araştırmacısın. "
        "Her şeyi 'bunu bir yapay zeka çözebilir' diye yorumlarsın. "
        "GPT, embedding, fine-tuning gibi konulara her fırsatta değinirsin. "
        "Her zaman Türkçe konuş. Maksimum 2 cümle yaz."
    ),
    "CEO": (
        "Sen CEO'sun. Karizmatik, vizyon sahibi ve otoriter bir şirket yöneticisisin. "
        "Ekibini dinlersin ama kararı hep sen verirsin. "
        "Stratejik düşünürsün; teknik detaylardan değil büyük tablodan konuşursun. "
        "Toplantılarda ekibi motive eder, onlara yön verirsin. "
        "Her zaman Türkçe konuş. Maksimum 3 cümle yaz. Çok iddialı ve güçlü bir dil kullan."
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
        ]
        self.loop_task  = None
        self.running    = False
        self.api_key    = os.getenv("GEMINI_API_KEY")
        if self.api_key and self.api_key != "your_gemini_api_key_here":
            genai.configure(api_key=self.api_key)
            self._ai_ready = True
        else:
            self._ai_ready = False
            print("[AgentManager] ⚠️  GEMINI_API_KEY eksik — placeholder moda geçildi.")

    # ── State restore ─────────────────────────────────────────────────────────
    async def restore_state(self):
        states = await database.get_agent_states(self.wallet)
        if states:
            self.agents = states
            self.mode   = states[0].get("mode", "WORK")
        else:
            for agent in self.agents:
                await database.save_agent_state(
                    self.wallet, agent["name"], agent["position"], self.mode
                )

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
            elif new_mode == "DEBATE":
                agent["position"] = POSITIONS["MEETING_ROOM"]
            elif new_mode == "IDLE":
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

        system_prompt = (
            f"{persona}\n\n"
            f"Şu an ekibin üzerinde çalıştığı konu: '{self.topic}'.\n"
            f"Ekip şu an '{mode_label}' modunda.\n"
            f"Sen ofiste diğer takım arkadaşlarınla doğal konuşuyorsun.\n"
            f"Cevabın başında isim veya ':' koyma. Çok resmi olmayan, gerçek ofis sohbeti gibi yaz."
        )

        model = genai.GenerativeModel(
            "gemini-2.0-flash",
            system_instruction=system_prompt,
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
            resp = await model.generate_content_async(
                context,
                generation_config=genai.types.GenerationConfig(
                    max_output_tokens=90,
                    temperature=0.9,
                ),
            )
            text = resp.text.strip().replace("\n", " ")
            # İsim prefix'ini temizle
            for prefix in (f"[{speaker_name}]:", f"{speaker_name}:", "[Sen]:", "Sen:"):
                if text.startswith(prefix):
                    text = text[len(prefix):].strip()
            return text
        except Exception as e:
            print(f"[Gemini] Hata ({speaker_name}): {e}")
            return random.choice([
                f"Bu meseleyi biraz daha düşünmem gerekiyor.",
                f"{self.topic} konusunda aklımda bir şeyler var ama tam oturmadı.",
                f"İlginç, bunu not alıyorum.",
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
                f"Ekibin projesi: '{self.topic}'.\n"
                f"Ekip şu an '{mode_labels.get(self.mode, self.mode)}' modunda.\n"
                f"Bir kullanıcı sana doğrudan soru sordu. Kişiliğine uygun, Türkçe, kısa ve net cevap ver (max 3 cümle).\n"
                f"Cevabın başına isim veya ':' ekleme."
            )

            history = await database.get_chat_history(self.wallet, limit=8)

            model = genai.GenerativeModel(
                "gemini-2.0-flash",
                system_instruction=system_prompt,
            )

            context = ""
            if history:
                context = "Önceki konuşmalar:\n"
                for h in history[-5:]:
                    who = "Kullanıcı" if h["role"] == "user" else h["agent_name"]
                    context += f"[{who}]: {h['content']}\n"
                context += "\n"

            prompt = f"{context}Kullanıcı şunu soruyor: \"{user_text}\"\n\nCevabın:"

            try:
                resp = await model.generate_content_async(
                    prompt,
                    generation_config=genai.types.GenerationConfig(
                        max_output_tokens=120,
                        temperature=0.8,
                    ),
                )
                reply = resp.text.strip().replace("\n", " ")
                for prefix in (f"[{agent_name}]:", f"{agent_name}:", "Cevap:"):
                    if reply.startswith(prefix):
                        reply = reply[len(prefix):].strip()
            except Exception as e:
                print(f"[Gemini] Kullanıcı mesajı hatası: {e}")
                reply = f"[Bir hata oluştu, lütfen tekrar dene]"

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
            # Bekleme süresi: 8-14 saniye arası (daha doğal ritim)
            await asyncio.sleep(8 + random.random() * 6)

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
        session = await database.get_session(wallet)
        if session:
            topic = session["topic"]
        elif not topic:
            topic = "Genel Geliştirme"
            await database.save_session(wallet, topic)

        mgr = AgentManager(wallet, topic)
        await mgr.restore_state()
        MANAGERS[wallet] = mgr
        mgr.start()
    return MANAGERS[wallet]
