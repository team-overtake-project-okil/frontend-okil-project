import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import App from "./App";
const HexDebug = lazy(() => import("./HexDebug"));

function Loading() {
  const { t } = useTranslation();
  return t("common.loading");
}

export default function Routes() {
  if (location.pathname.replace(/\/$/, "") === "/admin/hex-debug")
    return (
      <Suspense fallback={<Loading />}>
        <HexDebug />
      </Suspense>
    );
  return <App />;
}
