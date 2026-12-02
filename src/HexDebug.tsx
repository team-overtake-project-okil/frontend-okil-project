import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { primaryButton, secondaryButton } from "./components/map/chrome";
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
import { RouteStatus } from "./components/mapbox/RouteStatus";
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
  "hex-debug relative h-dvh overflow-hidden bg-[#f8faf9] font-sans text-[13px] leading-normal text-[#343837] [&_button]:cursor-pointer [&_button]:[font:inherit] [&_button:disabled]:cursor-default [&_button:disabled]:opacity-50 [&_button]:focus-visible:outline-2 [&_button]:focus-visible:outline-offset-[3px] [&_button]:focus-visible:outline-[#819c88] [&_h1]:text-base [&_h1]:leading-normal [&_h1]:font-semibold [&_h1]:tracking-[-0.3px] [&_h2]:text-base [&_h2]:leading-normal [&_h2]:font-semibold [&_h2]:tracking-[-0.3px] [&_h3]:text-[13px] [&_h3]:font-medium [&_input]:min-w-0 [&_input]:[font:inherit] [&_input]:focus-visible:outline-2 [&_input]:focus-visible:outline-offset-[3px] [&_input]:focus-visible:outline-[#819c88] [&_svg]:size-5 [&_svg]:shrink-0 **:[[role=alert]]:text-sm **:[[role=alert]]:text-[#a44c46]";
const toolbarButton =
  "debug-toolbar-button inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-[#e7ebe7] bg-[#f9fbfa] px-4.5 py-2.5 text-[13px] leading-normal font-medium whitespace-nowrap text-[#343837] shadow-[0_3px_10px_#25392d10] [&_svg]:size-4.5 aria-expanded:border-[#b7cdbb] aria-expanded:bg-[#e6eee7] aria-expanded:text-[#405c4a] max-[700px]:min-h-10 max-[700px]:px-3 max-[700px]:py-2 max-[700px]:text-xs";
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
        className="w-[min(400px,calc(100%-32px))] rounded-[28px] border border-[#e5eae5] bg-white p-7 **:[[role=alert]]:mt-3.5 [&_label]:my-4 [&_label]:block [&_label]:text-sm [&_input]:mt-1.5 [&_input]:block [&_input]:w-full [&_input]:rounded-xl [&_input]:border-0 [&_input]:bg-[#f1f5f2] [&_input]:px-3.5 [&_input]:py-3.25 [&_input]:text-[#343837] [&_button]:rounded-full [&_button]:border-0 [&_button]:bg-[#405c4a] [&_button]:px-5 [&_button]:py-3 [&_button]:text-white"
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
          <p role="status" className="debug-login-status px-0 pt-6 pb-2 text-[13px] text-[#77817d]">
            Відновлюємо сесію…
          </p>
        ) : (
          <>
            <label>
              Логін
              <input required name="name" autoComplete="username" />
            </label>
            <label>
              Пароль
              <input
                required
                name="password"
                type="password"
                autoComplete="current-password"
              />
            </label>
            <button disabled={busy}>{busy ? "Входимо…" : "Увійти"}</button>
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
  const [applyReminder, setApplyReminder] = useState(0);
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
  const resultsViewport = useRef<HTMLDivElement>(null);
  const resultsState = useRef<{ loading: boolean; height: number } | null>(null);
  const resultsAnimation = useRef<Animation | null>(null);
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
  const resultsLoading = tab === "Точки" ? points.isFetching : details.isFetching;
  useLayoutEffect(() => {
    const viewport = resultsViewport.current;
    if (!viewport) {
      resultsAnimation.current?.cancel();
      resultsAnimation.current = null;
      resultsState.current = null;
      return;
    }
    const height = viewport.firstElementChild?.getBoundingClientRect().height ?? 0;
    const previous = resultsState.current;
    resultsState.current = { loading: resultsLoading, height };
    if (!previous || previous.loading === resultsLoading || previous.height === height ||
        typeof viewport.animate !== "function" ||
        window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const from = resultsAnimation.current ? viewport.getBoundingClientRect().height : previous.height;
    resultsAnimation.current?.cancel();
    const animation = viewport.animate(
      [{ height: `${from}px` }, { height: `${height}px` }],
      { duration: 220, easing: "cubic-bezier(0.22, 0.8, 0.25, 1)" },
    );
    resultsAnimation.current = animation;
    animation.onfinish = () => { resultsAnimation.current = null; };
  });
  useEffect(() => () => resultsAnimation.current?.cancel(), []);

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
  const ratingsLoading = cells.isFetching || (!category && weightedRatings.isFetching);
  const ratingsFailed = cells.isError || (!category && weightedRatings.isError);
  return (
    <main
      className={hexDebug}
    >
      <header className={`debug-header pointer-events-none absolute top-3 z-10 flex items-start gap-2 transition-[left] duration-200 max-[700px]:flex-wrap max-[700px]:gap-1.5 *:pointer-events-auto ${viewOpen || weightsOpen ? "left-77 right-77 max-[1100px]:right-3 max-[900px]:left-3 max-[900px]:right-3" : "left-3 right-77 max-[900px]:right-3"}`}>
        {!viewOpen && (
          <button
            className={toolbarButton}
            type="button"
            aria-expanded={false}
            onClick={() => {
              setViewOpen(true);
              setWeightsOpen(false);
            }}
          >
            <Squares2X2Icon aria-hidden="true" />
            Вигляд
          </button>
        )}
        {!weightsOpen && (
          <button
            className={`debug-priorities ${toolbarButton}`}
            aria-expanded={false}
            onClick={() => {
              setWeightsOpen(true);
              setViewOpen(false);
            }}
          >
            <SlidersHorizontal aria-hidden="true" />
            Пріоритети
          </button>
        )}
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
      </header>
      <section className="debug-workspace absolute inset-0">
        <div className="debug-map-area absolute inset-0">
          <DebugMap
            cells={cells.data || noCells}
            scores={scores}
            ratingsLoading={ratingsLoading}
            difference={false}
            selected={id}
            dots={showAll ? globalDots : mapPoints}
            focus={focusedPoint}
            onPointSelect={showAll ? selectPoint : setFocus}
            onSelect={(hexId) => {
              if (dirty) {
                setViewOpen(false);
                setWeightsOpen(true);
                setApplyReminder((current) => current + 1);
              }
              select(hexId);
            }}
            onView={view}
          />
          <RouteStatus
            destinationStatus={ratingsLoading || ratingsFailed ? {
              state: ratingsLoading ? "loading" : "error",
              message: ratingsLoading
                ? "Завантажуємо оцінки гексагонів…"
                : "Не вдалося завантажити оцінки.",
              onRetry: () => {
                if (cells.isError) void cells.refetch();
                if (!category && weightedRatings.isError) void weightedRatings.refetch();
              },
            } : undefined}
          />
        </div>
        <DebugView
          open={viewOpen}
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

        <aside
          className={`debug-inspector showing-weights weights-panel debug-left-panel absolute top-3 bottom-10 left-3 z-5 flex w-70 flex-col overflow-hidden p-0 max-[700px]:top-29.5 max-[700px]:bottom-8 max-[700px]:w-[min(280px,calc(100%-24px))] ${panelChrome}`}
          hidden={!weightsOpen}
          inert={!weightsOpen}
          aria-label="Пріоритети"
        >
          <div className="panel-deck">
            <div className="panel-face weights-face">
              <header className="assistant-panel-heading">
                <SlidersHorizontal aria-hidden="true" />
                <h2 className="priorities-label">
                  Пріоритети
                  <span className={`priorities-mark ${dirty ? "is-on" : ""}`} aria-hidden="true">
                    <span><span className="priorities-mark-dot">•</span></span>
                  </span>
                </h2>
                <button
                  type="button"
                  className="weights-close"
                  aria-label="Закрити налаштування"
                  onClick={() => setWeightsOpen(false)}
                >
                  <XMarkIcon aria-hidden="true" />
                </button>
              </header>
              <div className="weights-list">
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
              <div className="panel-actions">
                <div className="text-block" role="status">
                  {dirty ? "Є незастосовані зміни" : "Пріоритети застосовано"}
                </div>
                <div>
                  <button
                    className={secondaryButton}
                    onClick={() => {
                      setDraft(defaultTogglers());
                      setApplied(defaultTogglers());
                    }}
                  >
                    Скинути
                  </button>
                  <button
                    className={`${primaryButton} weights-apply`}
                    data-dirty={dirty}
                    onClick={() => {
                      setApplyReminder(0);
                      setApplied(draft);
                      setWeightsOpen(false);
                    }}
                    data-apply-reminder={dirty && applyReminder > 0}
                    onAnimationEnd={() => setApplyReminder(0)}
                  >
                    Застосувати
                  </button>
                </div>
              </div>
            </div>
          </div>
        </aside>
        <aside className={`debug-inspector debug-assessment absolute top-3 right-3 z-5 max-h-[calc(100dvh-52px)] w-70 overflow-y-auto p-4 max-[700px]:top-auto max-[700px]:right-3 max-[700px]:bottom-8 max-[700px]:left-3 max-[700px]:max-h-[43dvh] max-[700px]:w-auto ${panelChrome}`} aria-label="Оцінка гексагону">
          <>
            {!id ? (
              <div className="debug-empty py-2 [&_p]:mt-3.5 [&_p]:text-[15px] [&_p]:text-[#77817d]">
                <header className="debug-assessment-heading assistant-panel-heading panel-corner-heading mb-1 flex items-center gap-2 [&_svg]:size-4.5 [&_svg]:text-[#405c4a]">
                  <SparklesIcon aria-hidden="true" />
                  <h2>Оцінка гексагону</h2>
                </header>
                <p>
                  Оберіть гексагон на карті, щоб побачити його індекс комфорту.
                </p>
              </div>
            ) : (
              <>
                <header className="debug-assessment-heading assistant-panel-heading panel-corner-heading mb-1 flex items-center gap-2 [&_svg]:size-4.5 [&_svg]:text-[#405c4a]">
                  <SparklesIcon aria-hidden="true" />
                  <h2>Оцінка гексагону</h2>
                  <button type="button" aria-label="Закрити оцінки" onClick={() => select("")}>
                    <XMarkIcon aria-hidden="true" />
                  </button>
                </header>
                <div className="debug-selection mb-1.5 flex items-center gap-1.5 text-[10px] leading-4 text-[#7b8580] [&_code]:[font:inherit] [&_code]:tabular-nums" title={id}>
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
                <div className="debug-score-toolbar relative mb-3 grid min-h-19.5 grid-cols-[minmax(0,1fr)_112px] items-center gap-2 px-0 pt-1.5 pb-3 after:pointer-events-none after:absolute after:-inset-x-4 after:bottom-0 after:h-px after:bg-[#d9e1da] after:content-['']">
                  {details.isPending || details.isFetching ? (
                    <div
                      key={id}
                      className="debug-score-skeleton assessment-score-result flex min-h-14 items-center gap-2"
                      role="status"
                      aria-label="Завантаження оцінки"
                    >
                      <Skeleton className="assessment-placeholder assessment-placeholder-number" />
                      <div className="assessment-placeholder-caption" aria-hidden="true">
                        <Skeleton className="assessment-placeholder" />
                        <Skeleton className="assessment-placeholder" />
                        <Skeleton className="assessment-placeholder" />
                      </div>
                    </div>
                  ) : (
                    <div
                      key={`${id}:${d?.fresh ?? "--"}`}
                      className="debug-score assessment-score-result m-0 flex items-center gap-2 border-0 p-0 [&_span]:max-w-20 [&_span]:text-[10px] [&_span]:leading-[1.45] [&_span]:text-[#77817d] [&_strong]:text-[42px] [&_strong]:leading-[1.08] [&_strong]:font-semibold [&_strong]:tracking-[-2px]"
                      aria-label="Індекс комфорту"
                    >
                      <strong>{d?.fresh ?? "--"}</strong>
                      <span>Індекс комфорту<br />зі 100</span>
                    </div>
                  )}
                  <div className="debug-score-controls flex flex-col items-stretch gap-1.25 [&_nav]:flex [&_nav]:w-full [&_nav]:gap-0.5 [&_nav]:rounded-full [&_nav]:bg-[#e9eeea] [&_nav]:p-0.5 [&_nav_button]:flex [&_nav_button]:flex-1 [&_nav_button]:items-center [&_nav_button]:justify-center [&_nav_button]:gap-0.75 [&_nav_button]:rounded-full [&_nav_button]:border-0 [&_nav_button]:bg-transparent [&_nav_button]:px-1.5 [&_nav_button]:py-1.25 [&_nav_button]:text-[10px] [&_nav_button]:leading-4 [&_nav_button]:text-[#77817d] [&_nav_button]:aria-pressed:bg-white [&_nav_button]:aria-pressed:text-[#343837] [&_nav_button]:aria-pressed:shadow-[0_1px_4px_#25392d12] [&_nav_svg]:size-3">
                    <nav aria-label="Деталі гексагона">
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
                        className="debug-participation m-0 grid w-full grid-cols-3 gap-0.75 [&_button]:grid [&_button]:h-6.25 [&_button]:w-full [&_button]:place-items-center [&_button]:rounded-lg [&_button]:border [&_button]:border-[#d9e1da] [&_button]:bg-transparent [&_button]:p-1 [&_button]:text-[10px] [&_button]:aria-pressed:border-[#a9c4b0] [&_button]:aria-pressed:bg-[#e6eee7] [&_button]:aria-pressed:text-[#405c4a] [&_svg]:size-3.75"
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
                <div ref={resultsViewport} className="debug-assessment-results-viewport">
                  <div key={tab} className="debug-assessment-results">
                    {resultsLoading ? (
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
                          <div key={index} className="assessment-category-skeleton" aria-hidden="true">
                            <div className="assessment-category-skeleton-heading">
                              <Skeleton className="assessment-placeholder assessment-placeholder-title" />
                              <Skeleton className="assessment-placeholder assessment-placeholder-value" />
                            </div>
                            <Skeleton className="assessment-placeholder assessment-placeholder-bar" />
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
                              className="debug-point-group [&_button]:border-0 [&_button]:bg-transparent [&_button]:p-0 [&_button]:text-left [&_button]:text-[13px] [&_button]:leading-normal [&_button]:font-medium"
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
                                        ? "is-focused"
                                        : ""
                                    }
                                  >
                                    <button onClick={() => setFocus(point)}>
                                      {point.name || point.type}
                                    </button>
                                    <p>
                                      {point.distance.toFixed(0)} м від центра ·{" "}
                                      {point.inside
                                        ? "у гексагоні"
                                        : "поруч із гексагоном"}
                                    </p>
                                    <p className="debug-point-influence my-1.5 text-xs text-[#526c5d]">
                                      {point.influence}
                                    </p>
                                    <details>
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
                              className="debug-score-group [&_b]:text-[13px] [&_b]:font-medium"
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
                                  <article key={step.type}>
                                    <b>{step.type}</b>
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
                                      <p key={point.id}>
                                        POI #{point.id} ·{" "}
                                        {point.distance.toFixed(0)} м
                                        {point.routes &&
                                          " · маршрути " + point.routes.join(", ")}
                                      </p>
                                    ))}
                                    {step.destinations && (
                                      <details>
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
                  </div>
                </div>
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
