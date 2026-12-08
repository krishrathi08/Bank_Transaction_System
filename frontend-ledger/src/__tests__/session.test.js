import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearStoredSession, getStoredSession, storeSession } from "../api/session";

function createStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key)
  };
}

beforeEach(() => {
  vi.stubGlobal("localStorage", createStorage());
});

describe("session storage", () => {
  it("returns an empty session when nothing is stored", () => {
    expect(getStoredSession()).toEqual({ token: "", user: null });
  });

  it("round-trips a session", () => {
    const session = { token: "t0k3n", user: { _id: "1", name: "Asha", role: "CUSTOMER" } };

    storeSession(session);

    expect(getStoredSession()).toEqual(session);
  });

  it("clears the stored session", () => {
    storeSession({ token: "t", user: { name: "A" } });

    clearStoredSession();

    expect(getStoredSession()).toEqual({ token: "", user: null });
  });

  it("ignores corrupt stored user data", () => {
    localStorage.setItem("ledger_token", "t");
    localStorage.setItem("ledger_user", "{not json");

    expect(getStoredSession()).toEqual({ token: "", user: null });
  });

  it("needs both a token and a user", () => {
    localStorage.setItem("ledger_token", "t");

    expect(getStoredSession()).toEqual({ token: "", user: null });
  });
});
