import GlobalLoadingIndicator from "./GlobalLoadingIndicator.jsx";
import React from "react";
import { createRoot } from "react-dom/client";
import AuthGate from "./AuthGate.jsx";
import "./styles.css";
import "./light-theme.css";
import "./theme.js";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AuthGate />
    <GlobalLoadingIndicator/>
  </React.StrictMode>,
);
