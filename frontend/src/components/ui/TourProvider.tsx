"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || "";
const DONE_KEY = "tour:memeshift:v2:done";
const ACTIVE_KEY = "tour:memeshift:v2:active";
const STEP_KEY = "tour:memeshift:v2:step";

type Step = { route: string; target: string; title: string; body: string };

// 実際の運用フロー順（設定 → 希望入力 → 制約 → 自動作成 → 修正 → パターン → 統計）
const STEPS: Step[] = [
  {
    route: "/dashboard",
    target: '[data-tour="nav-settings"]',
    title: "① まず「設定」から",
    body: "最初に「設定」を開きます。月の公休日数・勤務種別・必要人数・日別の必要人数・職員一覧・相性ルールを、この施設のルールに合わせて決めます。",
  },
  {
    route: "/settings",
    target: '[data-tour="settings-main"]',
    title: "設定：施設のルールを決める",
    body: "月の公休日数・勤務種別・必要人数・日別の必要人数・職員一覧をここで設定します。ここが自動作成の“前提”になります。",
  },
  {
    route: "/settings",
    target: '[data-tour="settings-rules"]',
    title: "相性ルールの考え方",
    body: "相性ルールは、スタッフの能力差による「日ごとのサービス提供の品質のばらつき」を最小限にするために導入しています。",
  },
  {
    route: "/preferences",
    target: '[data-tour="preferences-main"]',
    title: "② 「希望入力」",
    body: "いつ・誰が・何の勤務で入りたいかを入力します。同じ日付・同じ人をまとめて選べるので効率的。登録済みの希望は一覧で可視化され、勤務調整がしやすくなります。",
  },
  {
    route: "/dashboard",
    target: '[data-tour="memeshift-constraints"]',
    title: "③ 勤務パターン制約フィルター",
    body: "必要であれば、勤務負担を軽減する施設ごとのルール（夜勤→明け、連続勤務の上限など）をここで設定できます。",
  },
  {
    route: "/dashboard",
    target: '[data-tour="memeshift-generate"]',
    title: "④ 勤務自動作成",
    body: "設定と希望入力が完了したら、「勤務自動作成」を押すだけ。制約を満たす勤務表を自動で組みます。",
  },
  {
    route: "/dashboard",
    target: '[data-tour="memeshift-table"]',
    title: "⑤ 組めないときの修正",
    body: "物理的に組めない場合はアラートが出て、どこを直せばよいかが一目で分かります。自動修正も、手動修正も可能。手動で直した部分を残したまま、最適な勤務を再生成できます。",
  },
  {
    route: "/dashboard",
    target: '[data-tour="memeshift-patterns"]',
    title: "⑥ 勤務パターンの選択",
    body: "勤務パターンが複数ある場合は、ここに並びます。比較して、最適なものを選べます。",
  },
  {
    route: "/statistics",
    target: '[data-tour="statistics-main"]',
    title: "⑦ 統計で可視化",
    body: "スタッフの負荷・シフトの偏り・成長への寄与をグラフで確認。管理者があらゆる角度から最適な勤務を組めるよう支援します。",
  },
];

const APP_ROUTES = ["/dashboard", "/settings", "/preferences", "/statistics", "/growth"];

function normPath(p: string): string {
  let x = p || "/";
  if (BASE && x.startsWith(BASE)) x = x.slice(BASE.length);
  x = x.replace(/\/+$/, "");
  return x || "/";
}

function hexA(hex: string, alpha: number): string {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

type Rect = { top: number; left: number; width: number; height: number };
const ACCENT = "#4a80b8";
const TIP_W = 360;

export default function TourProvider() {
  const pathname = usePathname();
  const router = useRouter();
  const [active, setActive] = useState(false);
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<Rect | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const path = normPath(pathname);
  const isApp = APP_ROUTES.includes(path);

  const measure = useCallback((sel: string): Rect | null => {
    if (typeof document === "undefined") return null;
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: r.top, left: r.left, width: r.width, height: r.height };
  }, []);

  // マウント時に状態を復元（ページ遷移で再マウントしても続きから再開）
  useEffect(() => {
    let done = false, act = false, step = 0;
    try {
      done = !!localStorage.getItem(DONE_KEY);
      act = localStorage.getItem(ACTIVE_KEY) === "1";
      step = parseInt(localStorage.getItem(STEP_KEY) || "0", 10) || 0;
    } catch {}
    if (!done && act) {
      setIndex(Math.max(0, Math.min(STEPS.length - 1, step)));
      setActive(true);
    }
    setHydrated(true);
  }, []);

  const persist = useCallback((a: boolean, i: number) => {
    try {
      if (a) {
        localStorage.setItem(ACTIVE_KEY, "1");
        localStorage.setItem(STEP_KEY, String(i));
      } else {
        localStorage.removeItem(ACTIVE_KEY);
        localStorage.removeItem(STEP_KEY);
      }
    } catch {}
  }, []);

  const start = useCallback(() => {
    setIndex(0);
    setActive(true);
    persist(true, 0);
  }, [persist]);

  const finish = useCallback(() => {
    setActive(false);
    persist(false, 0);
    try {
      localStorage.setItem(DONE_KEY, "1");
    } catch {}
  }, [persist]);

  const next = useCallback(() => {
    if (index >= STEPS.length - 1) {
      finish();
      return;
    }
    const ni = index + 1;
    setIndex(ni);
    persist(true, ni);
  }, [index, finish, persist]);

  const prev = useCallback(() => {
    if (index <= 0) return;
    const ni = index - 1;
    setIndex(ni);
    persist(true, ni);
  }, [index, persist]);

  // 初回のみ /dashboard で自動開始（復元中・完了済みは除外）
  const startedRef = useRef(false);
  useEffect(() => {
    if (!hydrated || startedRef.current || active) return;
    if (path !== "/dashboard") return;
    let done = false, act = false;
    try {
      done = !!localStorage.getItem(DONE_KEY);
      act = localStorage.getItem(ACTIVE_KEY) === "1";
    } catch {}
    if (done || act) return;
    startedRef.current = true;
    const t = window.setTimeout(() => start(), 900);
    return () => window.clearTimeout(t);
  }, [hydrated, active, path, start]);

  // ステップのページへ移動し、対象を計測（見つかるまでリトライ）
  useEffect(() => {
    if (!active) return;
    const step = STEPS[index];
    if (!step) return;
    if (path !== step.route) {
      router.push(step.route);
      return;
    }
    let cancelled = false;
    let tries = 0;
    const find = () => {
      if (cancelled) return;
      const el = document.querySelector(step.target);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        window.setTimeout(() => {
          if (!cancelled) setRect(measure(step.target));
        }, 280);
      } else if (tries < 18) {
        tries++;
        window.setTimeout(find, 150);
      } else {
        setRect(null);
      }
    };
    find();
    return () => {
      cancelled = true;
    };
  }, [active, index, path, router, measure]);

  // スクロール/リサイズ追従
  useEffect(() => {
    if (!active) return;
    const step = STEPS[index];
    if (!step) return;
    const onMove = () => setRect(measure(step.target));
    window.addEventListener("resize", onMove);
    window.addEventListener("scroll", onMove, true);
    return () => {
      window.removeEventListener("resize", onMove);
      window.removeEventListener("scroll", onMove, true);
    };
  }, [active, index, measure]);

  // キーボード
  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish();
      else if (e.key === "ArrowRight" || e.key === "Enter") next();
      else if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, next, prev, finish]);

  if (!isApp && !active) return null;

  const step = STEPS[index];
  const total = STEPS.length;
  const isLast = index === total - 1;

  let tipTop: number | undefined;
  let tipLeft: number | undefined;
  let placement: "top" | "bottom" = "bottom";
  if (rect) {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    placement = vh - (rect.top + rect.height) > 240 ? "bottom" : "top";
    tipLeft = Math.min(
      Math.max(12, rect.left + rect.width / 2 - TIP_W / 2),
      Math.max(12, vw - TIP_W - 12),
    );
    tipTop =
      placement === "bottom"
        ? rect.top + rect.height + 46
        : Math.max(12, rect.top - 46 - 210);
  }

  const arrowTop = rect ? (placement === "bottom" ? rect.top + rect.height + 6 : rect.top - 34) : 0;
  const arrowLeft = rect ? rect.left + rect.width / 2 - 14 : 0;

  return (
    <>
      <style>{`
        @keyframes ms-tour-pulse {
          0%,100% { box-shadow: 0 0 0 0 ${hexA(ACCENT, 0.45)}, 0 0 0 9999px rgba(15,23,42,0.55); }
          60% { box-shadow: 0 0 0 10px ${hexA(ACCENT, 0)}, 0 0 0 9999px rgba(15,23,42,0.55); }
        }
        @keyframes ms-nudge-up { 0%,100%{transform:translateY(0)} 50%{transform:translateY(-6px)} }
        @keyframes ms-nudge-down { 0%,100%{transform:translateY(0)} 50%{transform:translateY(6px)} }
        @keyframes ms-tour-fade { from{opacity:0; transform:translateY(8px)} to{opacity:1; transform:translateY(0)} }
        .ms-tour-spot { position:fixed; border-radius:14px; border:2px solid ${ACCENT}; transition: top .4s cubic-bezier(.22,1,.36,1), left .4s cubic-bezier(.22,1,.36,1), width .4s cubic-bezier(.22,1,.36,1), height .4s cubic-bezier(.22,1,.36,1); animation: ms-tour-pulse 1.8s ease-out infinite; }
        .ms-tour-arrow { position:fixed; width:28px; height:28px; color:${ACCENT}; filter: drop-shadow(0 2px 4px rgba(0,0,0,.35)); }
        .ms-tour-arrow.up { animation: ms-nudge-up 1.1s ease-in-out infinite; }
        .ms-tour-arrow.down { animation: ms-nudge-down 1.1s ease-in-out infinite; }
        .ms-tour-tip { animation: ms-tour-fade .32s ease-out both; }
        @media (prefers-reduced-motion: reduce) {
          .ms-tour-spot, .ms-tour-arrow, .ms-tour-tip { animation: none !important; transition: none !important; }
        }
      `}</style>

      {!active && isApp && (
        <button
          onClick={start}
          className="fixed bottom-5 right-5 z-[60] inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-lg transition hover:bg-slate-800"
          style={{ boxShadow: `0 4px 16px ${hexA(ACCENT, 0.35)}` }}
        >
          <span style={{ color: ACCENT }}>▶</span> 使い方ツアー
        </button>
      )}

      {active && (
        <div className="fixed inset-0 z-[60]">
          {rect ? (
            <>
              <div
                className="ms-tour-spot"
                style={{ top: rect.top - 6, left: rect.left - 6, width: rect.width + 12, height: rect.height + 12 }}
              />
              {placement === "bottom" ? (
                <svg
                  className="ms-tour-arrow up"
                  style={{ top: arrowTop, left: arrowLeft }}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 20V7" />
                  <path d="m6 12 6-6 6 6" />
                </svg>
              ) : (
                <svg
                  className="ms-tour-arrow down"
                  style={{ top: arrowTop, left: arrowLeft }}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 4v13" />
                  <path d="m6 12 6 6 6-6" />
                </svg>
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
                  style={{ background: hexA(ACCENT, 0.12), color: ACCENT }}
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
                  {STEPS.map((_, i) => (
                    <span
                      key={i}
                      className="h-1.5 rounded-full transition-all"
                      style={{ width: i === index ? 18 : 6, background: i === index ? ACCENT : "#e2e8f0" }}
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
                    style={{ background: ACCENT }}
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
