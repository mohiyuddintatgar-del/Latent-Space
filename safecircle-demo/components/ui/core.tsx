"use client";
import * as Dialog from "@radix-ui/react-dialog";
import * as Toggle from "@radix-ui/react-switch";
import { cva } from "class-variance-authority";
import {
  X,
  Shield,
  Activity,
  Check,
  ChevronRight,
  FlaskConical,
} from "lucide-react";
import { ComponentProps, ReactNode } from "react";
const variants = cva(
  "btn inline-flex items-center justify-center gap-2 rounded-2xl text-sm font-bold transition active:scale-95 disabled:opacity-40",
  {
    variants: {
      tone: {
        red: "danger",
        blue: "primary",
        safe: "safe",
        base: "base",
        ghost: "ghost",
      },
    },
    defaultVariants: { tone: "base" },
  },
);
export function Button({
  tone,
  className = "",
  ...props
}: ComponentProps<"button"> & {
  tone?: "red" | "blue" | "safe" | "base" | "ghost";
}) {
  return (
    <button
      type="button"
      {...props}
      className={variants({ tone }) + " " + className}
    />
  );
}
export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (b: boolean) => void;
}) {
  return (
    <div className="row">
      <span>{label}</span>
      <Toggle.Root
        aria-label={label}
        className="switch"
        checked={checked}
        onCheckedChange={onChange}
      >
        <Toggle.Thumb />
      </Toggle.Root>
    </div>
  );
}
export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(o) => {
        if (!o) close();
      }}
    >
      <Dialog.Portal container={document.getElementById("phone")}>
        <Dialog.Overlay className="veil" />
        <Dialog.Content aria-describedby={undefined} className="sheet">
          <div className="row">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close aria-label="Close" className="icon">
              <X />
            </Dialog.Close>
          </div>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Logo() {
  return (
    <span className="logo">
      <Shield />
      <Activity />
    </span>
  );
}
export function Banner() {
  return (
    <div className="banner">
      <FlaskConical size={13} /> Simulation Mode
    </div>
  );
}
export function Avatar({ name, photo }: { name: string; photo?: string }) {
  return (
    <span className="avatar">
      {photo ? (
        <img src={photo} alt={name} />
      ) : (
        name
          .split(" ")
          .map((x) => x[0])
          .join("")
          .slice(0, 2)
      )}
    </span>
  );
}
export function Item({
  icon,
  label,
  onClick,
  detail,
}: {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  detail?: string;
}) {
  return (
    <button className="item" onClick={onClick}>
      {icon}
      <span>
        {label}
        {detail && <small>{detail}</small>}
      </span>
      <ChevronRight size={16} />
    </button>
  );
}
export function Steps({ n }: { n: number }) {
  return (
    <div className="steps">
      {[1, 2, 3, 4].map((i) => (
        <span key={i} className={n >= i ? "done" : ""}>
          {i < n ? <Check size={14} /> : i}
        </span>
      ))}
    </div>
  );
}
