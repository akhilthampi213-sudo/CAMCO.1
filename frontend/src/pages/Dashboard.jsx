import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { api, API } from "@/lib/api";
import Orb from "@/components/Orb";
import ClockWidget from "@/components/ClockWidget";
import InfoWidgets from "@/components/InfoWidgets";
import Conversation from "@/components/Conversation";
import InputBar from "@/components/InputBar";
import MemoryDrawer from "@/components/MemoryDrawer";
import TimetableDrawer from "@/components/TimetableDrawer";
import AnalyticsDrawer from "@/components/AnalyticsDrawer";
import { useVoice } from "@/hooks/useVoice";
import { useWakeAlarm } from "@/hooks/useWakeAlarm";
import { LogOut, Brain, CalendarClock, BarChart3 } from "lucide-react";
import { toast } from "sonner";

const CAMCO_BLOCK = /```camco\s*([\s\S]*?)```/i;
const CAMCO_CARD_BLOCK = /```camco_card\s*([\s\S]*?)```/i;

function parseAssistant(raw) {
  let text = raw;
  let actions = null;
  let card = null;
  const m1 = raw.match(CAMCO_BLOCK);
  if (m1) {
    try {
      const parsed = JSON.parse(m1[1].trim());
      actions = parsed.actions || null;
    } catch {}
    text = text.replace(m1[0], "").trim();
  }
  const m2 = raw.match(CAMCO_CARD_BLOCK);
  if (m2) {
    try {
      card = JSON.parse(m2[1].trim());
    } catch {}
    text = text.replace(m2[0], "").trim();
  }
  return { text, actions, card };
}

async function applyActions(actions) {
  if (!actions?.length) return;
  const map = {
    add_task: "/tasks",
    add_reminder: "/reminders",
    add_habit: "/habits",
    add_note: "/notes",
    add_memory: "/memory",
    add_slot: "/timetable",
    set_alarm: { path: "/settings", method: "put" },
  };
  await Promise.all(
    actions.map((a) => {
      const cfg = map[a.type];
      if (!cfg) return null;
      const { type, ...body } = a;
      if (typeof cfg === "string") return api.post(cfg, body).catch(() => null);
      return api[cfg.method](cfg.path, body).catch(() => null);
    })
  );
}

export default function Dashboard() {
  const { user, logout } = useAuth();
  const [messages, setMessages] = useState([]);
  const [streaming, setStreaming] = useState("");
  const [sending, setSending] = useState(false);
  const [orbState, setOrbState] = useState("idle");
  const [wakeWordOn, setWakeWordOn] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [timetableOpen, setTimetableOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [quickPrompt, setQuickPrompt] = useState("");

  const sessionId = useMemo(() => {
    const s = sessionStorage.getItem("camco_session");
    if (s) return s;
    const nid = crypto.randomUUID();
    sessionStorage.setItem("camco_session", nid);
    return nid;
  }, []);

  const sessionActiveRef = useRef(false); // wake word triggered active listen
  const inactivityTimerRef = useRef(null);
  const [conversationMode, setConversationMode] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const conversationModeRef = useRef(false);
  useEffect(() => { conversationModeRef.current = conversationMode; }, [conversationMode]);

  // Track online/offline
  useEffect(() => {
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  // Low battery alert (once per session at <20% not charging)
  const batteryAlertedRef = useRef(false);
  useEffect(() => {
    if (!navigator.getBattery) return;
    let bref;
    navigator.getBattery().then((b) => {
      bref = b;
      const check = () => {
        if (!b.charging && b.level < 0.2 && !batteryAlertedRef.current) {
          batteryAlertedRef.current = true;
          toast.warning("Battery below 20%", { description: "Might be time to plug in.", duration: 6000 });
        }
        if (b.charging || b.level >= 0.3) batteryAlertedRef.current = false;
      };
      check();
      b.addEventListener("levelchange", check);
      b.addEventListener("chargingchange", check);
    });
    return () => { try { bref?.removeEventListener?.("levelchange", () => {}); } catch {} };
  }, []);

  // ---- send message + stream ----
  const send = useCallback(async (text) => {
    if (!text?.trim() || sending) return;
    setSending(true);
    setOrbState("thinking");
    const userMsg = { id: crypto.randomUUID(), role: "user", content: text };
    setMessages((m) => [...m, userMsg]);
    setStreaming("");
    let full = "";
    try {
      const token = localStorage.getItem("camco_token");
      const res = await fetch(`${API}/chat/stream`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ session_id: sessionId, message: text }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n\n");
        buf = lines.pop() || "";
        for (const l of lines) {
          if (!l.startsWith("data:")) continue;
          try {
            const j = JSON.parse(l.slice(5).trim());
            if (j.delta) {
              full += j.delta;
              setStreaming(full);
            } else if (j.error) {
              toast.error("CAMCO ran into a problem");
            }
          } catch {}
        }
      }
      const parsed = parseAssistant(full);
      const asstMsg = {
        id: crypto.randomUUID(),
        role: "assistant",
        text: parsed.text || full,
        card: parsed.card,
        actions: parsed.actions,
      };
      setMessages((m) => [...m, asstMsg]);
      setStreaming("");

      // Apply actions
      if (parsed.actions) {
        await applyActions(parsed.actions);
        if (parsed.actions.some((a) => a.type === "set_alarm")) {
          try { await wakeAlarm.refresh(); } catch {}
          toast.success("Alarm set");
        }
      }

      // Speak reply
      if (parsed.text) {
        setOrbState("speaking");
        voice.speak(parsed.text);
        // Conversation Mode: keep the mic warm, auto-listen after speaking
        if (conversationModeRef.current) {
          const waitFor = Math.min(15000, Math.max(2500, parsed.text.length * 55));
          setTimeout(() => {
            if (!conversationModeRef.current) return;
            sessionActiveRef.current = true;
            try { voice.start(); voice.chime("on"); setOrbState("listening"); } catch {}
            clearTimeout(inactivityTimerRef.current);
            inactivityTimerRef.current = setTimeout(() => {
              sessionActiveRef.current = false;
              try { voice.stop(); } catch {}
              setOrbState("idle");
              toast("Conversation timed out", { duration: 2000 });
            }, 30000);
          }, waitFor);
        }
      } else {
        setOrbState("idle");
      }
    } catch (e) {
      console.error(e);
      setOrbState("error");
      toast.error("Couldn't reach CAMCO");
      setTimeout(() => setOrbState("idle"), 2000);
      setStreaming("");
    } finally {
      setSending(false);
    }
  }, [sending, sessionId]);

  // ---- voice ----
  const [interim, setInterim] = useState("");

  const handleFinal = useCallback(
    (text) => {
      const lower = text.toLowerCase().trim();
      // Confidence filter — ignore very short garbage utterances outside active session
      const wakeMatch = lower.match(/\b(hey|okay|ok|hi)\s+cam+co+\b|^cam+co+[,!.\s]/i);
      if (wakeWordOn && !sessionActiveRef.current) {
        if (wakeMatch && text.length < 200) {
          sessionActiveRef.current = true;
          setOrbState("listening");
          voice.chime("on");
          toast("Listening…", { duration: 1500 });
          const cleaned = text
            .replace(/\b(hey|okay|ok|hi)\s+cam+co+\b[,.! ]*/i, "")
            .replace(/^cam+co+[,!.\s]+/i, "")
            .trim();
          if (cleaned.length >= 2) send(cleaned);
          clearTimeout(inactivityTimerRef.current);
          inactivityTimerRef.current = setTimeout(() => {
            sessionActiveRef.current = false;
            setOrbState("idle");
          }, 20000);
        }
        return; // ignore all other speech during wake-detect mode
      }
      // active session — accept commands
      if (text.trim().length >= 2) {
        send(text.trim());
        clearTimeout(inactivityTimerRef.current);
        inactivityTimerRef.current = setTimeout(() => {
          sessionActiveRef.current = false;
          setOrbState("idle");
        }, 20000);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [send, wakeWordOn]
  );

  const voice = useVoice({
    onFinal: handleFinal,
    onInterim: (t) => setInterim(t),
  });

  const wakeAlarm = useWakeAlarm({ speak: voice.speak, userName: user?.name });

  // Toggle wake word — starts continuous listener
  const toggleWake = () => {
    if (!voice.supported) {
      toast.error("Voice not supported in this browser. Try Chrome.");
      return;
    }
    if (wakeWordOn) {
      voice.stop();
      setWakeWordOn(false);
      sessionActiveRef.current = false;
      setOrbState("idle");
    } else {
      voice.start();
      setWakeWordOn(true);
      toast.success('Say "Hey CAMCO" to activate');
    }
  };

  // Push-to-talk mic (orb tap): activation animation, chime, real-time transcription
  const micToggle = () => {
    if (!voice.supported) {
      toast.error("Voice not supported. Try Chrome.");
      return;
    }
    if (voice.listening) {
      voice.stop();
      setOrbState("idle");
    } else {
      sessionActiveRef.current = true;
      voice.chime("on");
      voice.start();
      setOrbState("listening");
      toast("Listening…", { duration: 1500 });
    }
  };

  // Reflect voice/online state into orb
  useEffect(() => {
    if (!isOnline) { setOrbState("error"); return; }
    if (sending) return;
    if (voice.speaking) setOrbState("speaking");
    else if (voice.listening && sessionActiveRef.current) setOrbState("listening");
    else if (!voice.listening && !voice.speaking) {
      setOrbState((s) => (s === "thinking" || s === "error" ? s : "idle"));
    }
  }, [voice.listening, voice.speaking, sending, isOnline]);

  // Warm up voices for TTS on some browsers
  useEffect(() => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = () => {};
      window.speechSynthesis.getVoices();
    }
  }, []);

  // First-login onboarding: auto-ask a few questions to build the profile.
  const onboardStartedRef = useRef(false);
  useEffect(() => {
    if (!user || user.onboarded || onboardStartedRef.current) return;
    onboardStartedRef.current = true;
    const t = setTimeout(() => {
      send(
        "This is my very first time using you. Please greet me warmly by name, then ask ONE friendly question at a time to learn about me — my role or year of study, my main goals right now, what time I usually wake up, and what motivates me. Store answers as memories as I reply."
      );
      api.post("/auth/onboard-complete").catch(() => {});
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  return (
    <div className="grain min-h-screen relative">
      <div className="absolute inset-0 bg-gradient-to-br from-[#00A3FF]/[0.04] via-transparent to-[#D500F9]/[0.04] pointer-events-none" />
      <div className="relative z-10 max-w-[1440px] mx-auto px-4 sm:px-8 py-6">
        {/* Top bar */}
        <header className="flex items-center justify-between mb-6" data-testid="topbar">
          <div className="flex items-center gap-3">
            <div className="scale-[0.35] -my-8 -mx-6">
              <Orb state={orbState} size={140} />
            </div>
            <div>
              <p className="font-heading text-xl tracking-tighter">CAMCO</p>
              <p className="text-[10px] uppercase tracking-[0.3em] font-mono text-[#8A8D98]">
                Cognitive Organizer · {orbState}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              data-testid="open-analytics"
              onClick={() => setAnalyticsOpen(true)}
              className="glass px-3 py-2 text-xs font-mono uppercase tracking-wider hover-lift flex items-center gap-2"
            >
              <BarChart3 size={14} strokeWidth={1.5} />
              Analytics
            </button>
            <button
              data-testid="open-timetable"
              onClick={() => setTimetableOpen(true)}
              className="glass px-3 py-2 text-xs font-mono uppercase tracking-wider hover-lift flex items-center gap-2"
            >
              <CalendarClock size={14} strokeWidth={1.5} />
              Timetable
            </button>
            <button
              data-testid="open-memory"
              onClick={() => setMemoryOpen(true)}
              className="glass px-3 py-2 text-xs font-mono uppercase tracking-wider hover-lift flex items-center gap-2"
            >
              <Brain size={14} strokeWidth={1.5} />
              Memory
            </button>
            <button
              data-testid="logout-btn"
              onClick={logout}
              className="glass px-3 py-2 text-xs font-mono uppercase tracking-wider hover-lift flex items-center gap-2"
            >
              <LogOut size={14} strokeWidth={1.5} />
              Logout
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN: Orb + Widgets */}
          <aside className="lg:col-span-4 space-y-6">
            <div className="glass-strong p-6 flex flex-col items-center">
              <div className="float">
                <Orb state={orbState} size={220} onClick={micToggle} />
              </div>
              <p className="mt-4 text-xs uppercase tracking-[0.3em] font-mono text-[#8A8D98]">
                {!isOnline && "Offline — reconnect to chat"}
                {isOnline && orbState === "idle" && "Tap orb or say Hey CAMCO"}
                {isOnline && orbState === "listening" && "Listening…"}
                {isOnline && orbState === "thinking" && "Thinking…"}
                {isOnline && orbState === "speaking" && "Speaking…"}
                {isOnline && orbState === "error" && "Something went wrong"}
              </p>
              {interim && (
                <p className="mt-2 text-sm text-[#00E676] max-w-xs text-center truncate">"{interim}"</p>
              )}
            </div>
            <ClockWidget name={user?.name} />
            <InfoWidgets />
          </aside>

          {/* RIGHT COLUMN: Conversation */}
          <main className="lg:col-span-8 flex flex-col glass-strong p-6 min-h-[70vh] max-h-[calc(100vh-140px)]">
            <Conversation messages={messages} streaming={streaming} />
            <div className="pt-4">
              <InputBar
                onSend={send}
                onMicToggle={micToggle}
                listening={voice.listening}
                wakeWordOn={wakeWordOn}
                onToggleWakeWord={toggleWake}
                conversationMode={conversationMode}
                onToggleConversation={() => {
                  const nv = !conversationMode;
                  setConversationMode(nv);
                  toast(nv ? "Conversation Mode ON" : "Conversation Mode OFF", { duration: 1500 });
                  if (nv && !voice.listening) {
                    sessionActiveRef.current = true;
                    try { voice.start(); voice.chime("on"); setOrbState("listening"); } catch {}
                  } else if (!nv) {
                    sessionActiveRef.current = false;
                    try { voice.stop(); } catch {}
                    setOrbState("idle");
                  }
                }}
                disabled={sending}
                quickPrompt={quickPrompt}
              />
            </div>
          </main>
        </div>
      </div>

      <AnalyticsDrawer open={analyticsOpen} onClose={() => setAnalyticsOpen(false)} />
      <MemoryDrawer open={memoryOpen} onClose={() => setMemoryOpen(false)} />
      <TimetableDrawer
        open={timetableOpen}
        onClose={() => setTimetableOpen(false)}
        onSettingsSaved={() => wakeAlarm.refresh()}
        onTestAlarm={() => wakeAlarm.testFire()}
      />
    </div>
  );
}
