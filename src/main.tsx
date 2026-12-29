import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import { ErrorBoundary } from "./components/common/ErrorBoundary";
import { installNativeTooltipDismiss } from "./lib/dismissNativeTooltips";
import "./styles.css";
import "./assets/fonts/local-fonts";

installNativeTooltipDismiss();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
