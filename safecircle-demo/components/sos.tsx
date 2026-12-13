import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
  Phone,
  PhoneOff,
  ShieldCheck,
  Volume2,
  Mic,
  NotebookPen,
  Navigation,
  MessageCircle,
  Radio,
  ArrowLeft,
  BellRing,
} from "lucide-react";
import { useDemo, beep, unlock } from "@/lib/store";
import {
  active,
  trigger,
  acknowledged,
  resolve,
  respond,
  clock,
  Alert,
} from "@/lib/engine";
import { Button, Avatar, Sheet } from "./ui/core";
import { Timeline, Thread, Medical } from "./records";
import { MapView } from "./map";
export function duration(seconds: number) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}
export function SOSButton() {
  const { edit, online } = useDemo();
  const [progress, set] = useState(0);
  const frame = useRef(0),
    start = useRef(0);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  function countdown() {
    edit((d) => {
      if (!active(d) && !d.countdown) d.countdown = Date.now() + 5000;
    });
  }
  function cancel() {
    cancelAnimationFrame(frame.current);
    start.current = 0;
    set(0);
  }
  function hold() {
    const n = (Date.now() - start.current) / 3000;
    if (n >= 1) {
      cancel();
      edit((d) => trigger(d, d.kind, Date.now(), false, !online));
      return;
    }
    set(n);
    frame.current = requestAnimationFrame(hold);
  }
  return (
    <div className="sosZone">
      <div className="orbit" />
      <motion.button
        className="sos"
        aria-label="SOS • tap for countdown or hold three seconds"
        whileTap={{ scale: 0.94 }}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return;
          unlock();
          e.currentTarget.setPointerCapture(e.pointerId);
          start.current = Date.now();
          hold();
        }}
        onPointerCancel={cancel}
        onContextMenu={(e) => e.preventDefault()}
        onPointerUp={(e) => {
          if (!e.isPrimary || !start.current) return;
          const tap = Date.now() - start.current < 500;
          cancel();
          if (tap) countdown();
        }}
        onClick={(e) => {
          if (e.detail === 0) countdown();
        }}
      >
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle
            cx="100"
            cy="100"
            r="97"
            stroke="white"
            strokeWidth="5"
            fill="none"
            pathLength="1"
            strokeDasharray="1"
            strokeDashoffset={1 - progress}
          />
        </svg>
        <span>SOS</span>
        <small>
          {progress
            ? Math.ceil((1 - progress) * 3) + " seconds"
            : "Hold for 3s"}
        </small>
      </motion.button>
    </div>
  );
}
export function Countdown() {
  const { m, edit, now } = useDemo();
  const [pin, put] = useState(""),
    [error, fail] = useState(false);
  return (
    <div className="takeover">
      <h2>Sending simulated SOS</h2>
      <div className="count">
        {Math.max(0, Math.ceil((m.countdown - now) / 1000))}
      </div>
      <p>
        Enter your PIN to cancel{m.pin === "1234" ? " · Demo PIN 1234" : ""}
      </p>
      <input
        aria-label="Cancel PIN"
        autoFocus
        className="center"
        placeholder="••••"
        type="password"
        inputMode="numeric"
        maxLength={4}
        value={pin}
        onChange={(e) => put(e.target.value)}
      />
      {error && <span className="red">Incorrect PIN</span>}
      <Button
        className="w-full !min-h-16"
        tone="red"
        onClick={() => {
          if (pin === m.pin)
            edit((d) => {
              d.countdown = 0;
            });
          else fail(true);
        }}
      >
        CANCEL SOS
      </Button>
    </div>
  );
}
export function Call({ name, end }: { name: string; end: () => void }) {
  const { m, now } = useDemo();
  const incoming = name.startsWith("Incoming");
  const [start, set] = useState(incoming ? 0 : Date.now() + 3500);
  const ringing = !start || now < start;
  useEffect(() => {
    if (!ringing || !m.permissions.notifications) return;
    beep(m.volume, 410);
    const timer = setInterval(() => beep(m.volume, 410), 1700);
    return () => clearInterval(timer);
  }, [ringing, m.volume, m.permissions.notifications]);
  return (
    <div className="takeover">
      <div className="ringing">
        <Phone size={40} />
      </div>
      <h1>{name}</h1>
      <p>
        {ringing
          ? incoming
            ? "Incoming call"
            : "Ringing…"
          : duration(Math.max(0, Math.floor((now - start) / 1000)))}
      </p>
      <small>Simulation Mode · No phone network used</small>
      {!start && (
        <Button tone="safe" onClick={() => set(Date.now())}>
          <Phone /> Answer
        </Button>
      )}
      <Button tone="red" onClick={end}>
        <PhoneOff /> {start ? "End call" : "Decline"}
      </Button>
    </div>
  );
}
export function Active({
  a,
  call,
  siren,
  toggle,
}: {
  a: Alert;
  call: (s: string) => void;
  siren: boolean;
  toggle: () => void;
}) {
  const { m, edit, now, toast } = useDemo();
  const [note, write] = useState(""),
    [adding, open] = useState(false);
  const remaining = Math.max(
    0,
    Math.ceil((a.sent + a.level * a.timeout * 1000 - now) / 1000),
  );
  function add(text: string) {
    edit((d) => active(d)?.log.push({ at: Date.now(), text }));
    toast("Added to alert");
  }
  return (
    <div className="stack">
      <div className="row">
        <span className="chip red">
          <Radio /> SOS active
        </span>
        <b>{duration(Math.max(0, Math.floor((now - a.start) / 1000)))}</b>
      </div>
      <div>
        <h1>{a.type}</h1>
        <small>
          {a.id} · {clock(a.start)} {a.silent && "· Silent"}
        </small>
      </div>
      <Button
        tone="safe"
        onClick={() => {
          edit((d) => resolve(d, Date.now()));
          if (siren) toggle();
          toast("Marked safe · alert closed");
        }}
      >
        <ShieldCheck /> I'm safe · Resolve SOS
      </Button>
      <div className="card">
        <h3>
          {!a.sent
            ? "Queued · waiting for connection"
            : a.ack
              ? a.by + " acknowledged"
              : a.level === 3
                ? "All levels reached"
                : "Next level in " + duration(remaining)}
        </h3>
        <div className="ladder">
          {["Primary", "Secondary", "Volunteers"].map((s, i) => (
            <div key={s} className={a.sent && i < a.level ? "lit" : ""}>
              <b>{i + 1}</b>
              {s}
            </div>
          ))}
        </div>
        <small>
          {a.ack
            ? "Escalation stopped"
            : a.level === 3
              ? "Volunteers and emergency services simulated"
              : "Escalation interval · " + a.timeout + "s"}
        </small>
      </div>
      <div className="card">
        <h3>Trusted contacts</h3>
        {m.contacts
          .filter((c) => c.verified)
          .map((c) => {
            const r = a.responses[c.id];
            return (
              <div key={c.id} className="row">
                <Avatar name={c.name} />
                <div className="grow">
                  <b>{c.name}</b>
                  <small>{c.relation}</small>
                </div>
                <div className="text-right">
                  <b className={acknowledged(r?.status) ? "green" : "muted"}>
                    {r?.status || "Level " + c.level}
                  </b>
                  {r && (
                    <small>
                      {clock(r.at)} {r.eta > 0 && "· " + r.eta + " min"}
                    </small>
                  )}
                </div>
              </div>
            );
          })}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button onClick={() => open(true)}>
          <NotebookPen /> Add note
        </Button>
        <Button onClick={() => add("Audio note · simulated 5s clip")}>
          <Mic /> Audio note
        </Button>
        <Button onClick={() => call("Police · 100")}>Call police</Button>
        <Button onClick={() => call("Ambulance · 108")}>Ambulance</Button>
      </div>
      <Button onClick={toggle}>
        <Volume2 /> Siren {siren ? "off" : "on"}
      </Button>
      <MapView point={m.permissions.location ? a.point : null} />
      <small>
        Telemetry · {clock(a.updated)} ·{" "}
        {m.permissions.battery && a.battery !== null
          ? a.battery + "%"
          : "Battery hidden"}
      </small>
      <Timeline a={a} />
      {adding && (
        <Sheet title="Add a note" close={() => open(false)}>
          <textarea
            maxLength={250}
            value={note}
            onChange={(e) => write(e.target.value)}
          />
          <Button
            tone="blue"
            disabled={!note.trim()}
            onClick={() => {
              add("Note · " + note.trim());
              write("");
              open(false);
            }}
          >
            Share note
          </Button>
        </Sheet>
      )}
    </div>
  );
}
export function Responder({
  back,
  call,
}: {
  back: () => void;
  call: (s: string) => void;
}) {
  const { m, edit, online } = useDemo();
  const [id, choose] = useState(m.contacts.find((c) => c.verified)?.id ?? ""),
    [route, navigate] = useState(false),
    [sound, arm] = useState(false),
    [sms, show] = useState(false);
  const c = m.contacts.find((c) => c.id === id && c.verified);
  const a = active(m),
    r = a?.responses[id],
    visible = !!(a?.sent && r && c && online);
  const alarm =
    visible &&
    !a?.silent &&
    !a?.ack &&
    r?.status !== "Passed" &&
    m.permissions.notifications;
  useEffect(() => {
    if (!visible) return;
    edit((d) => respond(d, id, "Seen", Date.now()));
  }, [visible, id, a?.id]);
  useEffect(() => {
    if (!alarm || !sound) return;
    beep(m.volume);
    const t = setInterval(() => beep(m.volume), 3000);
    return () => clearInterval(t);
  }, [alarm, sound, m.volume]);
  const point =
    c?.location && m.permissions.location && visible && r?.status !== "Passed"
      ? a?.point
      : null;
  const distance = point
    ? Math.hypot((point.lat - 12.971) * 111, (point.lng - 77.635) * 108)
    : 0;
  const reply = (s: "Acknowledged" | "On my way" | "Passed") =>
    edit((d) => respond(d, id, s, Date.now()));
  return (
    <div className="stack">
      <div className="row">
        <button className="icon" onClick={back} aria-label="Back to home">
          <ArrowLeft />
        </button>
        <h2>Responder</h2>
        <Button
          onClick={() => {
            unlock();
            arm(!sound);
            if (!sound) beep(m.volume, 520);
          }}
        >
          <BellRing />
          {sound ? "Mute" : "Arm audio"}
        </Button>
      </div>
      <label>
        Responding as
        <select
          value={id}
          onChange={(e) => {
            choose(e.target.value);
            navigate(false);
          }}
        >
          <option value="">Choose a contact</option>
          {m.contacts
            .filter((x) => x.verified)
            .map((x) => (
              <option value={x.id} key={x.id}>
                {x.name} · Level {x.level}
              </option>
            ))}
        </select>
      </label>
      {c && (
        <Button onClick={() => show(true)}>
          <MessageCircle /> Remote SMS ping
        </Button>
      )}
      {visible && a && r && c ? (
        <>
          <div className="card emergency">
            <div className="row">
              <Avatar name={m.user.name} photo={m.user.photo} />
              <div className="grow">
                <small>INCOMING SOS · {a.type}</small>
                <h2>{m.user.name}</h2>
              </div>
              <b>
                {c.battery && m.permissions.battery && a.battery !== null
                  ? a.battery + "%"
                  : "—"}
              </b>
            </div>
            <p>
              {clock(a.start)} · {r.status}{" "}
              {a.ack ? "· " + a.by + " responding" : ""}
            </p>
          </div>
          {r.status !== "Passed" ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  tone="safe"
                  disabled={acknowledged(r.status)}
                  onClick={() => reply("Acknowledged")}
                >
                  Acknowledge
                </Button>
                <Button
                  tone="blue"
                  disabled={r.status === "On my way"}
                  onClick={() => reply("On my way")}
                >
                  On my way
                </Button>
                <Button onClick={() => call(m.user.name)}>
                  <Phone /> Call victim
                </Button>
                <Button disabled={!point} onClick={() => navigate(!route)}>
                  <Navigation />
                  {route ? "End route" : "Navigate"}
                </Button>
              </div>
              {!acknowledged(r.status) && (
                <Button onClick={() => reply("Passed")}>
                  Can’t help / Pass
                </Button>
              )}
            </>
          ) : (
            <small>You passed this request.</small>
          )}
          <MapView point={point} route={route} />
          {point && (
            <div className="notice">
              {distance.toFixed(2)} km · ETA {r.eta || Math.ceil(distance * 5)}{" "}
              min ·{" "}
              {route ? "Simulated route highlighted" : "Simulated distance"}
            </div>
          )}
          {c.medical ? <Medical /> : <p>Medical information is private.</p>}
          {r.status !== "Passed" && <Timeline a={a} />}
        </>
      ) : (
        <div className="card center py-10">
          <Radio className="mx-auto green" size={38} />
          <h2>{online ? "Listening for alerts" : "Waiting for network"}</h2>
          <p>
            {c
              ? "Keep this tab open. Alerts appear here when your level is reached."
              : "Choose a verified contact to receive alerts."}
          </p>
        </div>
      )}
      {sms && c && (
        <Sheet title="Remote ping" close={() => show(false)}>
          <Thread contact={c} />
        </Sheet>
      )}
    </div>
  );
}
