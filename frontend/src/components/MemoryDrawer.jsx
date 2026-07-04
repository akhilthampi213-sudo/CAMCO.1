import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2, Brain } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

export default function MemoryDrawer({ open, onClose }) {
  const [items, setItems] = useState([]);
  const [key, setKey] = useState("");
  const [value, setValue] = useState("");

  const load = async () => {
    try {
      const { data } = await api.get("/memory");
      setItems(data);
    } catch {}
  };

  useEffect(() => {
    if (open) load();
  }, [open]);

  const add = async (e) => {
    e.preventDefault();
    if (!key.trim() || !value.trim()) return;
    await api.post("/memory", { key, value, category: "general" });
    setKey(""); setValue("");
    toast.success("Memory saved");
    load();
  };
  const del = async (id) => {
    await api.delete(`/memory/${id}`);
    load();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-40"
            onClick={onClose}
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30 }}
            className="fixed top-0 right-0 h-full w-full max-w-md z-50 glass-strong p-6 overflow-y-auto"
            data-testid="memory-drawer"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Brain size={20} strokeWidth={1.5} className="text-[#00A3FF]" />
                <h2 className="font-heading text-2xl font-light">Memories</h2>
              </div>
              <button data-testid="memory-close" onClick={onClose} className="p-2 rounded-lg hover:bg-white/5">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={add} className="space-y-3 mb-6">
              <input
                data-testid="memory-key"
                placeholder="Key (e.g. Favorite food)"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 outline-none focus:border-[#00A3FF]/60"
              />
              <input
                data-testid="memory-value"
                placeholder="Value"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-4 py-2.5 outline-none focus:border-[#00A3FF]/60"
              />
              <button
                data-testid="memory-add"
                type="submit"
                className="w-full py-2.5 rounded-lg bg-white text-black font-medium hover:bg-white/90 transition"
              >
                Remember this
              </button>
            </form>

            <div className="space-y-2">
              {items.length === 0 && (
                <p className="text-sm text-[#8A8D98]">Nothing stored yet. CAMCO will remember things as you chat.</p>
              )}
              {items.map((m) => (
                <div key={m.id} className="glass p-3 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs uppercase tracking-wider font-mono text-[#00A3FF]">{m.category}</p>
                    <p className="text-sm font-medium truncate">{m.key}</p>
                    <p className="text-sm text-[#8A8D98] break-words">{m.value}</p>
                  </div>
                  <button onClick={() => del(m.id)} className="p-1.5 text-[#8A8D98] hover:text-[#FF1744]">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
