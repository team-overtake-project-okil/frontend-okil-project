// Статус завантаження маршрутів і зупинок поверх карти
import { useTranslation } from "react-i18next";

interface RouteStatusProps {
  routesEnabled: boolean;
  selectedHexId: string | null;
  routesCount: number;
  routesFetching: boolean;
  routesError: boolean;
  stopsFetching: boolean;
  stopsError: boolean;
  onRetryRoutes: () => void;
  onRetryStops: () => void;
}

export function RouteStatus({
  routesEnabled,
  selectedHexId,
  routesCount,
  routesFetching,
  routesError,
  stopsFetching,
  stopsError,
  onRetryRoutes,
  onRetryStops,
}: RouteStatusProps) {
  const { t } = useTranslation();
  const message =
    !routesEnabled || !selectedHexId
      ? null
      : routesFetching
        ? t("routes.loading")
        : routesError
          ? t("routes.failed")
          : routesCount === 0
            ? t("routes.emptyHex")
            : t("routes.here", { count: routesCount });

  if (!message) return null;

  return (
    <div
      role="status"
      className="route-status absolute top-3 left-3 flex items-center gap-3 rounded-lg bg-white/90 px-3 py-2 text-sm shadow"
    >
      <div className="inline-text">{message}</div>
      {routesError && !routesFetching && (
        <button
          type="button"
          className="rounded border px-2 py-0.5"
          onClick={onRetryRoutes}
        >
          {t("common.retry")}
        </button>
      )}
      {stopsError && !stopsFetching && (
        <button
          type="button"
          className="rounded border px-2 py-0.5"
          onClick={onRetryStops}
        >
          {t("routes.retryStops")}
        </button>
      )}
    </div>
  );
}
