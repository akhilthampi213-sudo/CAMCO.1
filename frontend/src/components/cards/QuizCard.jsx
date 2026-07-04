import { useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, XCircle, Trophy, BrainCog } from "lucide-react";
import { api } from "@/lib/api";

export default function QuizCard({ card }) {
  const questions = card.questions || [];
  const [idx, setIdx] = useState(0);
  const [picks, setPicks] = useState({}); // {qIdx: optionIdx}
  const [done, setDone] = useState(false);
  const [saved, setSaved] = useState(false);

  const q = questions[idx];
  const chosen = picks[idx];
  const score = questions.reduce((n, qq, i) => n + (picks[i] === qq.answer ? 1 : 0), 0);

  if (!q) {
    return (
      <div className="glass p-5 my-3 border-l-2" style={{ borderLeftColor: "#D500F9" }} data-testid="quiz-card-empty">
        <p className="text-sm text-[#8A8D98]">Quiz couldn't be generated. Try a different subject.</p>
      </div>
    );
  }

  const pick = (opt) => {
    if (chosen != null) return;
    setPicks({ ...picks, [idx]: opt });
  };
  const next = () => {
    if (idx + 1 < questions.length) setIdx(idx + 1);
    else {
      setDone(true);
      if (!saved) {
        setSaved(true);
        api.post("/quiz/score", {
          subject: card.title || "General",
          score,
          total: questions.length,
        }).catch(() => {});
      }
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
      className="glass p-5 my-3 border-l-2" style={{ borderLeftColor: "#D500F9" }}
      data-testid="quiz-card"
    >
      <div className="flex items-center gap-2 mb-3">
        <BrainCog size={16} strokeWidth={1.5} className="text-[#D500F9]" />
        <p className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98]">Quiz</p>
      </div>
      {card.title && <h3 className="font-heading text-xl font-medium mb-1">{card.title}</h3>}
      {!done ? (
        <>
          <p className="text-xs font-mono text-[#8A8D98] mb-3">
            Question {idx + 1} of {questions.length}
          </p>
          <p className="text-base mb-4">{q.q}</p>
          <div className="space-y-2">
            {(q.options || []).map((opt, i) => {
              const isPicked = chosen === i;
              const isCorrect = chosen != null && i === q.answer;
              const isWrong = chosen != null && isPicked && i !== q.answer;
              return (
                <button
                  key={i}
                  data-testid={`quiz-opt-${i}`}
                  onClick={() => pick(i)}
                  disabled={chosen != null}
                  className="w-full text-left px-4 py-2.5 rounded-lg border text-sm transition flex items-center gap-2"
                  style={{
                    background: isCorrect ? "rgba(0,230,118,0.15)"
                      : isWrong ? "rgba(255,23,68,0.15)"
                      : isPicked ? "rgba(255,255,255,0.05)"
                      : "rgba(255,255,255,0.02)",
                    borderColor: isCorrect ? "#00E676aa"
                      : isWrong ? "#FF1744aa"
                      : "rgba(255,255,255,0.1)",
                  }}
                >
                  {isCorrect && <CheckCircle2 size={14} className="text-[#00E676]" />}
                  {isWrong && <XCircle size={14} className="text-[#FF1744]" />}
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>
          {chosen != null && q.explain && (
            <p className="text-xs text-[#8A8D98] mt-3 border-t border-white/5 pt-3">{q.explain}</p>
          )}
          {chosen != null && (
            <button
              data-testid="quiz-next"
              onClick={next}
              className="mt-4 px-4 py-2 rounded-lg bg-white text-black text-sm font-medium hover:bg-white/90"
            >
              {idx + 1 < questions.length ? "Next" : "See result"}
            </button>
          )}
        </>
      ) : (
        <div className="text-center py-4" data-testid="quiz-result">
          <Trophy size={28} strokeWidth={1.5} className="text-[#FFC400] mx-auto mb-2" />
          <p className="font-heading text-2xl">{score} / {questions.length}</p>
          <p className="text-sm text-[#8A8D98] mt-1">
            {score === questions.length ? "Flawless. Show-off." :
             score >= questions.length / 2 ? "Solid. Locked in." :
             "Rough round — worth another pass."}
          </p>
        </div>
      )}
    </motion.div>
  );
}
