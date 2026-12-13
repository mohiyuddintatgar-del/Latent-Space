"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from "react";
import { Model, seed, active, advance, battery, move } from "./engine";
const key = "safecircle:ps04:v1";
let audio: AudioContext | undefined;
export function unlock() {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => {});
  } catch {}
}
export function beep(volume: number, frequency = 800) {
  if (!audio || audio.state !== "running" || !volume) return;
  const o = audio.createOscillator(),
    g = audio.createGain(),
    t = audio.currentTime;
  o.frequency.value = frequency;
  o.frequency.linearRampToValueAtTime(frequency * 1.35, t + 0.25);
  g.gain.value = 0;
  g.gain.linearRampToValueAtTime((0.12 * volume) / 100, t + 0.02);
  g.gain.linearRampToValueAtTime(0, t + 0.34);
  o.connect(g);
  g.connect(audio.destination);
  o.start();
  o.stop(t + 0.35);
}
type Store = {
  m: Model;
  edit: (fn: (v: Model) => void) => void;
  now: number;
  online: boolean;
  toast: (s: string) => void;
  erase: () => void;
};
const Context = createContext<Store | null>(null);
export const useDemo = () => useContext(Context)!;
export function Provider({ children }: { children: ReactNode }) {
  const [m, set] = useState<Model | null>(null),
    [now, time] = useState(0),
    [online, net] = useState(true),
    [msg, show] = useState("");
  const bus = useRef<BroadcastChannel | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  function toast(s: string) {
    show(s);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => show(""), 2800);
  }
  function read() {
    const s = localStorage.getItem(key);
    return s ? (JSON.parse(s) as Model) : seed(Date.now());
  }
  function edit(fn: (v: Model) => void) {
    const data = read(),
      before = JSON.stringify(data);
    fn(data);
    const after = JSON.stringify(data);
    if (before === after && localStorage.getItem(key)) return;
    try {
      localStorage.setItem(key, after);
      set(data);
      bus.current?.postMessage("update");
    } catch {
      toast("Storage full. Try a smaller photo.");
    }
  }
  function erase() {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
    bus.current?.postMessage("delete");
    location.replace("/");
  }
  useEffect(() => {
    const sync = () => {
      if (!localStorage.getItem(key)) {
        sessionStorage.removeItem(key);
        location.replace("/");
        return;
      }
      set(read());
    };
    const storage = (e: StorageEvent) => {
      if (e.key === key) sync();
    };
    if (typeof BroadcastChannel !== "undefined") {
      bus.current = new BroadcastChannel(key);
      bus.current.onmessage = sync;
    }
    window.addEventListener("storage", storage);
    const initial = read();
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(initial));
    set(initial);
    function tick() {
      const t = Date.now();
      time(t);
      net(navigator.onLine);
      edit((d) => {
        if (t - d.autoDrop >= 60000) {
          d.autoDrop = t;
          battery(d, d.battery - 1, t, !navigator.onLine);
        }
        if (
          d.shareUntil > t &&
          t - d.point.at >= 3000 &&
          d.permissions.location &&
          !active(d)
        )
          move(d, t);
        advance(d, t, !navigator.onLine);
      });
    }
    tick();
    const loop = setInterval(tick, 500);
    window.addEventListener("online", tick);
    window.addEventListener("offline", tick);
    return () => {
      clearInterval(loop);
      window.removeEventListener("online", tick);
      window.removeEventListener("offline", tick);
      window.removeEventListener("storage", storage);
      bus.current?.close();
    };
  }, []);
  const a = m && active(m);
  useEffect(() => {
    if (a && a.level > 1) toast("Escalated to level " + a.level);
  }, [a?.level, a?.id]);
  if (!m)
    return (
      <div className="loading" aria-label="Loading">
        <i />
        <i />
        <i />
      </div>
    );
  return (
    <Context.Provider
      value={{ m, edit, now, online: online && !m.offline, toast, erase }}
    >
      {children}
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </Context.Provider>
  );
}
export const sessionKey = key;
