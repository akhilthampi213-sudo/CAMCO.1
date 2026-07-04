import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, BarChart3, Flame, Trophy, MessageSquare } from "lucide-react";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { api } from "@/lib/api";

export default function AnalyticsDrawer({ open, onClose }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    if (!open) return;
    api.get("/analytics/weekly").then((r) => setData(r.data)).catch(() => {});
  }, [open]);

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
            className="fixed top-0 right-0 h-full w-full max-w-xl z-50 glass-strong p-6 overflow-y-auto"
            data-testid="analytics-drawer"
          >
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <BarChart3 size={20} strokeWidth={1.5} className="text-[#00A3FF]" />
                <h2 className="font-heading text-2xl font-light">Weekly Analytics</h2>
              </div>
              <button data-testid="analytics-close" onClick={onClose} className="p-2 rounded-lg hover:bg-white/5">
                <X size={18} />
              </button>
            </div>

            {!data && <p className="text-sm text-[#8A8D98]">Loading…</p>}

            {data && (
              <div className="space-y-6">
                {/* Top stats */}
                <div className="grid grid-cols-3 gap-3">
                  <Stat icon={Flame} color="#FFC400" label="Best streak"
                    value={Math.max(0, ...data.habits.map((h) => h.streak))} />
                  <Stat icon={Trophy} color="#00E676" label="Quizzes 7d" value={data.quiz_scores.length} />
                  <Stat icon={MessageSquare} color="#00A3FF" label="Chats 7d" value={data.messages_last_7d} />
                </div>

                {/* Habit adherence chart */}
                <section className="glass p-4">
                  <p className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98] mb-3">
                    Habit adherence · last 7 days
                  </p>
                  <div style={{ width: "100%", height: 180 }}>
                    <ResponsiveContainer>
                      <BarChart data={data.habit_days}>
                        <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                        <XAxis dataKey="day" tick={{ fill: "#8A8D98", fontSize: 11 }} />
                        <YAxis tick={{ fill: "#8A8D98", fontSize: 11 }} allowDecimals={false} />
                        <Tooltip
                          contentStyle={{ background: "#0A0B10", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }}
                          labelStyle={{ color: "#F8F9FA" }}
                        />
                        <Bar dataKey="habits_done" fill="#00E676" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                {/* Quiz scores */}
                <section className="glass p-4">
                  <p className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98] mb-3">
                    Quiz scores %
                  </p>
                  {data.quiz_scores.length === 0 ? (
                    <p className="text-sm text-[#8A8D98]">Take a quiz to see your progress here.</p>
                  ) : (
                    <div style={{ width: "100%", height: 180 }}>
                      <ResponsiveContainer>
                        <LineChart data={data.quiz_scores.map((s, i) => ({ x: i + 1, pct: s.pct, subject: s.subject }))}>
                          <CartesianGrid stroke="rgba(255,255,255,0.05)" />
                          <XAxis dataKey="x" tick={{ fill: "#8A8D98", fontSize: 11 }} />
                          <YAxis domain={[0, 100]} tick={{ fill: "#8A8D98", fontSize: 11 }} />
                          <Tooltip
                            contentStyle={{ background: "#0A0B10", border: "1px solid rgba(255,255,255,0.1)", borderRadius: 8 }}
                          />
                          <Line type="monotone" dataKey="pct" stroke="#D500F9" strokeWidth={2} dot={{ r: 4, fill: "#D500F9" }} />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </section>

                {/* Habit streaks list */}
                {data.habits.length > 0 && (
                  <section className="glass p-4">
                    <p className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98] mb-3">
                      Streaks
                    </p>
                    <ul className="space-y-2">
                      {data.habits.map((h, i) => (
                        <li key={i} className="flex items-center justify-between text-sm">
                          <span>{h.name}</span>
                          <span className="font-mono text-[#FFC400] flex items-center gap-1">
                            <Flame size={12} /> {h.streak}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}

function Stat({ icon: Icon, color, label, value }) {
  return (
    <div className="glass p-3">
      <div className="flex items-center gap-1.5 text-[#8A8D98] mb-1">
        <Icon size={14} strokeWidth={1.5} style={{ color }} />
        <span className="text-[10px] uppercase tracking-[0.2em] font-mono">{label}</span>
      </div>
      <p className="font-mono text-2xl">{value}</p>
    </div>
  );
}
