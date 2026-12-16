import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./styles.css";
import "./mobile-layout.css";
import "./theme.css";
import "./role-dashboard.css";
import { restoreLanguage } from "./i18n.js";
import AccountDeletionInfo from "./components/AccountDeletionInfo.jsx";
restoreLanguage();
if ("serviceWorker" in navigator && import.meta.env.PROD)
  navigator.serviceWorker.register("/sw.js").catch(() => {});
const Root =
  window.location.pathname === "/account-deletion" ? AccountDeletionInfo : App;
createRoot(document.getElementById("root")).render(<Root />);
