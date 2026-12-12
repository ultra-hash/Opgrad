import { chromium } from "playwright";

const BASE = "http://localhost:3000";
const b = await chromium.launch();
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
const p = await ctx.newPage();

await p.goto(`${BASE}/login`, { waitUntil: "networkidle", timeout: 60000 });
await p.waitForTimeout(800);
await p.screenshot({ path: "scripts/shots/qa-app-login.png", fullPage: true });

await p.fill("#email", "admin@opgrad.dev");
await p.fill("#password", "password");
await p.click('button[type=submit]');
await p.waitForURL("**/dashboard", { timeout: 15000 });
await p.waitForTimeout(1200);
await p.screenshot({ path: "scripts/shots/qa-app-dashboard.png", fullPage: true });

const projLink = await p.evaluate(() => {
  const a = [...document.querySelectorAll('a[href^="/project/"]')].find(
    (x) => !x.href.includes("/new") && x.getAttribute("aria-label"),
  );
  return a?.getAttribute("href") ?? null;
});
if (projLink) {
  await p.goto(`${BASE}${projLink}`, { waitUntil: "networkidle" });
  await p.waitForTimeout(1000);
  await p.screenshot({ path: "scripts/shots/qa-app-project.png", fullPage: true });

  const issue = await p.evaluate(
    () => document.querySelector('a[href^="/issue/"]')?.getAttribute("href") ?? null,
  );
  if (issue) {
    await p.goto(`${BASE}${issue}`, { waitUntil: "networkidle" });
    await p.waitForTimeout(1000);
    await p.screenshot({ path: "scripts/shots/qa-app-issue.png", fullPage: true });
  }
}

await b.close();
console.log("done");