"use client";
import { useState } from "react";

/** Password field with a show/hide toggle. */
export default function PasswordInput({ id, value, onChange, autoComplete }: {
  id: string; value: string; onChange: (v: string) => void; autoComplete: string;
}) {
  const [shown, setShown] = useState(false);
  return (
    <span className="pw-input">
      <input id={id} type={shown ? "text" : "password"} value={value} onChange={(e) => onChange(e.target.value)} autoComplete={autoComplete} />
      <button type="button" onClick={() => setShown((s) => !s)} aria-pressed={shown} aria-controls={id}>{shown ? "Hide" : "Show"}</button>
    </span>
  );
}
