import { useEffect, useRef, useState, useCallback } from "react";

/**
 * useVoice — Web Speech API wrapper.
 * Supports: continuous recognition, TTS with cancel, "listening" state,
 * activation chime, and mode-switching (wake-detect vs command).
 */
export function useVoice({ onFinal, onInterim, lang = "en-US" } = {}) {
  const recRef = useRef(null);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [supported, setSupported] = useState(true);
  const wantOnRef = useRef(false);
  const errCountRef = useRef(0);

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setSupported(false);
      return;
    }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = lang;
    rec.onresult = (e) => {
      let interim = "";
      let final = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const t = e.results[i][0].transcript;
        if (e.results[i].isFinal) final += t;
        else interim += t;
      }
      if (interim && onInterim) onInterim(interim);
      if (final && onFinal) onFinal(final.trim());
    };
    rec.onerror = (e) => {
      // "no-speech", "aborted", "audio-capture", "not-allowed"
      if (e.error === "not-allowed") {
        wantOnRef.current = false;
        setSupported(false);
      }
      errCountRef.current += 1;
    };
    rec.onend = () => {
      setListening(false);
      // auto-restart if user wants it on (with backoff on repeated errors)
      if (wantOnRef.current) {
        const delay = Math.min(2000, 200 * (errCountRef.current || 1));
        setTimeout(() => {
          if (!wantOnRef.current) return;
          try { rec.start(); setListening(true); errCountRef.current = 0; } catch {}
        }, delay);
      }
    };
    recRef.current = rec;
    return () => {
      try { rec.stop(); } catch {}
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const start = () => {
    if (!recRef.current) return;
    wantOnRef.current = true;
    try {
      recRef.current.start();
      setListening(true);
    } catch {}
  };
  const stop = () => {
    wantOnRef.current = false;
    try { recRef.current?.stop(); } catch {}
    setListening(false);
  };

  const speak = (text, opts = {}) => {
    if (!("speechSynthesis" in window) || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    // Calm, soothing default: slightly slower, softer pitch.
    u.rate = opts.rate ?? 0.94;
    u.pitch = opts.pitch ?? 0.92;
    u.volume = opts.volume ?? 0.95;
    u.lang = lang;
    // Prefer warm, natural voices in order of niceness.
    const voices = window.speechSynthesis.getVoices();
    const prefer = [
      /Samantha/i, /Serena/i, /Fiona/i, /Karen/i, /Moira/i,
      /Google UK English Female/i, /Google US English/i,
      /Microsoft Aria/i, /Microsoft Jenny/i, /Microsoft Libby/i,
      /Daniel/i,
    ];
    let chosen = null;
    for (const rx of prefer) {
      chosen = voices.find((v) => rx.test(v.name));
      if (chosen) break;
    }
    if (!chosen) chosen = voices.find((v) => v.lang?.startsWith("en"));
    if (chosen) u.voice = chosen;
    u.onstart = () => setSpeaking(true);
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(u);
  };

  const stopSpeaking = () => {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    }
  };

  // Short, pleasant activation chime (ascending two-tone).
  const chime = useCallback((kind = "on") => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      const notes = kind === "on" ? [880, 1320] : [1320, 660];
      notes.forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = f;
        o.connect(g); g.connect(ctx.destination);
        const t0 = ctx.currentTime + i * 0.09;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.28, t0 + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.28);
        o.start(t0); o.stop(t0 + 0.3);
      });
    } catch {}
  }, []);

  return { listening, speaking, supported, start, stop, speak, stopSpeaking, chime };
}
