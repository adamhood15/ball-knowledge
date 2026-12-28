import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RosterSyncNotice } from "@/components/players/RosterSyncNotice";

const NOW = new Date("2026-12-28T12:00:00Z");
const LONG_AGO = new Date("2026-10-07T12:00:00Z");

function renderNotice({ rostersSyncedAt = LONG_AGO as Date | null, hasEveryRoster = true, leagueId = "league-1" } = {}) {
  return render(
    <RosterSyncNotice leagueId={leagueId} rostersSyncedAt={rostersSyncedAt} hasEveryRoster={hasEveryRoster} now={NOW} />,
  );
}
const dismiss = () => userEvent.setup().click(screen.getByRole("button", { name: /dismiss/i }));

describe("RosterSyncNotice", () => {
  beforeEach(() => sessionStorage.clear());

  it("closes the pop-up from its × button, but keeps saying how old the rosters are", async () => {
    renderNotice();
    expect(screen.getByRole("status")).toHaveTextContent(/may be out of date/i);

    await dismiss();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText(/rosters last synced 82 days ago/i)).toBeInTheDocument();
  });

  it("stays closed when the page is opened again in the same visit", async () => {
    const { unmount } = renderNotice();
    await dismiss();
    unmount();

    renderNotice();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("shows again for another league, or for a newer sync that has also gone out of date", async () => {
    const { unmount } = renderNotice();
    await dismiss();
    unmount();

    const otherLeague = renderNotice({ leagueId: "league-2" });
    expect(screen.getByRole("status")).toBeInTheDocument();
    otherLeague.unmount();

    renderNotice({ rostersSyncedAt: new Date("2026-12-20T12:00:00Z") });
    expect(screen.getByRole("status")).toBeInTheDocument();
  });

  it("keeps saying a roster is missing after that pop-up is closed", async () => {
    renderNotice({ rostersSyncedAt: null, hasEveryRoster: false });

    await dismiss();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByText(/some teams' rosters haven't synced/i)).toBeInTheDocument();
  });

  it("can still be closed when the browser refuses to save", async () => {
    const writeSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("Storage is full");
    });
    renderNotice({ leagueId: "league-full" });

    await dismiss();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    writeSpy.mockRestore();
  });

  it("can still be closed when the browser blocks storage", async () => {
    const blocked = () => {
      throw new Error("Storage is blocked");
    };
    const readSpy = vi.spyOn(Storage.prototype, "getItem").mockImplementation(blocked);
    const writeSpy = vi.spyOn(Storage.prototype, "setItem").mockImplementation(blocked);
    renderNotice({ leagueId: "league-blocked" });

    await dismiss();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    readSpy.mockRestore();
    writeSpy.mockRestore();
  });
});
