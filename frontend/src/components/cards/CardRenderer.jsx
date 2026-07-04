import { motion } from "framer-motion";
import { CheckCircle2, Bell, Repeat, StickyNote, Brain, ListChecks, LineChart, Calendar, CalendarClock } from "lucide-react";
import QuizCard from "@/components/cards/QuizCard";

const ICONS = {
  timetable: Calendar,
  study_plan: Brain,
  workout: Repeat,
  checklist: ListChecks,
  summary: StickyNote,
  chart: LineChart,
};

export default function CardRenderer({ card }) {
  if (!card) return null;
  if (card.card === "quiz") return <QuizCard card={card} />;
  const Icon = ICONS[card.card] || StickyNote;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="glass p-5 my-3 border-l-2"
      style={{ borderLeftColor: "#00A3FF" }}
      data-testid="ai-card"
    >
      <div className="flex items-center gap-2 mb-3">
        <Icon size={16} strokeWidth={1.5} className="text-[#00A3FF]" />
        <p className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98]">
          {card.card?.replace("_", " ")}
        </p>
      </div>
      {card.title && <h3 className="font-heading text-xl font-medium mb-3">{card.title}</h3>}
      {Array.isArray(card.items) && card.items.length > 0 && (
        <ul className="space-y-2">
          {card.items.map((it, i) => (
            <li key={i} className="flex items-start gap-3 text-sm">
              {it.time && (
                <span className="font-mono text-xs text-[#00A3FF] mt-0.5 min-w-[52px]">
                  {it.time}
                </span>
              )}
              <CheckCircle2
                size={14}
                strokeWidth={1.5}
                className="text-[#8A8D98] mt-0.5 shrink-0"
              />
              <span>{it.text}</span>
            </li>
          ))}
        </ul>
      )}
      {card.notes && (
        <p className="text-xs text-[#8A8D98] mt-3 border-t border-white/5 pt-3">{card.notes}</p>
      )}
    </motion.div>
  );
}

export function ActionSummary({ actions }) {
  if (!actions?.length) return null;
  const groups = actions.reduce((acc, a) => {
    acc[a.type] = (acc[a.type] || 0) + 1;
    return acc;
  }, {});
  const labels = {
    add_task: ["Task", ListChecks],
    add_reminder: ["Reminder", Bell],
    add_habit: ["Habit", Repeat],
    add_note: ["Note", StickyNote],
    add_memory: ["Memory", Brain],
    add_slot: ["Timetable slot", CalendarClock],
  };
  return (
    <div className="flex flex-wrap gap-2 mt-2" data-testid="action-summary">
      {Object.entries(groups).map(([k, v]) => {
        const [label, Ico] = labels[k] || [k, StickyNote];
        return (
          <span
            key={k}
            className="glass px-3 py-1.5 text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
            style={{ borderColor: "rgba(0,230,118,0.3)" }}
          >
            <Ico size={12} strokeWidth={1.5} className="text-[#00E676]" />
            {v} {label}
            {v > 1 ? "s" : ""} added
          </span>
        );
      })}
    </div>
  );
}
