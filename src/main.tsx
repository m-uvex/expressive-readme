import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./app/App";
import { openSaves } from "./app/saves";
import "./app/styles.css";

const start = () =>
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );

openSaves().catch(() => {}).then(start);
