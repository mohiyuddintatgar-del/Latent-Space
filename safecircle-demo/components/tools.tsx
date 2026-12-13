import { Sensor } from "./sensor";
import { useState } from "react";
import {
  KeyRound,
  PhoneIncoming,
  Volume2,
  LogOut,
  Trash2,
  Info,
  FileText,
  MessageCircle,
  MapPin,
  Activity,
  Copy,
  BatteryCharging,
  Phone,
  CheckCircle2,
} from "lucide-react";
import { useDemo, beep } from "@/lib/store";
import { active, clock, trigger, respond, battery, move } from "@/lib/engine";
import { Sheet, Button, Avatar, Switch, Item } from "./ui/core";
import { Policy, Consents, ProfileForm } from "./onboarding";
import { Medical, Thread } from "./records";
import { duration } from "./sos";
export function Profile({
  open,
  logout,
}: {
  open: (s: string) => void;
  logout: () => void;
}) {
  const { m, edit } = useDemo();
  return (
    <div className="stack">
      <h1>Profile</h1>
      <div className="card">
        <div className="row">
          <Avatar name={m.user.name} photo={m.user.photo} />
          <div className="grow">
            <h3>{m.user.name}</h3>
            <small>
              {m.user.language} · {m.user.blood}
            </small>
          </div>
          <Button onClick={() => open("Edit profile")}>Edit</Button>
        </div>
      </div>
      <Medical />
      <div className="card">
        <label>
          Escalate after
          <select
            value={m.timeout}
            onChange={(e) =>
              edit((d) => {
                d.timeout = Number(e.target.value);
              })
            }
          >
            {[30, 60, 120].map((v) => (
              <option key={v} value={v}>
                {v} seconds
              </option>
            ))}
          </select>
        </label>
        <Switch
          label="Light theme"
          checked={m.light}
          onChange={(b) =>
            edit((d) => {
              d.light = b;
            })
          }
        />
        <Switch
          label="Auto-alert at 5% battery"
          checked={m.low}
          onChange={(b) =>
            edit((d) => {
              d.low = b;
            })
          }
        />
        <Item
          icon={<KeyRound />}
          label="SOS cancellation PIN"
          onClick={() => open("Change PIN")}
        />
        <Item
          icon={<PhoneIncoming />}
          label="Fake call setup"
          detail={m.caller}
          onClick={() => open("Fake call")}
        />
        <Item
          icon={<Volume2 />}
          label="Sound & siren"
          detail={m.volume + "%"}
          onClick={() => open("Siren")}
        />
        <Item
          icon={<MessageCircle />}
          label="SMS auto-replies"
          onClick={() => open("SMS log")}
        />
      </div>
      <h2>Permissions</h2>
      <Consents />
      <div className="card">
        {["About", "Terms", "Privacy", "Clear history", "Delete account"].map(
          (x) => (
            <Item
              key={x}
              icon={
                x === "About" ? (
                  <Info />
                ) : x === "Terms" || x === "Privacy" ? (
                  <FileText />
                ) : (
                  <Trash2 />
                )
              }
              label={x}
              onClick={() => open(x)}
            />
          ),
        )}
      </div>
      <Button onClick={logout}>
        <LogOut /> Log out
      </Button>
    </div>
  );
}
export function Tools({
  name,
  close,
  call,
  siren,
  toggle,
  respondAs,
}: {
  name: string;
  close: () => void;
  call: (x: string) => void;
  siren: boolean;
  toggle: () => void;
  respondAs: () => void;
}) {
  const { m, edit, toast, now, erase, online } = useDemo();
  const [value, put] = useState(""),
    [minutes, choose] = useState(5),
    [caller, rename] = useState(m.caller);
  const url = location.origin + "/?track=" + m.shareUntil;
  function finish(msg: string) {
    close();
    toast(msg);
  }
  function check() {
    edit((d) => {
      d.walk = 0;
      d.lastCheck = Date.now();
      d.messages.push({ at: Date.now(), text: "Check-in · I am safe" });
    });
    finish("Check-in saved · simulated SMS sent");
  }
  if (name === "Privacy" || name === "Terms")
    return <Policy privacy={name === "Privacy"} close={close} />;
  if (name === "Edit profile")
    return (
      <Sheet title="Your details" close={close}>
        <ProfileForm done={close} />
      </Sheet>
    );
  return (
    <Sheet title={name} close={close}>
      {name === "Demo controls" && (
        <>
          <p>
            Open a second tab in this browser. Arm audio there to hear incoming
            alerts.
          </p>
          <a
            className="btn primary"
            href="/?role=responder"
            target="_blank"
            rel="noreferrer"
          >
            Open responder tab ↗
          </a>
          <Button onClick={respondAs}>Switch to responder</Button>
          <div className="grid grid-cols-2 gap-2">
            <Button
              disabled={!active(m)?.sent || !online}
              onClick={() => {
                edit((d) => {
                  const c = d.contacts.find(
                    (c) =>
                      c.verified &&
                      active(d)?.responses[c.id] &&
                      active(d)?.responses[c.id].status !== "Passed",
                  );
                  if (c) respond(d, c.id, "Acknowledged", Date.now());
                });
                close();
              }}
            >
              Simulate ACK
            </Button>
            <Button
              disabled={!!active(m)?.ack}
              onClick={() => {
                edit((d) => {
                  d.timeout = 30;
                  const a = active(d);
                  if (a) {
                    a.timeout = 30;
                    a.log.push({
                      at: Date.now(),
                      text: "Demo · no response, 30s intervals",
                    });
                  } else trigger(d, d.kind, Date.now(), false, !online);
                });
                finish("No response · 30s intervals");
              }}
            >
              No response
            </Button>
            <Button
              onClick={() => {
                edit((d) =>
                  battery(d, d.battery <= 5 ? 86 : 5, Date.now(), !online),
                );
                close();
              }}
            >
              <BatteryCharging />
              {m.battery <= 5 ? "Recharge" : "Drop to 5%"}
            </Button>
            <Button
              onClick={() => {
                edit((d) => {
                  move(d, Date.now() + 30000);
                  d.point.at = Date.now();
                  const a = active(d);
                  if (a && d.permissions.location && online) a.point = d.point;
                });
                finish("GPS moved · simulated");
              }}
            >
              <MapPin /> Move GPS
            </Button>
            <Button
              disabled={!!active(m)}
              onClick={() => {
                edit((d) => {
                  d.fall = Date.now() + 15000;
                });
                close();
              }}
            >
              Simulate fall
            </Button>
            <Button
              disabled={
                !active(m) ||
                active(m)?.level === 3 ||
                !!active(m)?.ack ||
                !online
              }
              onClick={() => {
                edit((d) => {
                  const a = active(d);
                  if (a?.sent && a.level < 3)
                    a.sent = Date.now() - a.timeout * a.level * 1000;
                });
                finish("Timer advanced");
              }}
            >
              Skip interval
            </Button>
          </div>
          <Switch
            label="Simulate offline"
            checked={m.offline}
            onChange={(b) =>
              edit((d) => {
                d.offline = b;
              })
            }
          />
          <small>
            Skip interval accelerates the current demo only. Keep a tab open for
            timers.
          </small>
        </>
      )}
      {name === "Motion guard" && (
        <>
          <Activity className="blue" size={38} />
          <p>
            While this tab is open, sudden shaking, an impact or sustained free
            fall starts a 15-second check. This is experimental.
          </p>
          <Sensor />
          <label>
            Sensitivity · {m.sensitivity}%
            <input
              type="range"
              value={m.sensitivity}
              onChange={(e) =>
                edit((d) => {
                  d.sensitivity = Number(e.target.value);
                })
              }
            />
          </label>
          <Button
            tone="blue"
            disabled={!!active(m)}
            onClick={() => {
              edit((d) => {
                d.fall = Date.now() + 15000;
              });
              close();
            }}
          >
            Simulate fall
          </Button>
        </>
      )}
      {name === "Fake call" && (
        <>
          <label>
            Caller name
            <input
              maxLength={40}
              value={caller}
              onChange={(e) => rename(e.target.value)}
            />
          </label>
          <Button
            disabled={!caller.trim()}
            onClick={() => {
              edit((d) => {
                d.caller = caller;
              });
              finish("Caller saved");
            }}
          >
            Save caller
          </Button>
          <Button
            disabled={!caller.trim()}
            tone="safe"
            onClick={() => {
              edit((d) => {
                d.caller = caller;
              });
              call("Incoming · " + caller);
            }}
          >
            <Phone /> Ring now
          </Button>
        </>
      )}
      {name === "Safe walk" && (
        <>
          {m.walk ? (
            <>
              <h1>{duration(Math.max(0, Math.ceil((m.walk - now) / 1000)))}</h1>
              <Button onClick={check}>Check in now</Button>
            </>
          ) : (
            <>
              <label>
                Check-in deadline
                <select
                  value={minutes}
                  onChange={(e) => choose(Number(e.target.value))}
                >
                  {[0.25, 1, 5, 10, 20, 30, 60].map((n) => (
                    <option key={n} value={n}>
                      {n === 0.25 ? "15 seconds · demo" : n + " minutes"}
                    </option>
                  ))}
                </select>
              </label>
              <p>
                Miss the deadline and a simulated SOS will start automatically.
                Keep a tab open.
              </p>
              <Button
                tone="blue"
                onClick={() => {
                  edit((d) => {
                    d.walk = Date.now() + minutes * 60000;
                  });
                  finish("Safe walk started");
                }}
              >
                Start walk
              </Button>
            </>
          )}
        </>
      )}
      {name === "Check-in" && (
        <>
          <p>
            {m.lastCheck
              ? "Last check-in · " + clock(m.lastCheck)
              : "Send a simulated safety update to your trusted circle."}
          </p>
          <Button tone="safe" onClick={check}>
            <CheckCircle2 /> I’m safe · Check in
          </Button>
        </>
      )}
      {name === "Share location" && (
        <>
          {!m.permissions.location ? (
            <p>Enable location sharing in Profile.</p>
          ) : m.shareUntil > now ? (
            <>
              <p>
                Same browser only · expires in{" "}
                {duration(Math.ceil((m.shareUntil - now) / 1000))}
              </p>
              <input
                aria-label="Tracking link"
                value={url}
                readOnly
                onFocus={(e) => e.target.select()}
              />
              <Button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(url);
                    toast("Link copied");
                  } catch {
                    toast("Select and copy the link above");
                  }
                }}
              >
                <Copy /> Copy tracking link
              </Button>
              <a
                className="btn primary"
                target="_blank"
                rel="noreferrer"
                href={url}
              >
                Open tracking tab ↗
              </a>
              <Button
                onClick={() =>
                  edit((d) => {
                    d.shareUntil = 0;
                  })
                }
              >
                Stop sharing
              </Button>
            </>
          ) : (
            <>
              <p>
                Share a moving simulated point in another tab of this browser
                for 15 minutes.
              </p>
              <Button
                tone="blue"
                onClick={() =>
                  edit((d) => {
                    d.shareUntil = Date.now() + 900000;
                  })
                }
              >
                Create tracking link
              </Button>
            </>
          )}
        </>
      )}
      {name === "Siren" && (
        <>
          <label>
            Volume · {m.volume}%
            <input
              type="range"
              min="0"
              max="75"
              value={m.volume}
              onChange={(e) =>
                edit((d) => {
                  d.volume = Number(e.target.value);
                })
              }
            />
          </label>
          <Button onClick={() => beep(m.volume)}>Preview beep</Button>
          <Button tone={siren ? "red" : "blue"} onClick={toggle}>
            {siren ? "Stop siren" : "Start siren"}
          </Button>
        </>
      )}
      {name === "SMS log" && (
        <>
          <Switch
            label="Allow auto-reply"
            checked={m.permissions.ping}
            onChange={(b) =>
              edit((d) => {
                d.permissions.ping = b;
              })
            }
          />
          <Thread />
        </>
      )}
      {name === "Change PIN" && (
        <>
          <label>
            New four-digit demo PIN
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              value={value}
              onChange={(e) => put(e.target.value)}
            />
          </label>
          <Button
            disabled={!/^\d{4}$/.test(value)}
            onClick={() => {
              edit((d) => {
                d.pin = value;
              });
              finish("PIN updated");
            }}
          >
            Save PIN
          </Button>
        </>
      )}
      {name === "About" && (
        <>
          <h3>SafeCircle · HackIgnite 1.0</h3>
          <p>
            PS04 · Personal emergency SOS and trusted responder coordination. A
            local simulation with no external emergency connections.
          </p>
          <p>
            Triple-tap the power icon within two seconds for a silent alert. Use
            fictional details only.
          </p>
        </>
      )}
      {name === "Clear history" && (
        <>
          <p>Remove all resolved alerts and SMS logs from this browser?</p>
          <Button
            tone="red"
            onClick={() => {
              edit((d) => {
                d.alerts = d.alerts.filter((a) => !a.end);
                d.messages = [];
              });
              finish("History cleared");
            }}
          >
            Clear history
          </Button>
        </>
      )}
      {name === "Delete account" && (
        <>
          <p>
            Remove this demo profile, contacts and history across tabs and
            return to the fictional sample. Type DELETE to confirm.
          </p>
          <input
            value={value}
            onChange={(e) => put(e.target.value)}
            placeholder="DELETE"
          />
          <Button
            tone="red"
            disabled={value !== "DELETE" || !!active(m)}
            onClick={erase}
          >
            Delete local account
          </Button>
        </>
      )}
    </Sheet>
  );
}
