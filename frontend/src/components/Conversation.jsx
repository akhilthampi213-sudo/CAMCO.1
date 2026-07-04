import { motion, AnimatePresence } from "framer-motion";
import CardRenderer, { ActionSummary } from "@/components/cards/CardRenderer";

export default function Conversation({ messages, streaming }) {
  return (
    <div className="flex-1 overflow-y-auto px-2 py-4 space-y-6" data-testid="conversation">
      {messages.length === 0 && !streaming && (
        <div className="text-center text-[#525560] mt-24">
          <p className="text-xs uppercase tracking-[0.3em] font-mono">CAMCO is ready</p>
          <p className="text-sm mt-3 text-[#8A8D98]">
            Say <span className="text-[#00A3FF]">"Hey CAMCO"</span> or start typing below.
          </p>
        </div>
      )}
      <AnimatePresence initial={false}>
        {messages.map((m, i) => (
          <motion.div
            key={m.id || i}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
            data-testid={`msg-${m.role}`}
          >
            {m.role === "user" ? (
              <div className="flex justify-end">
                <div className="glass px-5 py-3 max-w-3xl text-sm">
                  {m.content}
                </div>
              </div>
            ) : (
              <div className="max-w-3xl">
                <p className="text-xs uppercase tracking-[0.3em] font-mono text-[#8A8D98] mb-2">
                  CAMCO
                </p>
                <div className="text-base leading-relaxed whitespace-pre-wrap">
                  {m.text}
                </div>
                {m.card && <CardRenderer card={m.card} />}
                {m.actions?.length > 0 && <ActionSummary actions={m.actions} />}
              </div>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
      {streaming && (
        <div className="max-w-3xl" data-testid="msg-streaming">
          <p className="text-xs uppercase tracking-[0.3em] font-mono text-[#D500F9] mb-2">
            CAMCO · thinking
          </p>
          <div className="text-base leading-relaxed whitespace-pre-wrap">
            {streaming}
            <span className="inline-block w-1.5 h-4 bg-[#D500F9] ml-1 animate-pulse align-middle" />
          </div>
        </div>
      )}
    </div>
  );
}
