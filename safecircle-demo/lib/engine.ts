export type EscalationLevel = 1 | 2 | 3;
export type LocationPoint = { lat: number; lng: number; at: number };
export type User = {
  name: string;
  phone: string;
  photo: string;
  dob: string;
  blood: string;
  allergies: string;
  conditions: string;
  meds: string;
  address: string;
  note: string;
  language: string;
};
export type Contact = {
  id: string;
  name: string;
  relation: string;
  phone: string;
  level: EscalationLevel;
  verified: boolean;
  location: boolean;
  battery: boolean;
  medical: boolean;
};
export type Status =
  "Sent" | "Delivered" | "Seen" | "Acknowledged" | "On my way" | "Passed";
export type Log = { at: number; text: string; contactId?: string };
export type Alert = {
  id: string;
  type: string;
  start: number;
  sent: number;
  end: number;
  timeout: number;
  level: EscalationLevel;
  ack: number;
  by: string;
  silent: boolean;
  log: Log[];
  responses: Record<string, { status: Status; at: number; eta: number }>;
  point: LocationPoint | null;
  battery: number | null;
  updated: number;
};
export type Permissions = {
  location: boolean;
  battery: boolean;
  contacts: boolean;
  motion: boolean;
  notifications: boolean;
  ping: boolean;
};
export type Model = {
  user: User;
  contacts: Contact[];
  permissions: Permissions;
  alerts: Alert[];
  messages: Log[];
  battery: number;
  point: LocationPoint;
  timeout: number;
  pin: string;
  light: boolean;
  volume: number;
  caller: string;
  guard: boolean;
  sensitivity: number;
  low: boolean;
  offline: boolean;
  walk: number;
  fall: number;
  countdown: number;
  kind: string;
  shareUntil: number;
  autoDrop: number;
  lastCheck: number;
};
export const active = (m: Model) => m.alerts.find((a) => !a.end);
export const acknowledged = (s?: Status) =>
  s === "Acknowledged" || s === "On my way";
export const clock = (t: number) =>
  new Date(t).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
export const coords = (p: LocationPoint) =>
  p.lat.toFixed(5) + ", " + p.lng.toFixed(5);
export function seed(t: number): Model {
  const m: Model = {
    user: {
      name: "Ananya Rao",
      phone: "",
      photo: "",
      dob: "2001-07-18",
      blood: "B+",
      allergies: "Penicillin",
      conditions: "Asthma",
      meds: "Inhaler",
      address: "Indiranagar, Bengaluru",
      note: "My inhaler is in my bag.",
      language: "English",
    },
    contacts: ["Mom", "Dad", "Friend", "Neighbour"].map((name, i) => ({
      name,
      id: "c" + i,
      phone: "+91 00000 0000" + (i + 1),
      relation: ["Mother", "Father", "Close friend", "Neighbour"][i],
      level: ([1, 1, 2, 3] as const)[i],
      verified: true,
      location: true,
      battery: true,
      medical: i < 2,
    })),
    permissions: {
      location: true,
      battery: true,
      contacts: true,
      motion: false,
      notifications: true,
      ping: true,
    },
    alerts: [],
    messages: [],
    battery: 86,
    point: { lat: 12.9784, lng: 77.6408, at: t },
    timeout: 60,
    pin: "1234",
    light: false,
    volume: 28,
    caller: "Mom",
    guard: false,
    sensitivity: 55,
    low: true,
    offline: false,
    walk: 0,
    fall: 0,
    countdown: 0,
    kind: "Medical",
    shareUntil: 0,
    autoDrop: t,
    lastCheck: 0,
  };
  for (let i = 3; i >= 1; i--) {
    const start = t - i * 86400000;
    trigger(m, ["", "Medical", "Accident", "Police"][i], start)!;
    advance(m, start + (i - 1) * 60000 + 4000);
    respond(m, "c" + (i - 1), "Acknowledged", start + (i - 1) * 60000 + 9000);
    resolve(m, start + i * 80000);
  }
  return m;
}
function transmit(m: Model, a: Alert, t: number) {
  a.updated = t;
  a.point = m.permissions.location ? { ...m.point } : null;
  a.battery = m.permissions.battery ? m.battery : null;
}
function notify(m: Model, a: Alert, t: number) {
  for (const c of m.contacts)
    if (c.verified && c.level <= a.level && !a.responses[c.id])
      a.responses[c.id] = { status: "Sent", at: t, eta: 0 };
  a.log.push({
    at: t,
    text: [
      "",
      "Level 1 · Primary contacts notified",
      "Level 2 · Secondary contacts notified",
      "Level 3 · Nearby volunteers and emergency services notified (simulation)",
    ][a.level],
  });
}
export function trigger(
  m: Model,
  type: string,
  t: number,
  silent = false,
  offline = false,
) {
  if (active(m)) return;
  m.walk = m.fall = m.countdown = 0;
  const a: Alert = {
    id: "SC-" + t.toString(36).toUpperCase(),
    type,
    start: t,
    sent: offline || m.offline ? 0 : t,
    end: 0,
    timeout: m.timeout,
    level: 1,
    ack: 0,
    by: "",
    silent,
    log: [],
    responses: {},
    point: null,
    battery: null,
    updated: t,
  };
  transmit(m, a, t);
  if (a.sent) notify(m, a, t);
  else a.log.push({ at: t, text: "Offline · queued on device" });
  m.alerts.unshift(a);
  return a;
}
export function resolve(m: Model, t: number) {
  const a = active(m);
  if (!a) return;
  a.end = t;
  a.log.push({ at: t, text: "Marked safe · sharing ended" });
  m.shareUntil = 0;
}
export function respond(m: Model, id: string, status: Status, t: number) {
  const a = active(m),
    c = m.contacts.find((x) => x.id === id && x.verified),
    r = a?.responses[id];
  if (!a || !a.sent || !c || !r || r.status === status || r.status === "Passed")
    return;
  if (status === "Seen" && r.status === "Sent") respond(m, id, "Delivered", t);
  if (status === "Seen" && !["Sent", "Delivered"].includes(r.status)) return;
  if (status === "Delivered" && r.status !== "Sent") return;
  if (acknowledged(r.status) && status !== "On my way") return;
  a.responses[id] = {
    status,
    at: t,
    eta: acknowledged(status) ? 4 + m.contacts.indexOf(c) * 2 : 0,
  };
  if (acknowledged(status) && !a.ack) {
    a.ack = t;
    a.by = c.name;
  }
  a.log.push({ at: t, text: c.name + " · " + status });
}
// Absolute deadlines keep background tabs and resumed sessions in sync.
export function advance(m: Model, t: number, offline = false) {
  if (!active(m)) {
    const reason =
      m.fall && t >= m.fall
        ? "Fall detected"
        : m.walk && t >= m.walk
          ? "Missed check-in"
          : m.countdown && t >= m.countdown
            ? m.kind
            : "";
    if (reason) trigger(m, reason, t, false, offline);
  }
  const a = active(m);
  if (!a || offline || m.offline) return;
  if (!a.sent) {
    a.sent = t;
    notify(m, a, t);
  }
  while (!a.ack && a.level < 3 && t >= a.sent + a.level * a.timeout * 1000) {
    const at = a.sent + a.level * a.timeout * 1000;
    a.level++;
    notify(m, a, at);
  }
  for (const [id, r] of Object.entries(a.responses))
    if (r.status === "Sent" && t >= r.at + 1500)
      respond(m, id, "Delivered", r.at + 1500);
  if (t - a.updated >= 3000) {
    if (m.permissions.location) move(m, t);
    transmit(m, a, t);
  }
}
export function move(m: Model, t: number) {
  m.point = {
    at: t,
    lat: 12.9784 + Math.sin(t / 21000) * 0.0011,
    lng: 77.6408 + Math.cos(t / 26000) * 0.0014,
  };
}
export function battery(m: Model, n: number, t: number, offline = false) {
  const prev = m.battery;
  m.battery = Math.max(0, Math.min(100, n));
  if (prev > 5 && m.battery <= 5 && m.low) {
    const a = active(m) ?? trigger(m, "Low battery", t, true, offline);
    if (a) {
      transmit(m, a, t);
      a.log.push({ at: t, text: "5% battery · last permitted readings saved" });
    }
  }
}
export function ping(m: Model, id: string, t: number) {
  const c = m.contacts.find((x) => x.id === id && x.verified);
  if (!c) return;
  const a = active(m);
  m.messages.push({ contactId: id, at: t, text: c.name + " · WHERE ARE YOU" });
  const reply = [
    c.location && m.permissions.location ? coords(m.point) : "",
    c.battery && m.permissions.battery ? m.battery + "% battery" : "",
  ]
    .filter(Boolean)
    .join(" · ");
  m.messages.push({
    contactId: id,
    at: t,
    text: !m.permissions.ping
      ? "Auto-reply disabled"
      : m.offline
        ? "Offline · no reply"
        : reply
          ? "Auto-reply · " + reply
          : "No permissions granted",
  });
  if (a)
    a.log.push({
      at: t,
      text: "Ping from " + c.name + " · " + m.messages.at(-1)!.text,
    });
}
