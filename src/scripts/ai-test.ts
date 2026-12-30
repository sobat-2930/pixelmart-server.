import "dotenv/config";

const key = process.env.AI_API_KEY?.trim();
const model = process.env.AI_MODEL?.trim() || "gemini-2.5-flash";
const base = "https://generativelanguage.googleapis.com/v1beta";

async function main() {
  if (!key) {
    console.log("AI_API_KEY is missing in .env");
    return;
  }

  const list = await fetch(`${base}/models?pageSize=100`, { headers: { "x-goog-api-key": key } });
  console.log(`Model list status: ${list.status}`);
  if (!list.ok) {
    console.log((await list.text()).slice(0, 400));
    return;
  }

  const data = (await list.json()) as {
    models?: { name: string; supportedGenerationMethods?: string[] }[];
  };
  const usable = (data.models ?? [])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace("models/", ""));

  console.log("\nFlash models your key can use:");
  usable.filter((name) => name.includes("flash")).forEach((name) => console.log(`  ${name}`));

  const res = await fetch(`${base}/models/${model}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with the single word: ok" }] }] }),
  });
  console.log(`\nTest call with "${model}": status ${res.status}`);
  console.log((await res.text()).slice(0, 500));
}

main().catch((error) => console.error("Failed:", error instanceof Error ? error.message : error));
