import { useEffect, useRef, useState } from "react";

// Mirrors MEAL_SCHEDULE and DEFAULT_RATES in the backend. The server still enforces both;
// this copy only lets the UI show what is open before the user clicks.
export const MEALS = [
  { id: "BREAKFAST", label: "Breakfast", cutoff: 8 * 60, windowEnd: 11 * 60 + 30, closes: "8:00 AM", window: "7:30 – 11:30 AM", rate: 40 },
  { id: "LUNCH", label: "Lunch", cutoff: 12 * 60, windowEnd: 16 * 60 + 30, closes: "12:00 PM", window: "11:30 AM – 4:30 PM", rate: 70 },
  { id: "SNACKS", label: "Snacks", cutoff: 16 * 60 + 30, windowEnd: 19 * 60 + 30, closes: "4:30 PM", window: "4:30 – 7:30 PM", rate: 30 },
  { id: "DINNER", label: "Dinner", cutoff: 19 * 60 + 30, windowEnd: 24 * 60, closes: "7:30 PM", window: "7:30 PM – 12:00 AM", rate: 80 }
];
export const REBATE_PER_DAY = 150;
export const mealLabel = (id) => MEALS.find((m) => m.id === id)?.label ?? id;

export const istDate = (offsetDays = 0) =>
  new Date(Date.now() + offsetDays * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

export const istMinutes = () => {
  const [h, m] = new Date()
    .toLocaleTimeString("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" })
    .split(":")
    .map(Number);
  return h * 60 + m;
};

export const currentMeal = () => {
  const t = istMinutes();
  if (t < 690) return "BREAKFAST";
  if (t < 990) return "LUNCH";
  if (t < 1170) return "SNACKS";
  return "DINNER";
};

/** Live IST day & minute clock so dashboards automatically roll over at 12:00 AM IST. */
export function useISTClock(onMidnight) {
  const [clock, setClock] = useState(() => ({ today: istDate(0), minutes: istMinutes() }));
  const onMidnightRef = useRef(onMidnight);

  useEffect(() => {
    onMidnightRef.current = onMidnight;
  }, [onMidnight]);

  useEffect(() => {
    const id = setInterval(() => {
      const today = istDate(0);
      const minutes = istMinutes();
      setClock((prev) => {
        if (prev.today !== today) onMidnightRef.current?.(today);
        return prev.today === today && prev.minutes === minutes ? prev : { today, minutes };
      });
    }, 30_000);
    return () => clearInterval(id);
  }, []);

  const minsLeft = Math.max(0, 24 * 60 - clock.minutes);
  const resetIn = `${Math.floor(minsLeft / 60)}h ${minsLeft % 60}m`;
  return { ...clock, resetIn };
}
