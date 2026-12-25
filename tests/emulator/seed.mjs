// Test account and test data for the local emulators. Everything here is invented.
const project = "demo-sublist-web";
if (process.env.FIRESTORE_EMULATOR_HOST !== "127.0.0.1:18080") throw new Error("Nur über npm run emulator starten.");
const admin = { "Content-Type": "application/json", Authorization: "Bearer owner" };

async function send(method, url, body) {
  const response = await fetch(url, { method, headers: admin, body: JSON.stringify(body) });
  if (!response.ok) throw new Error(`${url}: ${response.status} ${await response.text()}`);
}

function encode(value) {
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } };
  if (typeof value === "number") return { integerValue: String(value) };
  if (typeof value === "string") return { stringValue: value };
  return { mapValue: { fields: Object.fromEntries(Object.entries(value).map(([key, item]) => [key, encode(item)])) } };
}

const sub = (name, logoKey, amountCents, startDate, categoryId, more = {}) => ({
  id: logoKey, name, logoKey, amountCents, currency: "EUR", billingCycle: "monthly", categoryId, paymentMethodId: "card",
  startDate, nextDueDate: startDate, status: "active", notes: "", ...more,
});

await send("POST", `http://127.0.0.1:19099/identitytoolkit.googleapis.com/v1/projects/${project}/accounts:batchCreate`, {
  users: [["demo-owner", "Test Owner"], ["demo-other", "Anderes Konto"]].map(([localId, displayName]) => ({
    localId, email: `${localId}@example.com`, displayName, emailVerified: true,
    providerUserInfo: [{ providerId: "google.com", rawId: localId, email: `${localId}@example.com`, displayName }],
  })),
});
await send("PATCH", `http://127.0.0.1:18080/v1/projects/${project}/databases/(default)/documents/sublist/data`, encode({
  categories: [
    { id: "work", name: "Produktivität", color: "#0f8cff" },
    { id: "streaming", name: "Streaming", color: "#ff5f57" },
    { id: "cloud", name: "Cloud-Speicher", color: "#5d6bff" },
  ],
  paymentMethods: [{ id: "card", name: "Testkarte", type: "credit_card", color: "#111827" }, { id: "bank", name: "Testkonto", type: "bank", color: "#0f8cff" }],
  subscriptions: [
    sub("Notion", "notion", 1200, "2026-01-02", "work"),
    sub("Google One", "googleone", 299, "2026-01-06", "cloud"),
    sub("Spotify", "spotify", 1299, "2026-01-24", "streaming"),
    sub("Figma", "figma", 1600, "2026-01-24", "work"),
    sub("Netflix", "netflix", 1799, "2026-01-24", "streaming"),
    sub("Dropbox", "dropbox", 1199, "2026-01-28", "cloud"),
    sub("Cloudflare", "cloudflare", 12000, "2025-01-31", "work", { billingCycle: "yearly", currency: "USD" }),
    sub("Eigenbau", "custom", 450, "2026-01-31", "work"),
    sub("Disney+", "disney-plus", 1099, "2025-06-15", "streaming", { status: "paused" }),
    sub("Claude", "claude", 2200, "2025-10-14", "work", { status: "archived", archivedAt: "2026-07-25" }),
  ],
  paymentHistory: [{ id: "old", subscriptionId: "spotify", date: "2025-12-24", amountCents: 1099, currency: "EUR", note: "Altpreis" }],
  settings: { defaultCurrency: "EUR", appearance: "system" },
}).mapValue);
console.log("Testdaten bereit. Beenden mit Ctrl+C.");
if (process.argv.includes("--wait")) setInterval(() => {}, 60_000);
