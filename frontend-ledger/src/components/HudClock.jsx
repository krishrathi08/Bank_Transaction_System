import { useEffect, useState } from "react";

export default function HudClock() {
  const [time, setTime] = useState("");

  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      setTime(now.toTimeString().split(" ")[0]);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="hud-clock-container">
      <span className="hud-clock-label">SYS TIME</span>
      <span className="hud-clock-time">{time || "00:00:00"}</span>
    </div>
  );
}
