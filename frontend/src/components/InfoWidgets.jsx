import { useEffect, useState } from "react";
import { Cloud, Sun, Wifi, WifiOff, Battery, BatteryLow, CalendarDays, Bell } from "lucide-react";
import { api } from "@/lib/api";

export default function InfoWidgets() {
  const [battery, setBattery] = useState({ level: null, charging: false });
  const [online, setOnline] = useState(navigator.onLine);
  const [weather, setWeather] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [reminder, setReminder] = useState(null);

  useEffect(() => {
    const onOn = () => setOnline(true);
    const onOff = () => setOnline(false);
    window.addEventListener("online", onOn);
    window.addEventListener("offline", onOff);
    return () => {
      window.removeEventListener("online", onOn);
      window.removeEventListener("offline", onOff);
    };
  }, []);

  useEffect(() => {
    let bm;
    if (navigator.getBattery) {
      navigator.getBattery().then((b) => {
        bm = b;
        const upd = () => setBattery({ level: Math.round(b.level * 100), charging: b.charging });
        upd();
        b.addEventListener("levelchange", upd);
        b.addEventListener("chargingchange", upd);
      });
    }
    return () => {
      if (bm) {
        bm.removeEventListener?.("levelchange", () => {});
        bm.removeEventListener?.("chargingchange", () => {});
      }
    };
  }, []);

  useEffect(() => {
    // Fetch weather via open-meteo using geolocation
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const r = await fetch(
            `https://api.open-meteo.com/v1/forecast?latitude=${pos.coords.latitude}&longitude=${pos.coords.longitude}&current_weather=true`
          );
          const j = await r.json();
          setWeather(j.current_weather);
        } catch {}
      },
      () => {},
      { timeout: 4000 }
    );
  }, []);

  const refresh = async () => {
    try {
      const [t, r] = await Promise.all([api.get("/tasks"), api.get("/reminders")]);
      setTasks(t.data.filter((x) => !x.done).slice(0, 3));
      setReminder(r.data[0] || null);
    } catch {}
  };
  useEffect(() => {
    refresh();
    const iv = setInterval(refresh, 8000);
    return () => clearInterval(iv);
  }, []);

  return (
    <div className="grid grid-cols-2 gap-3" data-testid="info-widgets">
      <div className="glass p-4 hover-lift">
        <div className="flex items-center gap-2 text-[#8A8D98]">
          <Sun size={16} strokeWidth={1.5} />
          <span className="text-xs uppercase tracking-[0.2em] font-mono">Weather</span>
        </div>
        <p className="font-mono text-2xl mt-2">
          {weather ? `${Math.round(weather.temperature)}°` : "—"}
        </p>
        <p className="text-xs text-[#8A8D98]">
          {weather ? `${Math.round(weather.windspeed)} km/h wind` : "Enable location"}
        </p>
      </div>

      <div className="glass p-4 hover-lift">
        <div className="flex items-center gap-2 text-[#8A8D98]">
          {battery.level !== null && battery.level < 20 ? (
            <BatteryLow size={16} strokeWidth={1.5} />
          ) : (
            <Battery size={16} strokeWidth={1.5} />
          )}
          <span className="text-xs uppercase tracking-[0.2em] font-mono">Battery</span>
        </div>
        <p className="font-mono text-2xl mt-2">
          {battery.level !== null ? `${battery.level}%` : "N/A"}
        </p>
        <p className="text-xs text-[#8A8D98]">
          {battery.charging ? "Charging" : "On battery"}
        </p>
      </div>

      <div className="glass p-4 hover-lift">
        <div className="flex items-center gap-2 text-[#8A8D98]">
          {online ? <Wifi size={16} strokeWidth={1.5} /> : <WifiOff size={16} strokeWidth={1.5} />}
          <span className="text-xs uppercase tracking-[0.2em] font-mono">Network</span>
        </div>
        <p className="font-mono text-xl mt-2">{online ? "Online" : "Offline"}</p>
        <p className="text-xs text-[#8A8D98]">{navigator.connection?.effectiveType || "—"}</p>
      </div>

      <div className="glass p-4 hover-lift">
        <div className="flex items-center gap-2 text-[#8A8D98]">
          <CalendarDays size={16} strokeWidth={1.5} />
          <span className="text-xs uppercase tracking-[0.2em] font-mono">Today</span>
        </div>
        <p className="font-mono text-2xl mt-2">{tasks.length}</p>
        <p className="text-xs text-[#8A8D98]">tasks pending</p>
      </div>

      <div className="glass p-4 hover-lift col-span-2">
        <div className="flex items-center gap-2 text-[#8A8D98]">
          <Bell size={16} strokeWidth={1.5} />
          <span className="text-xs uppercase tracking-[0.2em] font-mono">Next Reminder</span>
        </div>
        {reminder ? (
          <>
            <p className="text-sm mt-2 truncate">{reminder.text}</p>
            <p className="text-xs text-[#8A8D98] font-mono mt-1">
              {new Date(reminder.remind_at).toLocaleString()}
            </p>
          </>
        ) : (
          <p className="text-sm text-[#8A8D98] mt-2">Nothing scheduled — ask CAMCO to remind you.</p>
        )}
      </div>

      {tasks.length > 0 && (
        <div className="glass p-4 col-span-2">
          <p className="text-xs uppercase tracking-[0.2em] font-mono text-[#8A8D98] mb-2">
            Today's Tasks
          </p>
          <ul className="space-y-1.5">
            {tasks.map((t) => (
              <li key={t.id} className="text-sm flex items-center gap-2">
                <span
                  className="w-1.5 h-1.5 rounded-full"
                  style={{
                    background:
                      t.priority === "high"
                        ? "#FF1744"
                        : t.priority === "low"
                        ? "#00A3FF"
                        : "#FFC400",
                  }}
                />
                <span className="truncate">{t.title}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
