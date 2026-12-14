import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { renderCharacterSheetPdf } from "./character-sheet-pdf.js";
import { createTestApp, type TestApp } from "./test-app.js";
import { createWizard } from "./test-characters.js";

describe("Sheet PDF export", () => {
  let testApp: TestApp;
  const http = () => request(testApp.app.getHttpServer());

  beforeAll(async () => {
    testApp = await createTestApp();
  }, 60_000);

  afterAll(async () => {
    await testApp.close();
  });

  it("returns the sheet as a downloadable PDF", async () => {
    const id = await createWizard(testApp);
    const response = await http()
      .get(`/characters/${id}/sheet.pdf`)
      .buffer(true)
      .parse((res, callback) => {
        const chunks: Buffer[] = [];
        res.on("data", (chunk: Buffer) => chunks.push(chunk));
        res.on("end", () => callback(null, Buffer.concat(chunks)));
      })
      .expect(200);
    expect(response.headers["content-type"]).toBe("application/pdf");
    expect(response.headers["content-disposition"]).toBe('attachment; filename="elara.pdf"');
    expect((response.body as Buffer).subarray(0, 8).toString()).toBe("%PDF-1.7");
  });

  it("produces a tagged PDF, in English, with a document title", async () => {
    const id = await createWizard(testApp);
    const character = (await http().get(`/characters/${id}`)).body;
    const pdf = (await renderCharacterSheetPdf(character, { compress: false })).toString("latin1");
    expect(pdf).toContain("/MarkInfo");
    expect(pdf).toContain("/StructTreeRoot");
    expect(pdf).toContain("/Lang (en-US)");
    expect(pdf).toContain("/DisplayDocTitle true");
    for (const tag of ["/S /Document", "/S /H1", "/S /H2", "/S /P", "/S /L", "/S /LI"]) {
      expect(pdf).toContain(tag);
    }
  });

  it("404 for an unknown character", async () => {
    await http().get("/characters/00000000-0000-4000-8000-000000000000/sheet.pdf").expect(404);
  });
});
