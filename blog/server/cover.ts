// Branded 1200x630 cover image for an article: title and topic label on Eazytaxes colours.
// Used as the article's social preview (og:image) and as the card image when there's no photo.

import { ImageResponse, GoogleFont } from "@cf-wasm/og/workerd";
import { t } from "@cf-wasm/og/html-to-react";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function coverResponse(title: string, label: string, ctx?: { waitUntil(p: Promise<unknown>): void }) {
  // Long titles get a smaller size so they fit in four lines.
  const size = title.length > 90 ? 52 : title.length > 60 ? 60 : 70;
  // Satori adds padding outside fixed sizes, so the frame has no padding and the content box is sized explicitly.
  const html = `
  <div style="display:flex;width:1200px;height:630px;background:linear-gradient(135deg,#0b1f2a 0%,#0f3a47 55%,#1c7f8f 100%);color:#ffffff;font-family:Montserrat">
    <div style="display:flex;flex-direction:column;justify-content:space-between;width:1056px;height:502px;margin:64px 72px">
      <div style="display:flex;align-items:center;justify-content:space-between;width:1056px">
        <div style="display:flex;font-size:34px;font-weight:700;letter-spacing:-0.5px">
          <span style="color:#ffffff">eazy</span><span style="color:#3FB9CB">taxes</span><span style="color:#ffffff;margin-left:10px">Inc.</span>
        </div>
        <div style="display:flex;font-size:20px;font-weight:700;letter-spacing:3px;color:#9fe3ec">${esc(label.toUpperCase())}</div>
      </div>
      <div style="display:flex;font-size:${size}px;font-weight:800;line-height:1.12;letter-spacing:-1px;width:1056px">${esc(title)}</div>
      <div style="display:flex;align-items:center;justify-content:space-between;width:1056px;font-size:24px;color:#cfeff3">
        <span>US tax, explained · reviewed by our team</span>
        <span style="display:flex;width:96px;height:8px;border-radius:4px;background:#3FB9CB"></span>
      </div>
    </div>
  </div>`;
  return new ImageResponse(t(html), {
    width: 1200,
    height: 630,
    fonts: [new GoogleFont("Montserrat", { weight: 700 }), new GoogleFont("Montserrat", { weight: 800 })],
    executionCtx: ctx,
    headers: { "Cache-Control": "public, max-age=86400, s-maxage=604800" },
  });
}
