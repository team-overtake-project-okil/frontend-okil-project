import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./i18n";
import { Analytics } from "@vercel/analytics/react";
import Routes from "./Routes";
import "./styles/main.scss";
import { bindTheme } from "./lib/theme";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

bindTheme();

const queryClient = new QueryClient();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <Routes />
    </QueryClientProvider>
    <Analytics />
  </StrictMode>,
);
