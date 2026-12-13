// Статус завантаження маршрутів і зупинок поверх карти
import { ArrowPathIcon, ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import BusIcon from "../../icons/bus";

export type DestinationRouteStatus = {
  state: "loading" | "error";
  message: string;
  onRetry: () => void;
};

interface RouteStatusProps {
  routesEnabled?: boolean;
  selectedHexId?: string | null;
  routesCount?: number;
  routesFetching?: boolean;
  routesError?: boolean;
  stopsFetching?: boolean;
  stopsError?: boolean;
  onRetryRoutes?: () => void;
  onRetryStops?: () => void;
  destinationStatus?: DestinationRouteStatus;
}

export function RouteStatus({
  routesEnabled,
  selectedHexId,
  routesCount = 0,
  routesFetching,
  routesError,
  stopsFetching,
  stopsError,
  onRetryRoutes,
  onRetryStops,
  destinationStatus,
}: RouteStatusProps) {
  const { t } = useTranslation();
  const reduceMotion = useReducedMotion();
  const message =
    !routesEnabled || !selectedHexId
      ? null
      : routesFetching
        ? t("map.loadingRoutes")
        : routesError
          ? t("map.routesFailed")
          : routesCount === 0
            ? t("map.noRouteStops")
            : t("map.routesHere", { count: routesCount });

  const animation = {
    initial: { opacity: 0, y: reduceMotion ? 0 : 7 },
    animate: { opacity: 1, y: 0 },
    exit: { opacity: 0, y: reduceMotion ? 0 : 5, pointerEvents: "none" as const },
    transition: { duration: reduceMotion ? 0 : 0.2, ease: "easeOut" as const },
  };

  return (
    <div className="route-status">
      <AnimatePresence mode="wait">
      {message && (
        <motion.div key={`routes:${message}`} className="route-status-card" {...animation}>
          {routesFetching ? <ArrowPathIcon className="route-status-spinner" aria-hidden="true" />
            : routesError ? <ExclamationTriangleIcon aria-hidden="true" /> : <BusIcon aria-hidden="true" />}
          <span role="status">{message}</span>
          {routesError && !routesFetching && (
            <button type="button" onClick={onRetryRoutes}>{t("common.retry")}</button>
          )}
          {stopsError && !stopsFetching && (
            <button type="button" onClick={onRetryStops}>{t("map.retryStops")}</button>
          )}
        </motion.div>
      )}
      </AnimatePresence>
      <AnimatePresence mode="wait">
      {destinationStatus && (
        <motion.div key={`destination:${destinationStatus.message}`} className="route-status-card" {...animation}>
          {destinationStatus.state === "loading"
            ? <ArrowPathIcon className="route-status-spinner" aria-hidden="true" />
            : <ExclamationTriangleIcon aria-hidden="true" />}
          <span role="status">{destinationStatus.message}</span>
          {destinationStatus.state === "error" && (
            <button type="button" onClick={destinationStatus.onRetry}>{t("common.retry")}</button>
          )}
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
