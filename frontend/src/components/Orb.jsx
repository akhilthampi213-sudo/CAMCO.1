import { motion } from "framer-motion";

const STATES = {
  idle:      { color: "#00A3FF", pulse: 3.5, ring: 0.6 },
  listening: { color: "#00E676", pulse: 1.4, ring: 1.0 },
  thinking:  { color: "#D500F9", pulse: 1.8, ring: 0.9 },
  speaking:  { color: "#FFC400", pulse: 1.2, ring: 1.0 },
  error:     { color: "#FF1744", pulse: 2.5, ring: 0.7 },
};

export default function Orb({ state = "idle", size = 220, onClick }) {
  const cfg = STATES[state] || STATES.idle;
  return (
    <div
      data-testid="orb-main"
      onClick={onClick}
      className="relative flex items-center justify-center select-none cursor-pointer"
      style={{ width: size, height: size }}
    >
      {/* Outer ripple rings */}
      {(state === "listening" || state === "speaking" || state === "thinking") && (
        <>
          <span
            className="absolute inset-0 rounded-full ripple"
            style={{ border: `1px solid ${cfg.color}55`, opacity: cfg.ring }}
          />
          <span
            className="absolute inset-0 rounded-full ripple"
            style={{
              border: `1px solid ${cfg.color}33`,
              opacity: cfg.ring * 0.7,
              animationDelay: "0.6s",
            }}
          />
        </>
      )}

      {/* Soft glow */}
      <div
        className="absolute rounded-full blur-3xl"
        style={{
          width: size * 1.4,
          height: size * 1.4,
          background: `radial-gradient(circle, ${cfg.color}55 0%, transparent 70%)`,
        }}
      />

      {/* Main orb */}
      <motion.div
        className="rounded-full relative"
        style={{
          width: size * 0.72,
          height: size * 0.72,
          background: `radial-gradient(circle at 32% 32%, #ffffffee 0%, ${cfg.color} 35%, #0a0b10 100%)`,
          boxShadow: `0 0 60px ${cfg.color}88, 0 0 120px ${cfg.color}44, inset 0 0 40px ${cfg.color}66`,
        }}
        animate={{ scale: [1, 1.06, 1] }}
        transition={{ duration: cfg.pulse, repeat: Infinity, ease: "easeInOut" }}
      >
        {/* Inner shine */}
        <div
          className="absolute rounded-full"
          style={{
            top: "12%",
            left: "18%",
            width: "35%",
            height: "35%",
            background:
              "radial-gradient(circle, rgba(255,255,255,0.7) 0%, transparent 70%)",
            filter: "blur(6px)",
          }}
        />
      </motion.div>

      {/* Floating dust particles */}
      {[...Array(6)].map((_, i) => (
        <motion.span
          key={i}
          className="absolute w-1 h-1 rounded-full"
          style={{ background: cfg.color, opacity: 0.6 }}
          animate={{
            x: [0, Math.cos((i / 6) * Math.PI * 2) * size * 0.5],
            y: [0, Math.sin((i / 6) * Math.PI * 2) * size * 0.5],
            opacity: [0.6, 0, 0.6],
          }}
          transition={{
            duration: 4 + i * 0.3,
            repeat: Infinity,
            ease: "easeInOut",
            delay: i * 0.5,
          }}
        />
      ))}
    </div>
  );
}
