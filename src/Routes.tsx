import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import App from "./App";
const HexDebug = lazy(() => import("./HexDebug"));
export default function Routes() {
  const { t } = useTranslation();
  if (location.pathname.replace(/\/$/, "") === "/admin/hex-debug")
    return (
      <Suspense fallback={t("common.loading")}>
        <HexDebug />
      </Suspense>
    );
  return <App />;
}
