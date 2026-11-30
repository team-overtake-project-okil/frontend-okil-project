import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { coordsToH3 } from "./lib/h3";
import { isValidCell } from "h3-js";
import DebugAccordion from "./DebugAccordion";
import { ApiError, fetcher } from "./lib/fetcher";
import DebugSearch from "./DebugSearch";
import DebugMap, { type Camera, type Cell, type Dot } from "./DebugMap";
import DebugView from "./DebugView";
import {
  Squares2X2Icon,
  CheckCircleIcon,
  MinusCircleIcon,
  CalculatorIcon,
  MapPinIcon,
  SparklesIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import { Skeleton } from "./components/ui/skeleton";
import { TogglerCard } from "./components/map/TogglerCard";
import {
  defaultTogglers,
  togglerIds,
  lockedTogglerIds,
  buildAssessmentWeights,
  weightsSearch,
} from "./lib/assessmentWeights";
import { categoryLabels as weightLabels } from "./lib/hexagonAssessment";
import SlidersHorizontal from "./icons/adjustments-horizontal";
import ScoringGuide, { type ScoringConfig } from "./ScoringGuide";

type Config = ScoringConfig & {
  types: string[];
  categories: string[];
  batch_limit: number;
};
type Step = {
  category: string;
  type: string;
  radii: number[];
  weight: number;
  score: number;
  contribution: number;
  used: {
    id: number;
    score?: number;
    distance: number;
    routes?: number[];
    weight?: number;
  }[];
  destinations?: Record<string, number>;
  penalty?: number;
  network_score?: number;
};
type Category = {
  category: string;
  score: number;
  weight: number;
  adjusted_score: number | null;
};
type Detail = {
  h3_id: string;
  stored: number;
  fresh: number;
  experiment: number;
  steps: Step[];
  categories: Record<"stored" | "fresh" | "experiment", Category[]>;
  category_scores?: Record<
    "stored" | "fresh" | "experiment",
    Record<string, number>
  >;
};
type Point = Dot & {
  type: string;
  category: string;
  source: string;
  external_id: string;
  h3_id: string;
  distance: number;
  mismatch: boolean;
  used: boolean;
  weight: number;
  contribution: number | null;
};
const hexDebug =
  "hex-debug relative h-dvh overflow-hidden bg-[#f8faf9] font-sans text-[13px] leading-normal text-[#343837] [&_button]:cursor-pointer [&_button]:[font:inherit] [&_button:disabled]:cursor-default [&_button:disabled]:opacity-50 [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-solid [&_button]:focus-visible:outline-offset-[3px] [&_button]:focus-visible:outline-[#819c88] [&_h1]:text-base [&_h1]:leading-normal [&_h1]:font-semibold [&_h1]:tracking-[-0.3px] [&_h2]:text-base [&_h2]:leading-normal [&_h2]:font-semibold [&_h2]:tracking-[-0.3px] [&_h3]:text-[13px] [&_h3]:font-medium [&_input]:min-w-0 [&_input]:[font:inherit] [&_input]:focus-visible:outline-2 [&_input]:focus-visible:outline-solid [&_input]:focus-visible:outline-offset-[3px] [&_input]:focus-visible:outline-[#819c88] [&_summary]:cursor-pointer [&_svg]:size-5 [&_svg]:shrink-0 **:[[role=alert]]:text-sm **:[[role=alert]]:text-[#a44c46]";
const toolbarButton =
  "debug-toolbar-button inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#e7ebe7] bg-[#f9fbfa] px-4.5 py-2.5 text-[13px] leading-normal font-medium whitespace-nowrap text-[#343837] shadow-[0_3px_10px_#25392d10] [&_svg]:size-4.5 aria-expanded:border-[#b7cdbb] aria-expanded:bg-[#e6eee7] aria-expanded:text-[#405c4a] max-[700px]:min-h-10 max-[700px]:px-3 max-[700px]:py-2 max-[700px]:text-xs";
const weightsList =
  "weights-list min-h-0 flex-1 overflow-y-auto [&_.inline-text]:text-xs! [&_.inline-text]:leading-normal! [&_[data-names]_.text-sm]:text-[13px]! [&_[data-names]_.text-sm]:leading-[1.428571]! [&_[data-names]_.text-sm]:font-medium! [&_[data-names]_.text-xs]:text-[10px]! [&_[data-names]_.text-xs]:leading-[1.333333]! [&_[data-names]>div:first-child]:hidden! **:data-slider:gap-3! **:data-slider:pl-0! [&_[data-slider]_.inline-text]:text-xs! [&_[data-slider]_.inline-text]:leading-4! **:data-[slot=switch-thumb]:size-4! **:data-[slot=switch-thumb]:translate-none! **:data-[slot=switch-thumb]:bg-white! **:data-[slot=switch-thumb]:transform-[translateX(0)]! **:[[role=switch]]:h-5! **:[[role=switch]]:w-8.5! **:[[role=switch]]:rounded-full! **:[[role=switch]]:border-0! **:[[role=switch]]:bg-[#e4e9e5]! **:[[role=switch]]:p-0.5! [&_[role=switch][data-checked]]:bg-[#819c88]! [&_[role=switch][data-checked]_[data-slot=switch-thumb]]:transform-[translateX(14px)]! [&_button]:p-0! [&>div]:gap-2! [&>div]:border-x-0! [&>div]:border-b-0! [&>div]:px-4! [&>div]:py-3! [&>div]:[border-top:1px_solid_#edf0f0]!";
const panelChrome =
  "rounded-3xl border border-[#e5eae5] bg-[#f9fbfa] shadow-[0_4px_24px_#25392d14] [scrollbar-color:#d1dbd3_transparent] scrollbar-thin";
const noCells: Cell[] = [];
const categoryLabels: Record<string, string> = {
  health: "Здоров’я",
  study: "Освіта",
  daily: "Щоденні потреби",
  mobility: "Транспорт",
  sport: "Спорт",
  enjoyment: "Дозвілля",
  food: "Харчування",
  security: "Безпека",
};

function describePoint(point: Point, detail?: Detail): Point {
  const categoryLabel =
    categoryLabels[point.category] || point.category || "Категорія невідома";
  if (!detail)
    return { ...point, categoryLabel, influence: "Завантаження впливу…" };
  const step = detail.steps.find((s) =>
    s.used.some(
      (p) =>
        p.id === point.id &&
        (point.kind === "stop"
          ? s.type === "gtfs_stop"
          : s.type === point.type),
    ),
  );
  const category = detail.categories.fresh.find(
    (c) => c.category === point.category,
  );
  let influence = "Вплив 0 — формула враховує три найближчі точки цього типу.";
  if (point.kind === "stop")
    influence = "Вплив 0 — зупинка не вибрана транспортною формулою.";
  if (category?.weight === 0 || step?.weight === 0)
    influence = "Вплив 0 — тип або категорію вимкнено.";
  else if (step)
    influence =
      point.kind === "stop"
        ? "Врахована у транспортній доступності. Внесок спільний із мережею зупинок."
        : `Внесок у категорію «${categoryLabel}» — ${(point.contribution ?? ((step.used.find((p) => p.id === point.id)?.score ?? step.score) * step.weight) / step.used.length).toFixed(2)} бала. Врахована серед найближчих точок цього типу.`;
  return { ...point, categoryLabel, influence };
}

function url(values: Record<string, string>) {
  const u = new URL(location.href);
  for (const [k, v] of Object.entries(values)) u.searchParams.set(k, v);
  history.replaceState(null, "", u);
}
function message(error: unknown) {
  return error instanceof Error ? error.message : "Помилка запиту";
}

const SESSION_KEY = "okil.debug.session";
type DebugSession = { auth: string; expiresAt: number };
function readSession(): DebugSession | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    if (
      typeof saved?.auth === "string" &&
      saved.auth.startsWith("Bearer ") &&
      Number.isFinite(saved.expiresAt) &&
      saved.expiresAt > Date.now()
    )
      return saved;
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* A fresh login also works when browser storage is unavailable. */
  }
  return null;
}
function storeSession(value: DebugSession | null) {
  try {
    if (value) sessionStorage.setItem(SESSION_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* The active session remains usable in this page. */
  }
}
export default function HexDebug() {
  const [saved] = useState(readSession);
  const [session, setSession] = useState<
    (DebugSession & { config: Config }) | null
  >(null);
  const [restoring, setRestoring] = useState(!!saved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!saved) return;
    const controller = new AbortController();
    fetcher("/debug/config", {
      headers: { Authorization: saved.auth },
      signal: controller.signal,
    })
      .then((config) => {
        if (!controller.signal.aborted && saved.expiresAt > Date.now())
          setSession({ ...saved, config });
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          if (err instanceof ApiError && err.status === 401) storeSession(null);
          setError("Не вдалося відновити сесію. Увійдіть знову.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setRestoring(false);
      });
    return () => controller.abort();
  }, [saved]);
  const expiresAt = session?.expiresAt;
  useEffect(() => {
    if (!expiresAt) return;
    function expire() {
      if (Date.now() < expiresAt!) return;
      storeSession(null);
      setSession(null);
      setError("Сесія завершилася. Увійдіть знову.");
    }
    const timer = setTimeout(expire, Math.max(0, expiresAt - Date.now()));
    window.addEventListener("focus", expire);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", expire);
    };
  }, [expiresAt]);
  if (session) return <Inspector auth={session.auth} config={session.config} />;
  return (
    <main className={`${hexDebug} login grid place-items-center`}>
      <form
        className="w-[min(400px,calc(100%-32px))] rounded-[28px] border border-[#e5eae5] bg-white p-7 **:[[role=alert]]:mt-3.5 [&_label]:my-4 [&_label]:block [&_label]:text-sm"
        onSubmit={async (event) => {
          event.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          const data = new FormData(event.currentTarget);
          try {
            const bytes = new TextEncoder().encode(
              data.get("name") + ":" + data.get("password"),
            );
            const basic =
              "Basic " +
              btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(""));
            const issued = await fetcher("/debug/session", {
              method: "POST",
              headers: { Authorization: basic },
            });
            const next = {
              auth: "Bearer " + issued.token,
              expiresAt: issued.expires_at * 1000,
            };
            const config = await fetcher("/debug/config", {
              headers: { Authorization: next.auth },
            });
            storeSession(next);
            setSession({ ...next, config });
          } catch (err) {
            setError(
              err instanceof ApiError && err.status === 401
                ? "Невірний логін або пароль"
                : err instanceof ApiError && err.status === 429
                  ? "Забагато невдалих спроб. Спробуйте знову через 15 хвилин."
                  : message(err),
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <h1>Вхід</h1>
        {restoring ? (
          <p
            role="status"
            className="debug-login-status px-0 pt-6 pb-2 text-[13px] text-[#77817d]"
          >
            Відновлюємо сесію…
          </p>
        ) : (
          <>
            <label>
              Логін
              <input
                className="mt-1.5 block w-full rounded-xl border-0 bg-[#f1f5f2] px-3.5 py-3.25 text-[#343837] transition-[background] duration-150 focus:border-0 focus:bg-[#e6eee7] focus:shadow-none focus:!outline-none focus-visible:border-0 focus-visible:bg-[#e6eee7] focus-visible:shadow-none focus-visible:!outline-none"
                required
                name="name"
                autoComplete="username"
              />
            </label>
            <label>
              Пароль
              <input
                className="mt-1.5 block w-full rounded-xl border-0 bg-[#f1f5f2] px-3.5 py-3.25 text-[#343837] transition-[background] duration-150 focus:border-0 focus:bg-[#e6eee7] focus:shadow-none focus:!outline-none focus-visible:border-0 focus-visible:bg-[#e6eee7] focus-visible:shadow-none focus-visible:!outline-none"
                required
                name="password"
                type="password"
                autoComplete="current-password"
              />
            </label>
            <button
              className="rounded-full border-0 bg-[#405c4a] px-5 py-3 text-white"
              disabled={busy}
            >
              {busy ? "Входимо…" : "Увійти"}
            </button>
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );
}

function Inspector({ auth, config }: { auth: string; config: Config }) {
  const initial = new URLSearchParams(location.search).get("hex") || "";
  const [id, setId] = useState(isValidCell(initial) ? initial : "");
  const [viewOpen, setViewOpen] = useState(false);
  const [weightsOpen, setWeightsOpen] = useState(false);
  const [draft, setDraft] = useState(defaultTogglers);
  const [applied, setApplied] = useState(defaultTogglers);
  const weights = useMemo(() => buildAssessmentWeights(applied), [applied]);
  const dirty = JSON.stringify(draft) !== JSON.stringify(applied);
  const weightedRatings = useQuery<Cell[]>({
    queryKey: ["debug-weighted-map", weights],
    queryFn: ({ signal }) =>
      fetcher("/debug/ratings" + weightsSearch(weights), {
        headers: { Authorization: auth },
        signal,
      }),
  });
  const [category, setCategory] = useState("");
  const [pointType, setPointType] = useState("");
  const [showAll, setShowAll] = useState(false);
  const [used, setUsed] = useState("true");
  const [tab, setTab] = useState("Точки");
  const [expandedCategory, setExpandedCategory] = useState<{
    hex: string;
    category: string;
  } | null>(null);
  function toggleCategory(category: string) {
    setExpandedCategory((current) =>
      current?.hex === id && current.category === category
        ? null
        : { hex: id, category },
    );
  }
  const [focus, setFocus] = useState<Dot | null>(null);
  const headers = { Authorization: auth };
  const cells = useQuery<Cell[]>({
    queryKey: ["debug-cells-category-scores"],
    queryFn: ({ signal }) => fetcher("/debug/ratings", { headers, signal }),
  });
  const details = useQuery<Detail>({
    queryKey: ["debug-detail", id, weights],
    enabled: !!id,
    queryFn: async ({ signal }) => {
      const categories = Object.fromEntries(
        Object.entries(weights).map(([key, value]) => [
          key.replace("weight_", ""),
          value,
        ]),
      );
      const result = (
        await fetcher("/debug/recalculate", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          body: JSON.stringify({ ids: [id], selected: id, categories }),
          signal,
        })
      )[0] as Detail;
      return {
        ...result,
        fresh: result.experiment,
        categories: {
          ...result.categories,
          fresh: result.categories.experiment,
        },
      };
    },
  });
  const points = useQuery<Point[]>({
    queryKey: ["debug-selected-points", id],
    enabled: !!id,
    queryFn: async ({ signal }) => {
      const rows: Point[] = [];
      let total = 1;
      while (rows.length < total) {
        const page = await fetcher(
          `/debug/hexagons/${id}/points?offset=${rows.length}&limit=200`,
          { headers, signal },
        );
        rows.push(...page.rows);
        total = page.total;
        if (!page.rows.length) break;
      }
      return rows;
    },
  });
  const allPoints = useQuery<Point[]>({
    queryKey: ["debug-global-points", category, pointType],
    enabled: showAll,
    queryFn: async ({ signal }) => {
      const rows: Point[] = [];
      let offset: number | null = 0;
      while (offset !== null) {
        const query = new URLSearchParams({
          offset: String(offset),
          limit: "1000",
        });
        if (category) query.set("category", category);
        if (pointType) query.set("type", pointType);
        const page = await fetcher("/debug/points?" + query, {
          headers,
          signal,
        });
        rows.push(...page.rows);
        offset = page.next_offset ?? null;
      }
      return rows;
    },
  });
  function selectPoint(point: Dot) {
    select(coordsToH3(point.lat, point.lon));
    setFocus(point);
    setTab("Точки");
    setUsed("");
    setWeightsOpen(false);
  }
  function select(value: string) {
    setId(value);
    setFocus(null);
    url({ hex: value });
  }
  function view(_ids: string[], cam: Camera) {
    url({ view: cam.map((n) => n.toFixed(5)).join(",") });
  }
  const weightedScoreIndex = useMemo(
    () =>
      new Map(
        (weightedRatings.data || []).map((cell) => [
          cell.h3_id,
          cell.overall_rating,
        ]),
      ),
    [weightedRatings.data],
  );
  const scores = useMemo(
    () =>
      Object.fromEntries(
        (cells.data || [])
          .map((cell) => [
            cell.h3_id,
            category
              ? cell.category_scores?.[category]
              : (weightedScoreIndex.get(cell.h3_id) ?? cell.overall_rating),
          ])
          .filter((entry): entry is [string, number] => entry[1] !== undefined),
      ),
    [cells.data, category, weightedScoreIndex],
  );
  const mapPoints = useMemo(
    () =>
      (points.data || [])
        .filter(
          (point) =>
            (!category || point.category === category) &&
            (!pointType || point.type === pointType) &&
            (!used || String(point.used) === used),
        )
        .map((point) => describePoint(point, details.data)),
    [points.data, category, pointType, used, details.data],
  );
  const globalDots = useMemo(
    () =>
      (allPoints.data || []).map((point) => ({
        ...point,
        categoryLabel: categoryLabels[point.category] || point.category,
        influence:
          "Натисніть POI, щоб перевірити його вплив на оцінку гексагона.",
      })),
    [allPoints.data],
  );
  const focusedPoint = useMemo(
    () => (focus ? describePoint(focus as Point, details.data) : null),
    [focus, details.data],
  );
  const d = details.data;
  const panelsOpen = viewOpen || weightsOpen;
  return (
    <main className={hexDebug}>
      <header
        className={`debug-header pointer-events-none absolute top-3 z-10 flex items-start gap-2 transition-[left] duration-200 max-[700px]:flex-wrap max-[700px]:gap-1.5 *:pointer-events-auto ${
          panelsOpen
            ? "left-77 right-77 max-[1100px]:right-3 max-[900px]:left-3 max-[900px]:right-3"
            : "left-3 right-77 max-[900px]:right-3"
        }`}
      >
        <button
          className={toolbarButton}
          aria-expanded={viewOpen}
          onClick={() => {
            setViewOpen(!viewOpen);
            setWeightsOpen(false);
          }}
        >
          <Squares2X2Icon />
          Вигляд
        </button>
        <DebugSearch
          onSelect={select}
          auth={auth}
          onPointSelect={(point) => {
            setShowAll(false);
            setCategory("");
            setPointType("");
            selectPoint(point);
          }}
        />
        <button
          className={`debug-priorities order-0 ${toolbarButton}`}
          aria-expanded={weightsOpen}
          onClick={() => {
            setWeightsOpen(!weightsOpen);
            setViewOpen(false);
          }}
        >
          <SlidersHorizontal aria-hidden="true" />
          Пріоритети
        </button>
      </header>
      <section className="debug-workspace absolute inset-0">
        <div className="debug-map-area absolute inset-0">
          <DebugMap
            cells={cells.data || noCells}
            scores={scores}
            difference={false}
            selected={id}
            dots={showAll ? globalDots : mapPoints}
            focus={focusedPoint}
            onPointSelect={showAll ? selectPoint : setFocus}
            onSelect={select}
            onView={view}
          />
        </div>
        {viewOpen && (
          <DebugView
            categories={config.categories.map((name) => [
              name,
              categoryLabels[name] || name,
            ])}
            types={config.types.filter(
              (type) =>
                !category ||
                config.point_types?.some(
                  (point) => point.type === type && point.category === category,
                ),
            )}
            category={category}
            pointType={pointType}
            showAll={showAll}
            loading={allPoints.isFetching}
            count={globalDots.length}
            error={allPoints.error ? message(allPoints.error) : ""}
            onCategory={(value) => {
              setCategory(value);
              setPointType("");
              setFocus(null);
            }}
            onType={(value) => {
              setPointType(value);
              setFocus(null);
            }}
            onAll={(value) => {
              setShowAll(value);
              setFocus(null);
            }}
            onClose={() => setViewOpen(false)}
          />
        )}

        {weightsOpen && (
          <aside
            className={`debug-inspector weights-panel absolute top-3 bottom-10 left-3 z-5 flex w-70 overflow-hidden p-0 !rounded-3xl !border border-[#e5eae5]! bg-[#f9fbfa]! shadow-[0_4px_24px_#25392d14]! [scrollbar-color:#d1dbd3_transparent] scrollbar-thin max-[700px]:top-29.5 max-[700px]:bottom-8 max-[700px]:left-3 max-[700px]:w-[min(280px,calc(100%-24px))] max-[700px]:max-h-none ${panelChrome}`}
            aria-label="Персональна оцінка"
          >
            <div className="panel-deck w-full">
              <div className="panel-face weights-face">
                <div className="panel-heading flex shrink-0 items-start justify-between gap-3 px-4 pt-3 pb-1.5 [&>button]:grid [&>button]:size-7 [&>button]:min-h-7 [&>button]:min-w-7 [&>button]:shrink-0 [&>button]:place-items-center [&>button]:rounded-full [&>button]:border-0 [&>button]:bg-transparent [&>button]:p-1 [&>button]:text-[#343837] [&>button]:hover:bg-transparent! [&>button]:hover:text-[#343837]!">
                  <div>
                    <p className="debug-eyebrow mb-1 text-[11px] leading-normal font-semibold tracking-[0.08em] text-[#7b8980] uppercase">
                      Персональна оцінка
                    </p>
                    <h1>Що для вас важливо</h1>
                  </div>
                  <button
                    aria-label="Закрити налаштування"
                    onClick={() => setWeightsOpen(false)}
                  >
                    <XMarkIcon />
                  </button>
                </div>
                <p className="panel-intro m-0 shrink-0 border-0 px-4 pt-0 pb-3 text-[11px] leading-[1.6] text-[#77817d]">
                  Змініть важливість категорій. Карта оновиться після
                  застосування.
                </p>
                <div className={weightsList}>
                  {weightLabels.map(([, title], index) => {
                    const key = togglerIds[index];
                    return (
                      <TogglerCard
                        key={key}
                        id={key}
                        title={title}
                        description={
                          [
                            "Зупинки та транспорт",
                            "Повсякденні послуги",
                            "Медична інфраструктура",
                            "Навчальні заклади",
                            "Місця для відпочинку",
                            "Спортивна інфраструктура",
                            "Заклади харчування",
                            "Завжди враховується",
                          ][index]
                        }
                        locked={lockedTogglerIds.has(key)}
                        {...draft[key]}
                        onValueChange={(value) =>
                          setDraft((current) => ({
                            ...current,
                            [key]: { ...current[key], value },
                          }))
                        }
                        onOnChange={(on) =>
                          setDraft((current) => ({
                            ...current,
                            [key]: { ...current[key], on },
                          }))
                        }
                      />
                    );
                  })}
                </div>
                <div className="panel-actions static shrink-0 rounded-b-3xl border-t border-[#dfe6e0]! bg-[#f1f5f2]! px-4 py-3 [&_button]:min-h-11 [&_button]:rounded-full [&_button]:border [&_button]:border-[#d5ded7] [&_button]:bg-[#f9fbfa] [&_button]:px-4 [&_button]:py-2.5 [&_button]:text-[13px] [&_button]:leading-normal [&_button]:font-medium [&_p]:mb-2 [&_p]:text-[11px] [&_p]:leading-normal [&_p]:text-[#77817d] [&>div]:flex [&>div]:gap-2.5">
                  <p role="status">
                    {dirty ? "Є незастосовані зміни" : "Пріоритети застосовано"}
                  </p>
                  <div>
                    <button
                      onClick={() => {
                        setDraft(defaultTogglers());
                        setApplied(defaultTogglers());
                      }}
                    >
                      Скинути
                    </button>
                    <button
                      className="primary-button flex-1 border-[#343837]! bg-[#343837]! !text-white"
                      onClick={() => {
                        setApplied(draft);
                        setWeightsOpen(false);
                      }}
                    >
                      Застосувати
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </aside>
        )}
        <aside
          className={`debug-inspector absolute top-3 right-3 bottom-auto z-5 max-h-[calc(100dvh-52px)] w-70 overflow-y-auto p-4 max-[700px]:top-auto max-[700px]:right-3 max-[700px]:bottom-8 max-[700px]:left-3 max-[700px]:max-h-[43dvh] max-[700px]:w-auto ${panelChrome}`}
          aria-label="Оцінка гексагону"
        >
          <>
            {!id ? (
              <div className="debug-empty py-2">
                <h1>Що впливає на оцінку?</h1>
                <p className="mt-3.5 text-[15px] text-[#77817d]">
                  Натисніть на гексагон або знайдіть адресу, щоб побачити
                  враховані POI та їхній внесок.
                </p>
              </div>
            ) : (
              <>
                <header className="debug-assessment-heading mb-1 flex items-center gap-2 [&_svg]:size-4.5 [&_svg]:text-[#405c4a]">
                  <SparklesIcon aria-hidden="true" />
                  <h1>Оцінка гексагону</h1>
                </header>
                <div
                  className="debug-selection mb-1.5 flex items-center gap-1.5 text-[10px] leading-4 text-[#7b8580] [&_code]:[font:inherit] [&_code]:tabular-nums"
                  title={id}
                >
                  <span>H3</span>
                  <code>{id}</code>
                  {points.data && (
                    <span
                      className="debug-poi-count ml-auto text-[10px] whitespace-nowrap text-[#77817d]"
                      title="POI за обраними фільтрами"
                    >
                      {mapPoints.length} POI
                    </span>
                  )}
                </div>
                <div className="debug-score-toolbar relative mb-3 grid min-h-19.5 grid-cols-[minmax(0,1fr)_112px] items-center gap-2 border-0 px-0 pt-1.5 pb-3 after:pointer-events-none after:absolute after:-inset-x-4 after:bottom-0 after:h-px after:bg-[#d9e1da] after:content-['']">
                  {details.isPending || details.isFetching ? (
                    <div
                      className="debug-score-skeleton flex min-h-14 items-center gap-2"
                      role="status"
                      aria-label="Завантаження оцінки"
                    >
                      <Skeleton className="debug-skeleton-number h-10.75! w-13! shrink-0 !rounded-sm bg-[#e4e9e5]!" />
                      <div>
                        <Skeleton className="debug-skeleton-caption !my-1.5 !h-2 !w-12 !rounded-sm bg-[#e4e9e5]!" />
                        <Skeleton className="debug-skeleton-caption !my-1.5 !h-2 !w-8 !rounded-sm bg-[#e4e9e5]!" />
                      </div>
                    </div>
                  ) : d ? (
                    <div
                      className="debug-score m-0 flex items-center gap-2 border-0 p-0 [&_span]:max-w-20 [&_span]:text-[10px] [&_span]:leading-[1.45] [&_span]:text-[#77817d] [&_strong]:text-[42px] [&_strong]:leading-[1.08] [&_strong]:font-semibold [&_strong]:tracking-[-2px]"
                      aria-label="Індекс комфорту"
                    >
                      <strong>{d.fresh}</strong>
                      <span>
                        Індекс
                        <br />
                        комфорту
                        <br />
                        зі 100
                      </span>
                    </div>
                  ) : (
                    <div className="debug-score m-0 flex items-center gap-2 border-0 p-0 [&_strong]:text-[42px] [&_strong]:leading-[1.08] [&_strong]:font-semibold [&_strong]:tracking-[-2px]">
                      <strong>—</strong>
                    </div>
                  )}
                  <div className="debug-score-controls flex flex-col items-stretch gap-1.25">
                    <nav
                      className="flex w-full gap-0.5 rounded-full bg-[#e9eeea] p-0.5"
                      aria-label="Деталі гексагона"
                    >
                      {[
                        { name: "Точки", title: "Точки", icon: MapPinIcon },
                        {
                          name: "Розрахунок",
                          title: "Бали",
                          icon: CalculatorIcon,
                        },
                      ].map(({ name, title, icon: Icon }) => (
                        <button
                          key={name}
                          className="flex flex-1 items-center justify-center gap-0.75 rounded-full border-0 bg-transparent px-1.5 py-1.25 text-[10px] leading-4 text-[#77817d] aria-pressed:bg-white aria-pressed:text-[#343837] aria-pressed:shadow-[0_1px_4px_#25392d12] [&_svg]:size-3"
                          aria-label={name}
                          title={name}
                          aria-pressed={tab === name}
                          onClick={() => setTab(name)}
                        >
                          <Icon />
                          {title}
                        </button>
                      ))}
                    </nav>
                    {tab === "Точки" && (
                      <div
                        className="debug-participation m-0 grid w-full grid-cols-3 gap-0.75"
                        role="group"
                        aria-label="Участь у розрахунку"
                      >
                        {[
                          {
                            value: "true",
                            title: "Враховані",
                            icon: CheckCircleIcon,
                          },
                          { value: "", title: "Усі", icon: Squares2X2Icon },
                          {
                            value: "false",
                            title: "Невраховані",
                            icon: MinusCircleIcon,
                          },
                        ].map(({ value, title, icon: Icon }) => (
                          <button
                            key={value}
                            className="grid h-6.25 w-full place-items-center rounded-lg border border-[#d9e1da] bg-transparent p-1 text-[10px] aria-pressed:border-[#a9c4b0] aria-pressed:bg-[#e6eee7] aria-pressed:text-[#405c4a] [&_svg]:size-3.75"
                            title={title}
                            aria-label={title}
                            aria-pressed={used === value}
                            onClick={() => {
                              setUsed(value);
                              setFocus(null);
                            }}
                          >
                            <Icon />
                          </button>
                        ))}
                      </div>
                    )}
                    {tab === "Розрахунок" && (
                      <ScoringGuide config={config} compact />
                    )}
                  </div>
                </div>
                {(tab === "Точки" ? points.isFetching : details.isFetching) ? (
                  <div
                    className="debug-list-skeleton [&>div]:border-b [&>div]:border-[#e5eae5] [&>div]:py-4"
                    role="status"
                    aria-label={
                      tab === "Точки"
                        ? "Завантаження POI"
                        : "Завантаження розрахунку"
                    }
                  >
                    {[0, 1, 2].map((index) => (
                      <div key={index}>
                        <Skeleton className="debug-skeleton-title !mb-3 !h-3 w-[65%]! !rounded-sm bg-[#e4e9e5]!" />
                        <Skeleton className="debug-skeleton-line mt-1.75! h-2.25! !w-full !rounded-sm bg-[#e4e9e5]!" />
                        <Skeleton className="debug-skeleton-line mt-1.75! h-2.25! w-[76%]! !rounded-sm bg-[#e4e9e5]!" />
                      </div>
                    ))}
                  </div>
                ) : (
                  tab === "Точки" && (
                    <>
                      {Array.from(
                        new Set(mapPoints.map((point) => point.category)),
                      ).map((name) => (
                        <DebugAccordion
                          key={name || "unknown"}
                          className="debug-point-group"
                          title={categoryLabels[name] || "Без категорії"}
                          value={
                            mapPoints.filter((point) => point.category === name)
                              .length
                          }
                          open={
                            expandedCategory?.hex === id &&
                            expandedCategory.category === name
                          }
                          onToggle={() => toggleCategory(name)}
                        >
                          {mapPoints
                            .filter((point) => point.category === name)
                            .map((point) => (
                              <article
                                key={point.kind + point.id}
                                className={
                                  focus?.kind === point.kind &&
                                  focus.id === point.id
                                    ? "is-focused rounded-2xl border-t border-[#e5eae5] bg-[#e6eee7] px-2.5 py-3.5"
                                    : "border-t border-[#e5eae5] py-3"
                                }
                              >
                                <button
                                  className="border-0 bg-transparent p-0 text-left text-[13px] leading-normal font-medium"
                                  onClick={() => setFocus(point)}
                                >
                                  {point.name || point.type}
                                </button>
                                <p className="my-1.5 text-xs text-[#77817d]">
                                  {point.distance.toFixed(0)} м від центра ·{" "}
                                  {point.inside
                                    ? "у гексагоні"
                                    : "поруч із гексагоном"}
                                </p>
                                <p className="debug-point-influence my-1.5 text-xs text-[#526c5d]">
                                  {point.influence}
                                </p>
                                <details className="text-[11px] text-[#77817d]">
                                  <summary>Дані POI</summary>
                                  <p>
                                    ID {point.id} · {point.type} ·{" "}
                                    {point.source} #{point.external_id}
                                  </p>
                                  <p>
                                    {point.lat}, {point.lon}
                                  </p>
                                  <p>
                                    {point.h3_id}
                                    {point.mismatch &&
                                      " · H3 не збігається з координатами"}
                                  </p>
                                </details>
                              </article>
                            ))}
                        </DebugAccordion>
                      ))}
                      {points.data && !mapPoints.length && (
                        <p>За цими фільтрами POI немає.</p>
                      )}
                    </>
                  )
                )}
                {tab === "Розрахунок" && d && !details.isFetching && (
                  <>
                    {d.categories.fresh
                      .filter((c) => !category || c.category === category)
                      .map((c) => (
                        <DebugAccordion
                          key={c.category}
                          className="debug-score-group"
                          title={categoryLabels[c.category] || c.category}
                          value={Number(c.score.toFixed(2))}
                          score={c.score}
                          open={
                            expandedCategory?.hex === id &&
                            expandedCategory.category === c.category
                          }
                          onToggle={() => toggleCategory(c.category)}
                        >
                          {d.steps
                            .filter((step) => step.category === c.category)
                            .map((step) => (
                              <article
                                key={step.type}
                                className="m-0 border-t border-[#e5eae5] py-3 text-xs"
                              >
                                <b className="text-[13px] font-medium">
                                  {step.type}
                                </b>
                                <p className="debug-point-influence my-1.5 text-xs text-[#526c5d]">
                                  Внесок у категорію —{" "}
                                  {step.contribution.toFixed(2)} бала.
                                </p>
                                <dl className="debug-step-values my-2.5 text-[11px] text-[#77817d] [&_dd]:m-0 [&_dd]:text-right [&_dd]:text-[#343837] [&_dd]:tabular-nums [&>div]:flex [&>div]:justify-between [&>div]:gap-2 [&>div]:py-0.75">
                                  <div>
                                    <dt>Бал типу</dt>
                                    <dd>{step.score.toFixed(2)}</dd>
                                  </div>
                                  <div>
                                    <dt>Вага типу</dt>
                                    <dd>{step.weight.toFixed(3)}</dd>
                                  </div>
                                  <div>
                                    <dt>Радіуси, м</dt>
                                    <dd>{step.radii.join(" / ")}</dd>
                                  </div>
                                </dl>
                                {step.used.map((point) => (
                                  <p
                                    key={point.id}
                                    className="my-1.5 text-xs text-[#77817d]"
                                  >
                                    POI #{point.id} ·{" "}
                                    {point.distance.toFixed(0)} м
                                    {point.routes &&
                                      " · маршрути " + point.routes.join(", ")}
                                  </p>
                                ))}
                                {step.destinations && (
                                  <details className="mt-2.5 text-[11px] text-[#77817d]">
                                    <summary>Транспортна мережа</summary>
                                    <p>
                                      Коефіцієнт {step.penalty} · бал мережі{" "}
                                      {step.network_score?.toFixed(2)}
                                    </p>
                                    {Object.entries(step.destinations).map(
                                      ([key, weight]) => (
                                        <p key={key}>
                                          Зупинка #{key} · {weight.toFixed(3)}
                                        </p>
                                      ),
                                    )}
                                  </details>
                                )}
                              </article>
                            ))}
                        </DebugAccordion>
                      ))}
                  </>
                )}
              </>
            )}
            {(cells.error ||
              details.error ||
              points.error ||
              weightedRatings.error) && (
              <p role="alert">
                {message(
                  cells.error ||
                    details.error ||
                    points.error ||
                    weightedRatings.error,
                )}
              </p>
            )}
          </>
        </aside>
      </section>
    </main>
  );
}
