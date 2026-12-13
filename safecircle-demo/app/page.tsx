"use client";
import { Launch } from "@/components/launch";
import { Dusk } from "@/components/dusk";
import { useEffect, useState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  House,
  Users,
  Map,
  History,
  UserRound,
  Power,
  SlidersHorizontal,
  Activity,
  PhoneIncoming,
  MapPin,
  Footprints,
  Volume2,
  ClipboardCheck,
  Shield,
  Flame,
  Ambulance,
  HeartHandshake,
  LifeBuoy,
  BatteryMedium,
  LocateFixed,
  ChevronDown,
  ChevronRight,
  WifiOff,
  MessageCircle,
  ArrowRight,
} from "lucide-react";
import { Provider, useDemo, sessionKey, unlock, beep } from "@/lib/store";
import { active, trigger } from "@/lib/engine";
import { Button, Banner, Logo, Avatar, Item } from "@/components/ui/core";
import { Login } from "@/components/onboarding";
import {
  SOSButton,
  Responder,
  Active,
  Call,
  Countdown,
  duration,
} from "@/components/sos";
import { Contacts, HistoryPage } from "@/components/records";
import { Profile, Tools } from "@/components/tools";
import { MapView } from "@/components/map";

const tabs = [
  ["Home", House],
  ["Contacts", Users],
  ["Map", Map],
  ["Alerts", History],
  ["Profile", UserRound],
] as const;
const services = [
  ["Police", "100", Shield],
  ["Ambulance", "108", Ambulance],
  ["Fire", "101", Flame],
  ["Women", "1091", HeartHandshake],
  ["Disaster", "112", LifeBuoy],
] as const;
const features = [
  ["Motion guard", Activity],
  ["Fake call", PhoneIncoming],
  ["Share location", MapPin],
  ["Safe walk", Footprints],
  ["Siren", Volume2],
  ["Check-in", ClipboardCheck],
] as const;
function Home({
  open,
  call,
}: {
  open: (x: string) => void;
  call: (x: string) => void;
}) {
  const { m, now, edit, toast, online } = useDemo();
  const taps = useRef<number[]>([]);
  function power() {
    const t = Date.now();
    taps.current = taps.current.filter((x) => t - x < 2000).concat(t);
    if (taps.current.length === 3) {
      edit((d) => trigger(d, "Silent SOS", t, true, !online));
      taps.current = [];
    } else
      toast(
        "Silent SOS · tap " + (3 - taps.current.length) + " more within 2s",
      );
  }
  return (
    <div className="home">
      <Dusk />
      <div className="intro">
        <h1>Hi, {m.user.name.split(" ")[0]}</h1>
        <div className="standby">
          <ShieldCheck size={16} /> No active alerts
        </div>
      </div>
      {m.walk > 0 && (
        <button className="notice w-full" onClick={() => open("Safe walk")}>
          Check in by {duration(Math.max(0, Math.ceil((m.walk - now) / 1000)))}{" "}
          · Safe walk
        </button>
      )}
      <SOSButton />
      <div className="center">
        <label className="kind">
          <span>
            Emergency type · {m.kind} <ChevronDown size={15} />
          </span>
          <select
            aria-label="Emergency type"
            value={m.kind}
            onChange={(e) =>
              edit((d) => {
                d.kind = e.target.value;
              })
            }
          >
            {["Medical", "Police", "Fire", "Accident", "Other"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <small>Tap to start a 5-second countdown</small>
      </div>
      <div className="readings">
        <span>
          <BatteryMedium size={19} />
          {m.battery}%
        </span>
        <i />
        <span>
          <LocateFixed size={15} />
          {m.permissions.location ? "GPS simulated" : "GPS off"}
        </span>
        <button onClick={power} aria-label="Triple tap for Silent SOS">
          <Power size={15} /> Silent SOS · 3 taps
        </button>
      </div>
      <h3 className="section">
        Emergency services <small>Simulate call</small>
      </h3>
      <div className="services">
        {services.map(([label, n, Icon]) => (
          <button
            key={label}
            aria-label={
              "Simulate call to " +
              (n === "1091" ? "Women Helpline" : label) +
              " " +
              n
            }
            onClick={() => call(label + " · " + n)}
          >
            <span>
              <Icon size={22} />
            </span>
            {label}
            <small>{n}</small>
          </button>
        ))}
      </div>
      <h3 className="section">Safety tools</h3>
      <div className="features">
        {features.map(([label, Icon]) => (
          <button key={label} onClick={() => open(label)}>
            <Icon size={19} />
            <span>{label}</span>
            <ChevronRight size={15} />
          </button>
        ))}
      </div>
      <Item
        icon={<MessageCircle />}
        label="Remote SMS"
        detail="Review requests & replies"
        onClick={() => open("SMS log")}
      />
    </div>
  );
}
function App() {
  const { m, edit, now, online } = useDemo();
  const [mode, role] = useState("splash"),
    [tab, go] = useState("Home"),
    [tool, open] = useState(""),
    [phone, ring] = useState(""),
    [siren, sound] = useState(false);
  const a = active(m);
  const url = new URLSearchParams(window.location.search);
  const track = url.get("track"),
    invite = url.get("invite");
  const invited = m.contacts.find((c) => c.id === invite);
  const isUser = mode === "user";
  const screen = useRef<HTMLDivElement>(null);
  function enter() {
    sessionStorage.setItem(sessionKey, "otp-demo");
    role("user");
    go("Home");
  }
  function logout() {
    sessionStorage.removeItem(sessionKey);
    sound(false);
    open("");
    window.history.replaceState(null, "", "/");
    role("login");
  }
  function call(s: string) {
    open("");
    ring(s);
  }
  function toggle() {
    unlock();
    sound((v) => !v);
  }

  const destination = track
    ? "track"
    : invite
      ? "invite"
      : url.get("role") === "responder"
        ? "responder"
        : sessionStorage.getItem(sessionKey) === "otp-demo"
          ? "user"
          : "login";
  const urgent = !!(
    a ||
    m.fall ||
    m.countdown ||
    m.walk ||
    track ||
    invite ||
    destination === "responder"
  );
  useEffect(() => {
    if (mode !== "splash") return;
    if (urgent) {
      role(destination);
      return;
    }
    const id = setTimeout(
      () => role(destination),
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 350
        : 2350,
    );
    return () => clearTimeout(id);
  }, [mode, destination, urgent]);
  useEffect(() => {
    if (isUser && (m.countdown || m.fall)) {
      open("");
      ring("");
    }
  }, [isUser, m.countdown, m.fall]);
  useEffect(() => {
    if (!isUser || !a) return;
    go("Home");
    open("");
    ring("");
    if (a.silent) sound(false);
  }, [a?.id, isUser]);
  useEffect(() => {
    screen.current?.scrollTo(0, 0);
  }, [tab, mode, a?.id]);
  useEffect(() => {
    if (!siren) return;
    beep(m.volume, 660);
    const id = setInterval(() => beep(m.volume, 660), 620);
    return () => clearInterval(id);
  }, [siren, m.volume]);
  useEffect(() => {
    if (!isUser || !m.guard || !m.permissions.motion || a || m.fall) return;
    let free = 0,
      hits = 0,
      last = 0;
    function motionEvent(e: DeviceMotionEvent) {
      const g = e.accelerationIncludingGravity;
      if (!g || g.x == null || g.y == null || g.z == null) return;
      const mag = Math.hypot(g.x, g.y, g.z),
        t = Date.now(),
        limit = 32 - m.sensitivity * 0.15;
      if (mag < 3) free = free || t;
      else free = 0;
      if (mag > limit) {
        hits = t - last < 700 ? hits + 1 : 1;
        last = t;
      }
      if ((free && t - free > 300) || mag > limit * 1.7 || hits >= 3)
        edit((d) => {
          if (!active(d) && !d.fall) d.fall = t + 15000;
        });
    }
    window.addEventListener("devicemotion", motionEvent);
    return () => window.removeEventListener("devicemotion", motionEvent);
  }, [m.guard, m.permissions.motion, isUser, !!a, m.fall, m.sensitivity]);
  const header = isUser && (
    <header>
      <div className="brand">
        <Logo />
        SafeCircle
      </div>
      <button className="demo" onClick={() => open("Demo controls")}>
        <SlidersHorizontal size={16} />
        Demo
      </button>
    </header>
  );
  return (
    <div
      className={"shell " + (m.light ? "light" : "")}
      onPointerDownCapture={unlock}
      onKeyDownCapture={unlock}
    >
      <Banner />
      {!online && (
        <div className="offline">
          <WifiOff size={14} /> Offline · alerts queue on this device
        </div>
      )}
      {header}
      {siren && (
        <button className="stop" onClick={toggle}>
          ■ Stop siren
        </button>
      )}
      {isUser && a && tab !== "Home" && (
        <button className="stop" onClick={() => go("Home")}>
          SOS active · Return to alert
        </button>
      )}
      <div className="screen" ref={screen}>
        <AnimatePresence mode="wait">
          <motion.div
            className="page"
            key={mode + tab + (a?.id || "")}
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {mode === "splash" ? (
              <Launch finish={() => role(destination)} />
            ) : mode === "login" ? (
              <Login enter={enter} />
            ) : mode === "responder" ? (
              <Responder
                back={() => {
                  window.history.replaceState(null, "", "/");
                  enter();
                }}
                call={call}
              />
            ) : mode === "track" ? (
              <div className="stack">
                <h2>Shared location</h2>
                {m.shareUntil === Number(track) &&
                m.shareUntil > now &&
                m.permissions.location &&
                online ? (
                  <>
                    <MapView point={m.point} />
                    <p>
                      Simulated location · {m.user.name} ·{" "}
                      {duration(Math.ceil((m.shareUntil - now) / 1000))} left
                    </p>
                  </>
                ) : (
                  <p>Tracking link inactive.</p>
                )}
              </div>
            ) : mode === "invite" ? (
              <div className="stack">
                <h2>Circle invitation</h2>
                {!invited ? (
                  <p>Invitation expired.</p>
                ) : invited.verified ? (
                  <p>Verified · {invited.name}</p>
                ) : (
                  <Button
                    onClick={() =>
                      edit((d) => {
                        const c = d.contacts.find((x) => x.id === invite);
                        if (c) c.verified = true;
                      })
                    }
                  >
                    Accept as {invited.name}
                  </Button>
                )}
              </div>
            ) : tab === "Home" ? (
              a ? (
                <Active a={a} call={call} siren={siren} toggle={toggle} />
              ) : (
                <Home open={open} call={call} />
              )
            ) : tab === "Contacts" ? (
              <Contacts />
            ) : tab === "Map" ? (
              <div className="stack">
                <h1>Circle map</h1>
                <p>Indiranagar · Simulated GPS</p>
                <MapView point={m.permissions.location ? m.point : null} />
                <Button tone="blue" onClick={() => open("Share location")}>
                  Share live location <ArrowRight />
                </Button>
                <h3>Your circle</h3>
                {m.contacts
                  .filter((c) => c.verified)
                  .map((c) => (
                    <div className="row" key={c.id}>
                      <Avatar name={c.name} />
                      <b className="grow">{c.name}</b>
                      <small>Level {c.level}</small>
                    </div>
                  ))}
              </div>
            ) : tab === "Alerts" ? (
              <HistoryPage />
            ) : (
              <Profile open={open} logout={logout} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      {isUser && (
        <nav>
          {tabs.map(([label, Icon]) => (
            <button
              key={label}
              className={tab === label ? "selected" : ""}
              onClick={() => go(label)}
              aria-current={tab === label ? "page" : undefined}
            >
              <Icon size={21} />
              {label}
            </button>
          ))}
        </nav>
      )}
      {tool && (
        <Tools
          key={tool}
          name={tool}
          close={() => open("")}
          call={call}
          siren={siren}
          toggle={toggle}
          respondAs={() => {
            open("");
            role("responder");
          }}
        />
      )}
      {phone && <Call name={phone} end={() => ring("")} />}
      {isUser && !a && m.countdown > 0 && <Countdown />}
      {isUser && !a && m.fall > 0 && (
        <div className="takeover">
          <Activity size={52} className="warn" />
          <h1>Are you OK?</h1>
          <p>Motion detected · simulated SOS in</p>
          <div className="count">
            {Math.max(0, Math.ceil((m.fall - now) / 1000))}
          </div>
          <Button
            tone="safe"
            onClick={() =>
              edit((d) => {
                d.fall = 0;
              })
            }
          >
            I’m OK · Cancel
          </Button>
          <Button
            onClick={() =>
              edit((d) =>
                trigger(d, "Fall detected", Date.now(), false, !online),
              )
            }
          >
            Start SOS now
          </Button>
        </div>
      )}
    </div>
  );
}
export default function Page() {
  return (
    <main id="phone">
      <Provider>
        <App />
      </Provider>
    </main>
  );
}
