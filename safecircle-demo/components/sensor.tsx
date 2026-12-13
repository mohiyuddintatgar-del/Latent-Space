import { useEffect, useRef, useState } from "react";
import { useDemo } from "@/lib/store";
import { Button, Switch } from "./ui/core";
export function Sensor() {
  const { m, edit } = useDemo();
  const armed = m.guard && m.permissions.motion;
  const [status, message] = useState("");
  const [testing, setTesting] = useState(false);
  const [axes, read] = useState<number[] | null>(null);
  const stop = useRef(() => {});
  useEffect(() => () => stop.current(), []);
  function disable() {
    stop.current();
    setTesting(false);
    read(null);
    message("");
    edit((d) => {
      d.guard = false;
      d.permissions.motion = false;
    });
  }
  async function start(arm: boolean) {
    stop.current();
    setTesting(true);
    read(null);
    let done = false,
      last = 0;
    let timeout: ReturnType<typeof setTimeout>;
    function finish(text: string) {
      stop.current();
      setTesting(false);
      message(text);
    }
    function receive(e: DeviceMotionEvent) {
      const a = e.accelerationIncludingGravity;
      if (done || !a || ![a.x, a.y, a.z].every(Number.isFinite)) return;
      const values = [Number(a.x), Number(a.y), Number(a.z)];
      if (arm) {
        finish("Sensor connected · monitoring this tab");
        edit((d) => {
          d.guard = true;
          d.permissions.motion = true;
        });
        return;
      }
      if (Date.now() - last < 100) return;
      last = Date.now();
      read(values);
      message("Live readings · SOS disabled during test");
      clearTimeout(timeout);
      timeout = setTimeout(() => finish("Signal lost · try again"), 3000);
    }
    stop.current = () => {
      done = true;
      clearTimeout(timeout);
      window.removeEventListener("devicemotion", receive);
    };
    if (!window.isSecureContext)
      return finish(
        "Open the app over HTTPS on your phone to use motion sensors.",
      );
    const api = window.DeviceMotionEvent as typeof DeviceMotionEvent & {
      requestPermission?: () => Promise<string>;
    };
    if (!api) return finish("Motion sensors are unavailable in this browser.");
    message("Waiting for a sensor reading…");
    try {
      if (
        api.requestPermission &&
        (await api.requestPermission()) !== "granted"
      ) {
        if (!done)
          finish("Motion access denied. Check your browser permissions.");
        return;
      }
    } catch {
      if (!done) finish("Could not request motion access.");
      return;
    }
    if (done) return;
    window.addEventListener("devicemotion", receive);
    timeout = setTimeout(
      () =>
        finish("No readings received. Try a phone with motion access enabled."),
      4500,
    );
  }
  return (
    <>
      <Switch
        label="Motion sensor guard"
        checked={armed}
        onChange={(value) => (value ? start(true) : disable())}
      />
      <div className="card stack">
        <div className="row">
          <b>Accelerometer</b>
          <small>m/s²</small>
        </div>
        <div className="axisGrid">
          {["X", "Y", "Z"].map((label, i) => (
            <div key={label}>
              <small>{label}</small>
              <b>{axes ? axes[i].toFixed(1) : "—"}</b>
              <meter
                min="0"
                max="20"
                value={Math.min(20, Math.abs(axes?.[i] ?? 0))}
              />
            </div>
          ))}
        </div>
        <p role="status">
          {status ||
            (armed
              ? "Turn off guard to test the sensor."
              : "Gently tilt your phone during the test. No need to drop or shake it.")}
        </p>
        {!armed && (
          <Button
            onClick={() => {
              if (testing) {
                stop.current();
                setTesting(false);
                message(
                  axes ? "Test ended · readings captured" : "Test stopped",
                );
              } else start(false);
            }}
          >
            {testing ? "Stop test" : "Test phone sensor"}
          </Button>
        )}
      </div>
    </>
  );
}
