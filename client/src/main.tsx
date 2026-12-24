import { createRoot, hydrateRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
import "./blog-theme.css";
import { ErrorBoundary } from "./components/ErrorBoundary";

console.log("main.tsx loaded");

const rootElement = document.getElementById("root");
console.log("Root element:", rootElement);

if (!rootElement) {
  console.error("Root element not found!");
  document.body.innerHTML = '<div style="padding: 20px; font-family: sans-serif;"><h1>Error: Root element not found</h1><p>The application failed to initialize.</p></div>';
} else {
  try {
    const app = (
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    );
    // Public pages arrive prerendered (script/prerender.ts); attach to that HTML instead of redrawing it.
    // Blog pages from functions/blog/* carry data-replace: their markup is a crawler-friendly
    // preview, so the app renders fresh over it instead of hydrating.
    if (rootElement.hasChildNodes() && !rootElement.hasAttribute("data-replace")) {
      hydrateRoot(rootElement, app);
    } else {
      createRoot(rootElement).render(app);
    }
    console.log("App rendered successfully");
  } catch (error) {
    console.error("Error rendering app:", error);
    document.body.innerHTML = `<div style="padding: 20px; font-family: sans-serif;"><h1>Error</h1><p>${error}</p></div>`;
  }
}
