import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registerPWA } from "./lib/pwaManager";

if (import.meta.env.PROD) {
  void registerPWA();
}

createRoot(document.getElementById("root")!).render(<App />);
