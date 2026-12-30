import { renderToString } from "react-dom/server";
import { Router } from "wouter";
import App from "./App";
import { Navbar } from "./components/layout/Navbar";
import { Footer } from "./components/layout/Footer";

export function render(url: string) {
  return renderToString(
    <Router ssrPath={url}>
      <App />
    </Router>,
  );
}

/** The site's navbar and footer as HTML, for the blog pages the Cloudflare functions render. */
export function renderChrome(url: string) {
  const wrap = (node: React.ReactNode) => renderToString(<Router ssrPath={url}>{node}</Router>);
  return { nav: wrap(<Navbar />), footer: wrap(<Footer />) };
}
