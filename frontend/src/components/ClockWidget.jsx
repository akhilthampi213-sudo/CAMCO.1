import { useEffect, useState } from "react";

function greeting(h) {
  if (h < 5) return "Good Night";
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  if (h < 21) return "Good Evening";
  return "Good Night";
}

export default function ClockWidget({ name }) {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const day = now.toLocaleDateString(undefined, { weekday: "long" });
  const dateStr = now.toLocaleDateString(undefined, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const timeStr = now.toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });

  return (
    <div className="glass p-6 hover-lift" data-testid="clock-widget">
      <p className="text-xs uppercase tracking-[0.3em] font-mono text-[#8A8D98]">
        {day}
      </p>
      <h2 className="font-heading text-3xl sm:text-4xl font-light tracking-tight mt-1">
        {greeting(now.getHours())}
        {name ? `, ${name}` : ""}
      </h2>
      <div className="mt-4 flex items-baseline gap-3">
        <p className="font-mono text-5xl tracking-tight">{timeStr.split(" ")[0]}</p>
        <p className="font-mono text-sm text-[#8A8D98]">{timeStr.split(" ")[1]}</p>
      </div>
      <p className="text-sm text-[#8A8D98] mt-1">{dateStr}</p>
    </div>
  );
}
