import { useState } from "react";
import {
  BadgeCheck,
  Plus,
  PenLine,
  Trash2,
  Send,
  Download,
  History,
} from "lucide-react";
import { Contact, Alert, clock, ping } from "@/lib/engine";
import { useDemo } from "@/lib/store";
import { Button, Sheet, Avatar, Switch } from "./ui/core";
export function Contacts() {
  const { m, edit, toast } = useDemo();
  const [draft, set] = useState<Contact | null>(null),
    [invite, send] = useState(""),
    [remove, del] = useState(false);
  const invited = m.contacts.find((c) => c.id === invite);
  function close() {
    set(null);
    del(false);
  }
  return (
    <div className="stack">
      <div className="row">
        <h1>Trusted circle</h1>
        <Button
          tone="blue"
          onClick={() =>
            set({
              id: Date.now().toString(),
              name: "",
              relation: "",
              level: 1,
              phone: "",
              location: true,
              battery: true,
              medical: false,
              verified: false,
            })
          }
        >
          <Plus /> Add
        </Button>
      </div>
      <p>
        Only verified contacts receive simulated alerts. Level 1 responds first.
      </p>
      {!m.permissions.contacts && (
        <div className="notice">
          Device contacts disabled. Manage demo contacts manually.
        </div>
      )}
      {[...m.contacts]
        .sort((a, b) => a.level - b.level)
        .map((c) => (
          <div className="card" key={c.id}>
            <div className="row">
              <Avatar name={c.name} />
              <div className="grow">
                <strong>
                  {c.name}{" "}
                  {c.verified && (
                    <BadgeCheck
                      aria-label="Verified"
                      className="inline text-blue-400"
                      size={17}
                    />
                  )}
                </strong>
                <small>
                  {c.relation} · Level {c.level}
                </small>
                <small>{c.phone}</small>
              </div>
              <button
                className="icon"
                aria-label={"Edit " + c.name}
                onClick={() => set({ ...c })}
              >
                <PenLine size={18} />
              </button>
            </div>
            {!c.verified && (
              <Button className="w-full mt-2" onClick={() => send(c.id)}>
                <Send /> Invite by simulated SMS
              </Button>
            )}
          </div>
        ))}
      {draft && (
        <Sheet
          title={remove ? "Remove contact?" : "Contact details"}
          close={close}
        >
          {remove ? (
            <>
              <p>Remove {draft.name} from future alerts?</p>
              <Button
                tone="red"
                onClick={() => {
                  edit((d) => {
                    d.contacts = d.contacts.filter((c) => c.id !== draft.id);
                  });
                  close();
                }}
              >
                Confirm removal
              </Button>
            </>
          ) : (
            <form
              className="stack"
              onSubmit={(e) => {
                e.preventDefault();
                const saved = {
                  ...draft,
                  verified:
                    draft.verified &&
                    m.contacts.find((c) => c.id === draft.id)?.phone ===
                      draft.phone,
                };
                edit((d) => {
                  d.contacts = d.contacts
                    .filter((c) => c.id !== saved.id)
                    .concat(saved);
                });
                close();
                if (!saved.verified) send(saved.id);
              }}
            >
              {(["name", "phone", "relation"] as const).map((k) => (
                <label key={k}>
                  {k === "relation"
                    ? "Relationship"
                    : k === "name"
                      ? "Name"
                      : "Phone"}
                  <input
                    required
                    maxLength={36}
                    type={k === "phone" ? "tel" : "text"}
                    value={draft[k]}
                    onChange={(e) => set({ ...draft, [k]: e.target.value })}
                  />
                </label>
              ))}
              <label>
                Alert priority
                <select
                  value={draft.level}
                  onChange={(e) =>
                    set({
                      ...draft,
                      level: Number(e.target.value) as Contact["level"],
                    })
                  }
                >
                  <option value="1">1 · Primary</option>
                  <option value="2">2 · Secondary</option>
                  <option value="3">3 · Nearby</option>
                </select>
              </label>
              {(["location", "battery", "medical"] as const).map((k) => (
                <Switch
                  label={"Share " + k + (k === "medical" ? " information" : "")}
                  key={k}
                  checked={draft[k]}
                  onChange={(b) => set({ ...draft, [k]: b })}
                />
              ))}
              <Button
                type="submit"
                disabled={
                  !draft.name.trim() ||
                  !draft.relation.trim() ||
                  !/^\+?[\d -]{7,20}$/.test(draft.phone) ||
                  draft.phone.replace(/\D/g, "").length < 7
                }
                tone="blue"
              >
                Save contact
              </Button>
              {m.contacts.some((c) => c.id === draft.id) && (
                <Button onClick={() => del(true)}>
                  <Trash2 /> Delete contact
                </Button>
              )}
            </form>
          )}
        </Sheet>
      )}
      {invited && (
        <Sheet title="Simulated SMS invitation" close={() => send("")}>
          <p>
            To {invited.name} · {invited.phone}
          </p>
          <div className="bubble">
            Join {m.user.name}’s trusted circle.{" "}
            <a
              className="block underline"
              href={"/?invite=" + invited.id}
              target="_blank"
              rel="noreferrer"
            >
              Accept invitation in a new tab
            </a>
          </div>
          <Button
            tone="blue"
            onClick={() => {
              edit((d) => {
                const c = d.contacts.find((x) => x.id === invite);
                if (c) c.verified = true;
              });
              send("");
              toast("Contact verified");
            }}
          >
            Simulate acceptance
          </Button>
        </Sheet>
      )}
    </div>
  );
}
export function Timeline({ a }: { a: Alert }) {
  return (
    <div className="timeline">
      {[...a.log].reverse().map((l, i) => (
        <div key={i}>
          <small>{clock(l.at)}</small>
          {l.text}
        </div>
      ))}
    </div>
  );
}
function save(data: Blob, name: string) {
  const url = URL.createObjectURL(data),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
export function HistoryPage() {
  const { m } = useDemo();
  const [selected, select] = useState("");
  const a = m.alerts.find((x) => x.id === selected);
  async function pdf() {
    const { PDFDocument, StandardFonts } = await import("pdf-lib");
    const doc = await PDFDocument.create(),
      font = await doc.embedFont(StandardFonts.Helvetica);
    let page = doc.addPage(),
      y = 795;
    function line(s: string, size = 11) {
      for (const part of s.replace(/[^ -~]/g, " ").match(/.{1,78}/g) ?? []) {
        if (y < 50) {
          page = doc.addPage();
          y = 795;
        }
        page.drawText(part, { font, size, x: 38, y });
        y -= size + 7;
      }
    }
    line("SafeCircle  /  Simulation report", 20);
    for (const a of m.alerts) {
      y -= 10;
      line(a.id + "  " + a.type + "  " + (a.end ? "Resolved" : "Active"), 14);
      line(
        new Date(a.start).toISOString() +
          "   Level " +
          a.level +
          "   " +
          (a.ack
            ? a.by + " in " + Math.round((a.ack - a.start) / 1000) + "s"
            : "No acknowledgement"),
      );
      for (const l of a.log) line(clock(l.at) + "  " + l.text);
    }
    save(
      new Blob([new Uint8Array(await doc.save())], { type: "application/pdf" }),
      "safecircle.pdf",
    );
  }
  return (
    <div className="stack">
      <h1>Alert history</h1>
      <div className="grid grid-cols-2 gap-3">
        <Button onClick={pdf}>
          <Download /> PDF
        </Button>
        <Button
          onClick={() =>
            save(
              new Blob([JSON.stringify(m.alerts, null, 2)], {
                type: "application/json",
              }),
              "safecircle.json",
            )
          }
        >
          <Download /> JSON
        </Button>
      </div>
      {!m.alerts.length && <p>No alerts yet.</p>}
      {m.alerts.map((x) => (
        <button
          className="card text-left"
          key={x.id}
          onClick={() => select(x.id)}
        >
          <div className="row">
            <strong>{x.type}</strong>
            <span className={x.end ? "green" : "red"}>
              {x.end ? "Resolved" : "Active"}
            </span>
          </div>
          <small>
            {new Date(x.start).toLocaleString()} · Level {x.level}
          </small>
          <div className="row">
            <History size={17} />
            {x.ack
              ? x.by +
                " responded in " +
                Math.round((x.ack - x.start) / 1000) +
                "s"
              : "No acknowledgement"}
          </div>
        </button>
      ))}
      {a && (
        <Sheet title={a.type + " · Level " + a.level} close={() => select("")}>
          <small>{a.id}</small>
          <Timeline a={a} />
        </Sheet>
      )}
    </div>
  );
}
export function Medical() {
  const {
    m: { user: u },
  } = useDemo();
  return (
    <div className="card">
      <h3>Medical ID · {u.blood}</h3>
      {[
        ["Allergies", u.allergies],
        ["Conditions", u.conditions],
        ["Medication", u.meds],
        ["Note", u.note],
      ].map(([l, v]) => (
        <p key={l}>
          <b>{l}</b> · {v || "Not supplied"}
        </p>
      ))}
    </div>
  );
}
export function Thread({ contact }: { contact?: Contact }) {
  const { m, edit, online } = useDemo();
  return (
    <div className="stack">
      <small>
        Simulated SMS ·{" "}
        {m.permissions.ping ? "Auto-reply enabled" : "Auto-reply off"}
      </small>
      {contact && (
        <Button
          disabled={!online || !contact.verified}
          onClick={() => edit((d) => ping(d, contact.id, Date.now()))}
        >
          <Send /> WHERE ARE YOU
        </Button>
      )}
      {[...m.messages]
        .reverse()
        .filter((l) => !contact || l.contactId === contact.id)
        .slice(0, 20)
        .map((l, i) => (
          <div
            className={
              "bubble " + (l.text.includes("WHERE ARE YOU") ? "incoming" : "")
            }
            key={i}
          >
            <small>{clock(l.at)}</small>
            {l.text}
          </div>
        ))}
      {!m.messages.some((l) => !contact || l.contactId === contact.id) && (
        <p>No pings yet.</p>
      )}
    </div>
  );
}
