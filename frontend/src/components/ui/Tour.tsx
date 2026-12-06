"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type TourStep = {
  target: string;
  title: string;
  body: string;
  prepare?: () => void;
};

type Rect = { top: number; left: number; width: number; height: number };

const TIP_W = 360;

function hexA(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export default function Tour({
  id,
  steps,
  accent = "#4a80b8",
  autoStart = true,
}: {
  id: string;
  steps: TourStep[];
  accent?: string;
  autoStart?: boolean;
}) {
  const storageKey = `tour:${id}:done`;
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);

  const measure = useCallback((sel: string): Rect | null => {
    if (typeof document === "undefined") return null;
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height };
  }, []);

  const stepTo = useCallback(
    (i: number) => {
      const step = steps[i];
      if (!step) return;
      setIndex(i);
      if (step.prepare) step.prepare();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const el = document.querySelector(step.target);
          if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
          window.setTimeout(() => setRect(measure(step.target)), 240);
        });
      });
    },
    [steps, measure],
  );

  const start = useCallback(() => {
    setOpen(true);
    stepTo(0);
  }, [stepTo]);

  const finish = useCallback(() => {
    setOpen(false);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {}
  }, [storageKey]);

  const next = useCallback(() => {
    if (index >= steps.length - 1) finish();
    else stepTo(index + 1);
  }, [index, steps.length, stepTo, finish]);

  const prev = useCallback(() => {
    if (index > 0) stepTo(index - 1);
  }, [index, stepTo]);

  const startRef = useRef(start);
  startRef.current = start;
  useEffect(() => {
    if (!autoStart) return;
    let done = false;
    try {
      done = !!localStorage.getItem(storageKey);
    } catch {}
    if (done) return;
    const t = window.setTimeout(() => startRef.current(), 900);
    return () => window.clearTimeout(t);
  }, [autoStart, storageKey]);

  useEffect(() => {
    if (!open) return;
    const step = steps[index];
    if (!step) return;
    const onMove = () => setRect(measure(step.target));
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [open, index, steps, measure]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight" || e.key === "Enter") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, next, prev, finish]);

  const step = steps[index];
  const total = steps.length;
  const isLast = index === total - 1;

  let tipTop: number | undefined;
  let tipLeft: number | undefined;
  let placement: "top" | "bottom" = "bottom";
  if (rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    placement = vh - (rect.top + rect.height) > 220 ? "bottom" : "top";
    tipLeft = Math.min(
      Math.max(12, rect.left + rect.width / 2 - TIP_W / 2),
      Math.max(12, vw - TIP_W - 12),
    );
    tipTop =
      placement === "bottom"
        ? rect.top + rect.height + 16
        : Math.max(12, rect.top - 16 - 210);
  }

  return (
    <>
      <style>{`
        @keyframes ms-tour-pulse {
          0%,100% { box-shadow: 0 0 0 0 ${hexA(accent, 0.45)}, 0 0 0 9999px rgba(15,23,42,0.55); }
          60% { box-shadow: 0 0 0 10px ${hexA(accent, 0)}, 0 0 0 9999px rgba(15,23,42,0.55); }
        }
        @keyframes ms-tour-bounce { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-7px)} }
        @keyframes ms-tour-fade { from{opacity:0; transform:translateY(8px)} to{opacity:1; transform:translateY(0)} }
        .ms-tour-spot { position:fixed; border-radius:14px; border:2px solid ${accent}; transition: top .42s cubic-bezier(.22,1,.36,1), left .42s cubic-bezier(.22,1,.36,1), width .42s cubic-bezier(.22,1,.36,1), height .42s cubic-bezier(.22,1,.36,1); animation: ms-tour-pulse 1.8s ease-out infinite; }
        .ms-tour-pointer { position:fixed; font-size:22px; animation: ms-tour-bounce 1.2s ease-in-out infinite; filter: drop-shadow(0 2px 4px rgba(0,0,0,.3)); }
        .ms-tour-tip { animation: ms-tour-fade .32s ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .ms-tour-spot, .ms-tour-pointer, .ms-tour-tip { animation: none !important; transition: none !important; }
        }
      `}</style>

      {!open && (
        <button
          onClick={start}
          className="fixed bottom-5 right-5 z-[60] inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800"
          style={{ boxShadow: `0 4px 16px ${hexA(accent, 0.35)}` }}
        >
          <span style={{ color: accent }}>▶</span> 使い方ツアー
        </button>
      )}

      {open && (
        <div className="fixed inset-0 z-[60]">
          {rect ? (
            <>
              <div
                className="ms-tour-spot"
                style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
              />
              {placement === "bottom" && (
                <div
                  className="ms-tour-pointer"
                  style={{ top: rect.top + rect.height + 4, left: rect.left + rect.width / 2 - 12 }}
                >
                  👇
                </div>
              )}
            </>
          ) : (
            <div className="fixed inset-0" style={{ background: "rgba(15,23,42,0.55)" }} />
          )}

          <div
            className="ms-tour-tip fixed"
            style={{
              width: `min(92vw, ${TIP_W}px)`,
              left: tipLeft ?? "50%",
              top: tipTop ?? "50%",
              transform: tipLeft === undefined ? "translate(-50%, -50%)" : undefined,
            }}
          >
            <div className="rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/5">
              <div className="flex items-center justify-between">
                <span
                  className="rounded-full px-2 py-0.5 text-[11px] font-bold"
                  style={{ background: hexA(accent, 0.12), color: accent }}
                >
                  STEP {index + 1} / {total}
                </span>
                <button onClick={finish} className="text-xs text-slate-400 hover:text-slate-600">
                  スキップ
                </button>
              </div>
              <h3 className="mt-2 text-base font-bold text-slate-900">{step?.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{step?.body}</p>
              <div className="mt-4 flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  {steps.map((_, i) => (
                    <span
                      key={i}
                      className="h-1.5 rounded-full transition-all"
                      style={{ width: i === index ? 18 : 6, background: i === index ? accent : "#e2e8f0" }}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  {index > 0 && (
                    <button
                      onClick={prev}
                      className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
                    >
                      戻る
                    </button>
                  )}
                  <button
                    onClick={next}
                    className="rounded-lg px-4 py-1.5 text-sm font-semibold text-white transition"
                    style={{ background: accent }}
                  >
                    {isLast ? "完了" : "次へ"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
