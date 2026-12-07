"use client";
// [M1]/[M4] Simple modal used by the Skill Exchange ("It's a match!") and Resume Parser ("Submitted") confirmations
import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";
import { cx } from "./ui";

export function Modal({ open, onClose, children, className }: { open: boolean; onClose: () => void; children: ReactNode; className?: string }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] grid place-items-center bg-ink-900/40 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div className={cx("pop-in relative w-full max-w-lg rounded-[28px] bg-white shadow-pop", className)} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <button onClick={onClose} aria-label="Close" className="absolute right-4 top-4 grid h-8 w-8 place-items-center rounded-full text-mute hover:bg-muted"><X className="h-4 w-4" /></button>
        {children}
      </div>
    </div>
  );
}
