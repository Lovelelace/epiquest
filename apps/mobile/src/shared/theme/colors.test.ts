import { readFileSync } from "node:fs";
import { join } from "node:path";
import { colors } from "./colors";

const webTokens = readFileSync(join(__dirname, "../../../../web/src/app/globals.css"), "utf8");

describe("Theme colors", () => {
  it.each(Object.entries(colors))("%s is the same as on the web", (name, value) => {
    expect(webTokens).toContain(`--color-${name}: ${value};`);
  });
});
