import { http as mock, HttpResponse } from "msw";
import { render, screen, waitFor } from "@testing-library/react";
import { clearTokens, writeTokens } from "@/shared/lib/index.js";
import { getLocale, reloadForLocale, saveLocale, type Locale } from "@/shared/config/locale.js";
import { aSession, makeAccessToken, server } from "@test/shared/index.js";
import { App } from "@/app/App.js";

vi.mock("@/shared/config/locale.js", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/shared/config/locale.js")>(),
  reloadForLocale: vi.fn(),
}));

function signIn(language: Locale | null) {
  server.use(mock.get("/api/auth/me", () =>
    HttpResponse.json(aSession({ user: { ...aSession().user, language } }))));
  writeTokens({ accessToken: makeAccessToken(), refreshToken: "r" });
  window.history.pushState({}, "", "/");
}

function signedInWithAccountLanguage(language: Locale | null) {
  signIn(language);
  return render(<App />);
}

function recordLanguageSaves() {
  const saved: unknown[] = [];
  server.use(mock.put("/api/user/language", async ({ request }) => {
    saved.push(await request.json());
    return new HttpResponse(null, { status: 204 });
  }));
  return saved;
}

beforeEach(() => {
  clearTokens();
  localStorage.removeItem("adpulse.language");
});

afterEach(() => {
  localStorage.removeItem("adpulse.language");
  document.documentElement.lang = "ru";
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe("the account's interface language", () => {
  it("switches a Russian browser to the English the account chose, behind the loading state", async () => {
    signedInWithAccountLanguage("en");

    await waitFor(() => expect(reloadForLocale).toHaveBeenCalledOnce());
    expect(getLocale()).toBe("en");
    expect(document.documentElement).toHaveAttribute("lang", "en");
    expect(screen.getByRole("status")).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("keeps the interface when the browser already uses the account's language", async () => {
    saveLocale("en");
    const saved = recordLanguageSaves();
    signedInWithAccountLanguage("en");

    expect(await screen.findByRole("navigation", { name: "Sections" })).toBeInTheDocument();
    expect(reloadForLocale).not.toHaveBeenCalled();
    expect(saved).toEqual([]);
  });

  it("hands the browser's choice to an account that has none", async () => {
    saveLocale("en");
    const saved = recordLanguageSaves();
    signedInWithAccountLanguage(null);

    await waitFor(() => expect(saved).toEqual([{ language: "en" }]));
    expect(await screen.findByRole("navigation", { name: "Sections" })).toBeInTheDocument();
    expect(reloadForLocale).not.toHaveBeenCalled();
  });

  it("saves nothing for an account without a language when the browser holds no choice", async () => {
    const saved = recordLanguageSaves();
    signedInWithAccountLanguage(null);

    expect(await screen.findByRole("navigation", { name: "Разделы" })).toBeInTheDocument();
    expect(saved).toEqual([]);
    expect(reloadForLocale).not.toHaveBeenCalled();
  });

  it("shows the interface instead of reloading when the browser cannot store the language", async () => {
    signIn("en");
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("Storage unavailable"); });
    render(<App />);

    expect(await screen.findByRole("navigation", { name: "Разделы" })).toBeInTheDocument();
    expect(reloadForLocale).not.toHaveBeenCalled();
  });
});
