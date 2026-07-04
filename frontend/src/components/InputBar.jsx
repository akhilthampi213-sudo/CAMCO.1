import { useEffect, useRef, useState } from "react";
import { Mic, Send, MicOff, Sparkles, Brain, Repeat, ListChecks } from "lucide-react";
import { motion } from "framer-motion";

export default function InputBar({
  onSend,
  onMicToggle,
  listening,
  wakeWordOn,
  onToggleWakeWord,
  conversationMode,
  onToggleConversation,
  disabled,
  quickPrompt,
}) {
  const [text, setText] = useState("");
  const inputRef = useRef(null);

  useEffect(() => {
    if (quickPrompt) {
      setText(quickPrompt);
      inputRef.current?.focus();
    }
  }, [quickPrompt]);

  const submit = (e) => {
    e?.preventDefault();
    const v = text.trim();
    if (!v || disabled) return;
    onSend(v);
    setText("");
  };

  const quicks = [
    { label: "Plan my day", prompt: "Plan my day for today with a smart schedule.", Ico: Sparkles },
    { label: "Build timetable", prompt: "Build me a weekly student timetable for exam prep. Use add_slot actions.", Ico: ListChecks },
    { label: "Quiz me", prompt: "Quick 3-question quiz on the last subject I studied.", Ico: Brain },
    { label: "New habit", prompt: "Help me start a new habit — ", Ico: Repeat },
  ];

  return (
    <div className="w-full" data-testid="input-bar-wrap">
      <div className="flex flex-wrap gap-2 mb-3">
        {quicks.map((q) => (
          <button
            key={q.label}
            data-testid={`quick-${q.label.toLowerCase().replace(/\s/g, "-")}`}
            onClick={() => {
              setText(q.prompt);
              inputRef.current?.focus();
            }}
            className="glass px-3 py-1.5 text-xs font-mono uppercase tracking-wider hover-lift flex items-center gap-1.5"
          >
            <q.Ico size={12} strokeWidth={1.5} />
            {q.label}
          </button>
        ))}
        <button
          data-testid="wake-word-toggle"
          onClick={onToggleWakeWord}
          className="glass px-3 py-1.5 text-xs font-mono uppercase tracking-wider hover-lift flex items-center gap-1.5"
          style={{ borderColor: wakeWordOn ? "rgba(0,230,118,0.4)" : undefined }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: wakeWordOn ? "#00E676" : "#525560" }}
          />
          Hey CAMCO {wakeWordOn ? "ON" : "OFF"}
        </button>
        <button
          data-testid="conversation-toggle"
          onClick={onToggleConversation}
          className="glass px-3 py-1.5 text-xs font-mono uppercase tracking-wider hover-lift flex items-center gap-1.5"
          style={{ borderColor: conversationMode ? "rgba(0,163,255,0.4)" : undefined }}
        >
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ background: conversationMode ? "#00A3FF" : "#525560" }}
          />
          Convo {conversationMode ? "ON" : "OFF"}
        </button>
      </div>

      <form
        onSubmit={submit}
        className="glass-strong flex items-center gap-2 p-2 pl-5"
        data-testid="input-bar"
      >
        <input
          ref={inputRef}
          data-testid="chat-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Message CAMCO…"
          className="flex-1 bg-transparent outline-none text-base py-2 placeholder:text-[#525560]"
          disabled={disabled}
        />
        <motion.button
          type="button"
          data-testid="mic-button"
          onClick={onMicToggle}
          whileTap={{ scale: 0.94 }}
          className="p-3 rounded-xl transition"
          style={{
            background: listening ? "rgba(0,230,118,0.15)" : "rgba(255,255,255,0.04)",
            border: `1px solid ${listening ? "#00E676aa" : "rgba(255,255,255,0.1)"}`,
          }}
        >
          {listening ? (
            <Mic size={18} strokeWidth={1.5} className="text-[#00E676]" />
          ) : (
            <MicOff size={18} strokeWidth={1.5} className="text-[#8A8D98]" />
          )}
        </motion.button>
        <motion.button
          type="submit"
          data-testid="send-button"
          whileTap={{ scale: 0.94 }}
          disabled={disabled || !text.trim()}
          className="p-3 rounded-xl bg-white text-black disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Send size={18} strokeWidth={1.75} />
        </motion.button>
      </form>
    </div>
  );
}
