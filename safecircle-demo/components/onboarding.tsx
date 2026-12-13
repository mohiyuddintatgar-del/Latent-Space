import { Dusk } from "./dusk";
import { useState, useRef, useEffect } from "react";
import {
  getCountries,
  getCountryCallingCode,
  isValidPhoneNumber,
  CountryCode,
} from "libphonenumber-js";
import {
  ArrowRight,
  ChevronDown,
  Camera,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { useDemo } from "@/lib/store";
import { Permissions, User } from "@/lib/engine";
import { Button, Logo, Sheet, Steps, Switch, Avatar } from "./ui/core";

export function Policy({
  privacy,
  close,
}: {
  privacy: boolean;
  close: () => void;
}) {
  return (
    <Sheet title={privacy ? "Privacy Policy" : "Terms"} close={close}>
      <small>Sample policy · HackIgnite 1.0</small>
      {privacy ? (
        <>
          <h3>What this demo stores</h3>
          <p>
            Profile details, a compressed photo, permissions, contacts,
            simulated positions, messages, demo PIN and incident history stay in
            local storage in this browser. Tab login state lasts for the
            session. Use fictional information only.
          </p>
          <h3>Sharing and retention</h3>
          <p>
            Tabs on this origin can read the same data. Contact controls filter
            the simulation display and are not a security boundary. No SMS,
            calls, GPS requests or remote analytics occur. Motion readings are
            evaluated in memory only. Exported reports and copied links are
            under your control.
          </p>
          <h3>Your choices</h3>
          <p>
            Change consent or delete your local account in Profile. Clearing
            browser data also resets this prototype. For questions, ask the demo
            operator.
          </p>
        </>
      ) : (
        <>
          <h3>Demonstration only</h3>
          <p>
            SafeCircle is a student prototype. Its alerts, verification codes,
            contacts, services, addresses, routes and estimates are simulated.
            It cannot request assistance or reach real responders. Do not rely
            on it in emergencies.
          </p>
          <h3>Acceptable use</h3>
          <p>
            Only enter fictional data. Use the demo with consenting
            participants. Do not impersonate anyone or use the prototype to
            monitor others. You can exit at any time.
          </p>
          <h3>Availability</h3>
          <p>
            Timers require an open tab. Sleep, background throttling or storage
            limits can delay or prevent actions. Data may be cleared when the
            session environment is reset. No response time or service is
            guaranteed.
          </p>
        </>
      )}
      <Button onClick={close}>Close</Button>
    </Sheet>
  );
}
export function Consents() {
  const { m, edit } = useDemo();
  const names: Record<keyof Permissions, string> = {
    location: "Location sharing",
    battery: "Battery sharing",
    contacts: "Contact access",
    motion: "Motion sensing",
    notifications: "Notifications & sounds",
    ping: "SMS auto-reply",
  };
  return (
    <div className="card">
      {(Object.keys(names) as (keyof Permissions)[]).map((k) => (
        <Switch
          key={k}
          label={names[k]}
          checked={m.permissions[k]}
          onChange={(b) =>
            edit((d) => {
              d.permissions[k] = b;
              if (k === "motion" && !b) d.guard = false;
              if (k === "location" && !b) d.shareUntil = 0;
            })
          }
        />
      ))}
    </div>
  );
}
const regions = new Intl.DisplayNames(["en"], { type: "region" });
const flag = (c: string) =>
  Array.from(c, (l) => String.fromCodePoint(127397 + l.charCodeAt(0))).join("");
export function Login({ enter }: { enter: () => void }) {
  const { edit, now } = useDemo();
  const [step, set] = useState(1),
    [country, choose] = useState<CountryCode>("IN"),
    [phone, number] = useState(""),
    [agreed, agree] = useState(false),
    [modal, open] = useState(""),
    [query, search] = useState(""),
    [otp, code] = useState<string[]>(Array(6).fill("")),
    [resend, reset] = useState(0),
    [error, warn] = useState("");
  const inputs = useRef<Array<HTMLInputElement | null>>([]);
  const sample = country === "IN" && phone === "9000000000";
  const valid =
    country === "IN"
      ? /^[6-9]\d{9}$/.test(phone)
      : isValidPhoneNumber(phone, country);
  const dial = "+" + getCountryCallingCode(country);
  useEffect(() => {
    if (step === 2) inputs.current[0]?.focus();
  }, [step, resend]);
  function send() {
    reset(Date.now() + 30000);
    code(Array(6).fill(""));
    warn("");
    set(2);
  }
  function fill(i: number, s: string) {
    const digits = s.replace(/\D/g, "").slice(0, 6 - i);
    const next = [...otp];
    if (!digits) next[i] = "";
    else digits.split("").forEach((x, j) => (next[i + j] = x));
    code(next);
    warn("");
    inputs.current[Math.min(5, i + digits.length)]?.focus();
  }
  return (
    <div className={"stack login " + (step <= 2 ? "access" : "")}>
      {step <= 2 && <Dusk />}
      <div className="brand">
        <Logo />
        SafeCircle
      </div>
      {step > 2 && <Steps n={step} />}{" "}
      {step <= 2 && (
        <div className="accessHead">
          <h1>{step === 1 ? "Sign in to SafeCircle" : "Verify your number"}</h1>
          <p>
            {step === 1
              ? "Use a fictional number for this demo."
              : "Enter the six-digit code for " + dial + " " + phone + "."}
          </p>
        </div>
      )}
      <div className={step <= 2 ? "accessCard stack" : "stack"} key={step}>
        {step === 1 ? (
          <>
            <div>
              <div className="row">
                <label htmlFor="phoneNumber">Mobile number</label>
                <button
                  className="sampleLink"
                  onClick={() => {
                    choose("IN");
                    number("9000000000");
                  }}
                >
                  Use demo number
                </button>
              </div>
              <div className="flex gap-2">
                <button className="country" onClick={() => open("Country")}>
                  {flag(country)} {dial}
                  <ChevronDown size={14} />
                </button>
                <input
                  id="phoneNumber"
                  type="tel"
                  autoComplete="off"
                  value={phone}
                  placeholder="Enter mobile number"
                  inputMode="numeric"
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && valid && agreed) send();
                  }}
                  maxLength={country === "IN" ? 10 : 15}
                  onChange={(e) => number(e.target.value.replace(/\D/g, ""))}
                />
              </div>
              <small className={phone && !valid ? "warn" : ""}>
                {country === "IN"
                  ? "10 digits, starting with 6–9"
                  : regions.of(country) + " · enter a valid national number"}
              </small>
            </div>
            <div className="agree">
              <input
                type="checkbox"
                aria-label="Agree to the Terms and Privacy Policy"
                id="agree"
                checked={agreed}
                onChange={(e) => agree(e.target.checked)}
              />
              <div>
                <label htmlFor="agree">I agree to the </label>
                <button onClick={() => open("Terms")}>Terms</button> and{" "}
                <button onClick={() => open("Privacy")}>Privacy Policy</button>
              </div>
            </div>
            <Button tone="blue" disabled={!valid || !agreed} onClick={send}>
              Send OTP <ArrowRight />
            </Button>
            <div className="authHint">
              <ShieldCheck size={16} />{" "}
              {sample
                ? "Demo profile selected · OTP required"
                : "Simulated verification · No SMS sent"}
            </div>
            {modal === "Country" ? (
              <Sheet title="Choose country" close={() => open("")}>
                <input
                  placeholder="Search country or dial code"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {getCountries()
                  .filter((c) =>
                    (regions.of(c) + " +" + getCountryCallingCode(c))
                      .toLowerCase()
                      .includes(query.toLowerCase()),
                  )
                  .map((c) => (
                    <button
                      className="row w-full"
                      key={c}
                      onClick={() => {
                        choose(c);
                        number("");
                        open("");
                        search("");
                      }}
                    >
                      {flag(c)} {regions.of(c)}{" "}
                      <small>+{getCountryCallingCode(c)}</small>
                    </button>
                  ))}
              </Sheet>
            ) : (
              modal && (
                <Policy privacy={modal === "Privacy"} close={() => open("")} />
              )
            )}
          </>
        ) : step === 2 ? (
          <>
            <div className="row">
              <b>Verification code</b>
              <button className="sampleLink" onClick={() => set(1)}>
                Edit number
              </button>
            </div>
            <div className="otp">
              {otp.map((v, i) => (
                <input
                  key={i}
                  aria-label={"Digit " + (i + 1)}
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  inputMode="numeric"
                  value={v}
                  ref={(el) => {
                    inputs.current[i] = el;
                  }}
                  onFocus={(e) => e.target.select()}
                  onKeyDown={(e) => {
                    if (e.key === "Backspace" && !v)
                      inputs.current[i - 1]?.focus();
                  }}
                  onChange={(e) => fill(i, e.target.value)}
                  onPaste={(e) => {
                    e.preventDefault();
                    fill(i, e.clipboardData.getData("text"));
                  }}
                />
              ))}
            </div>
            <div className="authHint">
              <Smartphone size={16} /> Demo OTP <strong>123456</strong>
            </div>
            {error && (
              <p role="alert" className="warn">
                {error}
              </p>
            )}
            <Button
              tone="blue"
              disabled={!agreed || otp.join("").length !== 6}
              onClick={() => {
                if (Date.now() > resend + 90000)
                  return warn("Code expired. Request a new code.");
                if (otp.join("") !== "123456") {
                  code(Array(6).fill(""));
                  inputs.current[0]?.focus();
                  return warn("Incorrect code. Try the demo code above.");
                }
                if (sample) {
                  enter();
                  return;
                }
                edit((d) => {
                  d.user.phone = dial + " " + phone;
                });
                set(3);
              }}
            >
              Verify & continue <ArrowRight />
            </Button>
            <Button disabled={now < resend} onClick={send}>
              Resend code{" "}
              {now < resend &&
                "in " + Math.min(30, Math.ceil((resend - now) / 1000)) + "s"}
            </Button>
          </>
        ) : step === 3 ? (
          <>
            <h1>You decide what to share</h1>
            <p>
              These permissions control the simulation. You can change them
              anytime.
            </p>
            <Consents />
            <Button tone="blue" onClick={() => set(4)}>
              Continue <ArrowRight />
            </Button>
          </>
        ) : (
          <ProfileForm done={enter} onboarding />
        )}
      </div>
    </div>
  );
}
export function ProfileForm({
  done,
  onboarding = false,
}: {
  done: () => void;
  onboarding?: boolean;
}) {
  const { m, edit, toast } = useDemo();
  const [u, change] = useState<User>({
    ...m.user,
    ...(onboarding
      ? {
          name: "",
          photo: "",
          dob: "",
          blood: "Unknown",
          allergies: "",
          conditions: "",
          meds: "",
          address: "",
          note: "",
        }
      : {}),
  });
  async function photo(file: File) {
    try {
      const img = await createImageBitmap(file);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 180;
      const s = Math.min(img.width, img.height);
      canvas
        .getContext("2d")!
        .drawImage(
          img,
          (img.width - s) / 2,
          (img.height - s) / 2,
          s,
          s,
          0,
          0,
          180,
          180,
        );
      img.close();
      const photo = canvas.toDataURL("image/jpeg", 0.8);
      change((v) => ({ ...v, photo }));
    } catch {
      toast("Choose a valid image");
    }
  }
  const fields: Partial<Record<keyof User, string>> = {
    name: "Full name",
    dob: "Date of birth",
    blood: "Blood group",
    allergies: "Allergies",
    conditions: "Medical conditions",
    meds: "Medications",
    address: "Home address",
    note: "Emergency note",
    language: "Preferred language",
  };
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        if (u.name.trim()) {
          edit((d) => {
            d.user = { ...u, name: u.name.trim() };
          });
          done();
        }
      }}
    >
      <h2>{onboarding ? "Create profile" : "Edit profile"}</h2>
      <small>Use fictional details for this local demo.</small>
      <label className="row">
        <Avatar name={u.name} photo={u.photo} />
        <Camera />
        Choose photo
        <input
          hidden
          type="file"
          accept="image/*"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void photo(f);
          }}
        />
      </label>
      {(Object.keys(fields) as (keyof User)[]).map((k) => (
        <label key={k}>
          {fields[k]}
          {k === "blood" || k === "language" ? (
            <select
              value={u[k]}
              onChange={(e) => change({ ...u, [k]: e.target.value })}
            >
              {(k === "blood"
                ? ["Unknown", "A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
                : ["English", "Hindi", "Kannada", "Marathi", "Tamil", "Telugu"]
              ).map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          ) : (
            <input
              maxLength={120}
              required={k === "name"}
              type={k === "dob" ? "date" : "text"}
              max={
                k === "dob" ? new Date().toISOString().slice(0, 10) : undefined
              }
              value={u[k]}
              onChange={(e) => change({ ...u, [k]: e.target.value })}
            />
          )}
        </label>
      ))}
      <Button type="submit" tone="blue" disabled={!u.name.trim()}>
        Save profile
      </Button>
    </form>
  );
}
