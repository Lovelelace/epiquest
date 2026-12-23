import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RulesLookup } from "./RulesLookup";

const prone = { id: "c1", slug: "prone", name: "Prone" };
const searchSrd = vi.fn<(entity: string, params: unknown) => Promise<unknown>>(() =>
  Promise.resolve({ items: [prone], page: 1, pageSize: 15, total: 1 }),
);

vi.mock("@/shared/lib/srd", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  searchSrd: (entity: string, params: unknown) => searchSrd(entity, params),
  getSrdEntry: () =>
    Promise.resolve({
      ...prone,
      description: "",
      data: { desc: ["A prone creature's only movement option is to crawl."] },
    }),
}));

afterEach(cleanup);

describe("RulesLookup", () => {
  it("searches a kind of rule, opens an entry and comes back to the results", async () => {
    render(<RulesLookup />);
    fireEvent.change(screen.getByLabelText("Look in"), { target: { value: "conditions" } });
    fireEvent.change(screen.getByLabelText("Name or text"), { target: { value: "prone" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(searchSrd).toHaveBeenCalledWith("conditions", { q: "prone", pageSize: 15 });
    expect(await screen.findByText("1 conditions found.")).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Prone" }));
    const title = await screen.findByRole("heading", { level: 3, name: "Prone" });
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(screen.getByText(/only movement option is to crawl/)).toBeDefined();

    fireEvent.click(screen.getByRole("button", { name: "Back to the results" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Prone" }));
  });

  it("has no accessibility violations", async () => {
    const { container } = render(<RulesLookup />);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await screen.findByRole("button", { name: "Prone" });
    expect((await axe.run(container)).violations).toEqual([]);
  });
});
