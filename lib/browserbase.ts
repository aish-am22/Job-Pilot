import { browserbase, Stagehand } from "@browserbasehq/stagehand";

const companyResearchModel = "google/gemini-3.5-flash-lite";

export async function createCompanyResearchBrowser() {
  const browserbaseApiKey = process.env.BROWSERBASE_API_KEY;
  const browserbaseProjectId = process.env.BROWSERBASE_PROJECT_ID;
  const geminiApiKey = process.env.GEMINI_API_KEY;
  if (!browserbaseApiKey || !browserbaseProjectId || !geminiApiKey) {
    throw new Error("Company research browser is not configured.");
  }

  const browser = await browserbase.launch({
    apiKey: browserbaseApiKey,
    projectId: browserbaseProjectId,
  });

  try {
    const stagehand = await Stagehand.create({
      browser,
      model: { modelName: companyResearchModel, apiKey: geminiApiKey },
      domSettleTimeoutMs: 3000,
      logging: { level: "error" },
    });
    return { browser, stagehand };
  } catch (error) {
    await browser.close();
    throw error;
  }
}
