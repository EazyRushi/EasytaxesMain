// Which publishing slots (US Eastern) have come due today. Pure, so it can be tested.
import { PUBLISH_SLOTS_ET } from "../../shared/blog";

/** Minutes since midnight in US Eastern time (handles daylight saving). */
export function easternMinutes(now: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return get("hour") * 60 + get("minute");
}

/** Slots due by now. A run up to `earlyMinutes` before a slot counts it, since scheduled runs start a little early or late. */
export function slotsDue(now: Date, earlyMinutes = 10): number {
  const m = easternMinutes(now) + earlyMinutes;
  return PUBLISH_SLOTS_ET.filter((s) => {
    const [h, min] = s.split(":").map(Number);
    return h * 60 + min <= m;
  }).length;
}
