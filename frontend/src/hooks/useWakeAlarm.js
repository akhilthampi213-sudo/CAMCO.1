import { useEffect, useRef } from "react";
import { api } from "@/lib/api";
import { toast } from "sonner";

const DAY_KEYS = ["sun","mon","tue","wed","thu","fri","sat"];

/**
 * Wake-up alarm hook.
 * - Reads /api/settings for wake_time (HH:MM), wake_enabled, wake_days.
 * - Sets an interval that fires when local time matches wake_time on an enabled day (once per day).
 * - Triggers browser Notification, plays a chime, and speaks a greeting via TTS.
 */
export function useWakeAlarm({ speak, userName }) {
  const settingsRef = useRef(null);
  const firedTodayRef = useRef(null); // "YYYY-MM-DD"
  const stopBeepRef = useRef(null);

  const loadSettings = async () => {
    try {
      const { data } = await api.get("/settings");
      settingsRef.current = data;
    } catch {}
  };

  useEffect(() => {
    loadSettings();
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(() => {});
    }
    // Listen for service-worker notification actions
    const onMsg = (event) => {
      const data = event.data || {};
      if (data.type === "ALARM_STOP") {
        stopBeepRef.current?.();
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
      } else if (data.type === "ALARM_SNOOZE") {
        stopBeepRef.current?.();
        if ("speechSynthesis" in window) window.speechSynthesis.cancel();
        firedTodayRef.current = null;
        const snoozeAt = new Date(Date.now() + 5 * 60 * 1000).toTimeString().slice(0, 5);
        if (settingsRef.current) settingsRef.current.wake_time = snoozeAt;
        toast(`Snoozed → ${snoozeAt}`, { duration: 3000 });
      }
    };
    navigator.serviceWorker?.addEventListener?.("message", onMsg);
    return () => navigator.serviceWorker?.removeEventListener?.("message", onMsg);
  }, []);

  useEffect(() => {
    const tick = () => {
      const s = settingsRef.current;
      if (!s || !s.wake_enabled || !s.wake_time) return;
      const now = new Date();
      const hm = now.toTimeString().slice(0, 5); // "HH:MM"
      const day = DAY_KEYS[now.getDay()];
      const days = s.wake_days || [];
      if (!days.includes(day)) return;
      const today = now.toISOString().slice(0, 10);
      if (firedTodayRef.current === today) return;
      if (hm === s.wake_time) {
        firedTodayRef.current = today;
        fire(s);
      }
    };
    const iv = setInterval(tick, 15 * 1000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fire = (s) => {
    const greeting = pickGreeting(userName);
    const msg = s.wake_message?.trim() || greeting;

    // Chime (2-tone repeating for a few seconds)
    let ctx = null;
    const beep = () => {
      try {
        if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
        [880, 1320].forEach((f, i) => {
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = "sine";
          o.frequency.value = f;
          o.connect(g); g.connect(ctx.destination);
          const t0 = ctx.currentTime + i * 0.12;
          g.gain.setValueAtTime(0.0001, t0);
          g.gain.exponentialRampToValueAtTime(0.4, t0 + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
          o.start(t0); o.stop(t0 + 0.45);
        });
      } catch {}
    };
    beep();
    const beepIv = setInterval(beep, 1200);
    const stopBeep = () => { clearInterval(beepIv); try { ctx?.close(); } catch {} };
    stopBeepRef.current = stopBeep;

    // Persistent service-worker notification with Snooze/Stop actions
    if (navigator.serviceWorker?.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SHOW_ALARM",
        title: "CAMCO — Wake up ☀️",
        body: msg,
        tag: "camco-wake",
      });
    } else if ("Notification" in window && Notification.permission === "granted") {
      try { new Notification("CAMCO — Wake up ☀️", { body: msg }); } catch {}
    }

    // Interactive toast with Snooze & Stop
    toast.success("☀️ CAMCO wake-up call", {
      description: msg,
      duration: 60000,
      action: {
        label: "Stop",
        onClick: () => { stopBeep(); if ("speechSynthesis" in window) window.speechSynthesis.cancel(); },
      },
      cancel: {
        label: "Snooze 5m",
        onClick: () => {
          stopBeep();
          if ("speechSynthesis" in window) window.speechSynthesis.cancel();
          firedTodayRef.current = null;
          const snoozeAt = new Date(Date.now() + 5 * 60 * 1000).toTimeString().slice(0, 5);
          settingsRef.current = { ...settingsRef.current, wake_time: snoozeAt };
          toast(`Snoozed → ${snoozeAt}`, { duration: 3000 });
        },
      },
    });

    if (speak) speak(msg);

    // Auto-stop the chime once the greeting has finished speaking (or 12s max)
    const hardStop = setTimeout(stopBeep, 12000);
    const onEnd = () => { stopBeep(); clearTimeout(hardStop); };
    if ("speechSynthesis" in window) {
      const check = setInterval(() => {
        if (!window.speechSynthesis.speaking) { onEnd(); clearInterval(check); }
      }, 500);
      setTimeout(() => clearInterval(check), 15000);
    }
  };

  const refresh = loadSettings;
  const testFire = () => {
    if (!settingsRef.current) return;
    fire(settingsRef.current);
  };

  return { refresh, testFire };
}

function pickGreeting(name) {
  const n = name ? `, ${name}` : "";
  const lines = [
    `Good morning${n}. The world is waiting, and coffee is optional but recommended.`,
    `Rise and shine${n}. Your future self is watching — let's make them proud.`,
    `Up you get${n}. The bed is a trap, we've discussed this.`,
    `Morning${n}. New day, same brilliant you.`,
    `Time to wake${n}. I've already been up — no I haven't, I don't sleep.`,
  ];
  return lines[Math.floor(Math.random() * lines.length)];
}
