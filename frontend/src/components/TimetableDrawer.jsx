import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Trash2, CalendarClock, Plus, Sun, Bell, TestTube } from "lucide-react";
import { api } from "@/lib/api";
import { toast } from "sonner";

const DAYS = ["all","mon","tue","wed","thu","fri","sat","sun"];
const DAY_LABEL = { all:"Every day", mon:"Mon", tue:"Tue", wed:"Wed", thu:"Thu", fri:"Fri", sat:"Sat", sun:"Sun" };

export default function TimetableDrawer({ open, onClose, onSettingsSaved, onTestAlarm }) {
  const [slots, setSlots] = useState([]);
  const [settings, setSettings] = useState({ wake_time: "07:00", wake_enabled: false, wake_days: ["mon","tue","wed","thu","fri"], wake_message: "" });
  const [form, setForm] = useState({ day: "mon", start: "09:00", end: "10:00", subject: "", notes: "" });

  const load = async () => {
    try {
      const [t, s] = await Promise.all([api.get("/timetable"), api.get("/settings")]);
      setSlots(t.data);
      setSettings((prev) => ({ ...prev, ...s.data }));
    } catch {}
  };

  useEffect(() => { if (open) load(); }, [open]);

  const addSlot = async (e) => {
    e.preventDefault();
    if (!form.subject.trim()) return;
    await api.post("/timetable", form);
    setForm({ ...form, subject: "", notes: "" });
    toast.success("Slot added");
    load();
  };
  const delSlot = async (id) => { await api.delete(`/timetable/${id}`); load(); };

  const toggleDay = (d) => {
    setSettings((s) => ({
      ...s,
      wake_days: s.wake_days.includes(d)
        ? s.wake_days.filter((x) => x !== d)
        : [...s.wake_days, d],
    }));
  };

  const saveSettings = async () => {
    await api.put("/settings", settings);
    toast.success("Wake-up alarm saved");
    onSettingsSaved?.();
  };

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/60 z-40" onClick={onClose}
          />
          <motion.aside
            initial={{ x: "100%" }} animate={{ x: 0 }} exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30 }}
            className="fixed top-0 right-0 h-full w-full max-w-lg z-50 glass-strong p-6 overflow-y-auto"
            data-testid="timetable-drawer"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <CalendarClock size={20} strokeWidth={1.5} className="text-[#00A3FF]" />
                <h2 className="font-heading text-2xl font-light">Timetable & Wake-up</h2>
              </div>
              <button data-testid="timetable-close" onClick={onClose} className="p-2 rounded-lg hover:bg-white/5">
                <X size={18} />
              </button>
            </div>

            {/* Wake up alarm */}
            <section className="glass p-4 mb-6">
              <div className="flex items-center gap-2 mb-3">
                <Sun size={16} strokeWidth={1.5} className="text-[#FFC400]" />
                <p className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98]">Wake-up Call</p>
              </div>
              <div className="flex items-center gap-3 mb-3">
                <input
                  data-testid="wake-time"
                  type="time"
                  value={settings.wake_time}
                  onChange={(e) => setSettings({ ...settings, wake_time: e.target.value })}
                  className="bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 font-mono outline-none"
                />
                <label className="flex items-center gap-2 text-sm cursor-pointer">
                  <input
                    data-testid="wake-enabled"
                    type="checkbox"
                    checked={settings.wake_enabled}
                    onChange={(e) => setSettings({ ...settings, wake_enabled: e.target.checked })}
                    className="w-4 h-4 accent-[#00E676]"
                  />
                  Enabled
                </label>
              </div>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {["mon","tue","wed","thu","fri","sat","sun"].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => toggleDay(d)}
                    className="px-2.5 py-1 text-xs font-mono uppercase rounded-md border transition"
                    style={{
                      background: settings.wake_days.includes(d) ? "rgba(0,230,118,0.15)" : "rgba(255,255,255,0.03)",
                      borderColor: settings.wake_days.includes(d) ? "#00E676aa" : "rgba(255,255,255,0.1)",
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <input
                data-testid="wake-message"
                placeholder="Custom wake message (optional)"
                value={settings.wake_message || ""}
                onChange={(e) => setSettings({ ...settings, wake_message: e.target.value })}
                className="w-full bg-white/[0.03] border border-white/10 rounded-lg px-3 py-2 text-sm outline-none mb-3"
              />
              <div className="flex gap-2">
                <button
                  data-testid="wake-save"
                  onClick={saveSettings}
                  className="flex-1 py-2 rounded-lg bg-white text-black text-sm font-medium hover:bg-white/90"
                >
                  <Bell size={14} strokeWidth={1.75} className="inline mr-1.5 -mt-0.5" />
                  Save alarm
                </button>
                <button
                  data-testid="wake-test"
                  onClick={onTestAlarm}
                  className="px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-sm hover-lift"
                  title="Trigger a test alarm now"
                >
                  <TestTube size={14} strokeWidth={1.75} />
                </button>
              </div>
            </section>

            {/* Timetable */}
            <section>
              <p className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98] mb-3">Class Schedule</p>
              <form onSubmit={addSlot} className="glass p-3 space-y-2 mb-4">
                <div className="grid grid-cols-4 gap-2">
                  <select
                    data-testid="slot-day"
                    value={form.day}
                    onChange={(e) => setForm({ ...form, day: e.target.value })}
                    className="bg-white/[0.03] border border-white/10 rounded-md px-2 py-1.5 text-sm outline-none"
                  >
                    {DAYS.map((d) => <option key={d} value={d}>{DAY_LABEL[d]}</option>)}
                  </select>
                  <input
                    data-testid="slot-start"
                    type="time" value={form.start}
                    onChange={(e) => setForm({ ...form, start: e.target.value })}
                    className="bg-white/[0.03] border border-white/10 rounded-md px-2 py-1.5 text-sm font-mono outline-none"
                  />
                  <input
                    data-testid="slot-end"
                    type="time" value={form.end}
                    onChange={(e) => setForm({ ...form, end: e.target.value })}
                    className="bg-white/[0.03] border border-white/10 rounded-md px-2 py-1.5 text-sm font-mono outline-none"
                  />
                  <button
                    data-testid="slot-add"
                    type="submit"
                    className="rounded-md bg-white text-black text-sm font-medium hover:bg-white/90 flex items-center justify-center"
                  >
                    <Plus size={14} strokeWidth={2} />
                  </button>
                </div>
                <input
                  data-testid="slot-subject"
                  placeholder="Subject (e.g. Physics)"
                  value={form.subject}
                  onChange={(e) => setForm({ ...form, subject: e.target.value })}
                  className="w-full bg-white/[0.03] border border-white/10 rounded-md px-3 py-1.5 text-sm outline-none"
                  required
                />
              </form>

              <div className="space-y-2">
                {slots.length === 0 && (
                  <p className="text-sm text-[#8A8D98]">No slots yet. Ask CAMCO: "Build me a study timetable for exam week."</p>
                )}
                {slots.map((s) => (
                  <div key={s.id} className="glass p-3 flex items-center justify-between">
                    <div className="min-w-0">
                      <p className="text-xs uppercase tracking-wider font-mono text-[#00A3FF]">
                        {DAY_LABEL[s.day] || s.day} · {s.start}–{s.end}
                      </p>
                      <p className="text-sm truncate">{s.subject}</p>
                      {s.notes && <p className="text-xs text-[#8A8D98] truncate">{s.notes}</p>}
                    </div>
                    <button onClick={() => delSlot(s.id)} className="p-1.5 text-[#8A8D98] hover:text-[#FF1744]">
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
