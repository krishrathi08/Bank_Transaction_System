import { afterEach, describe, expect, it, vi } from "vitest";
import { apiRequest, getFriendlyErrorMessage } from "../api/client";

function mockFetch(body, { ok = true, status = 200, json } = {}) {
  const fetchMock = vi.fn().mockResolvedValue({
    ok,
    status,
    json: json || (async () => body)
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("apiRequest", () => {
  it("sends JSON headers and returns the parsed body", async () => {
    const fetchMock = mockFetch({ accounts: [] });

    const data = await apiRequest("/api/accounts");

    expect(data).toEqual({ accounts: [] });
    const [path, options] = fetchMock.mock.calls[0];
    expect(path).toBe("/api/accounts");
    expect(options.headers["Content-Type"]).toBe("application/json");
    expect(options.headers.Authorization).toBeUndefined();
  });

  it("adds the bearer token when one is given", async () => {
    const fetchMock = mockFetch({});

    await apiRequest("/api/accounts", {}, "abc123");

    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer abc123");
  });

  it("merges caller headers and passes other options through", async () => {
    const fetchMock = mockFetch({});

    await apiRequest("/api/x", { method: "POST", body: "{}", headers: { "X-Test": "1" } });

    const [, options] = fetchMock.mock.calls[0];
    expect(options.method).toBe("POST");
    expect(options.body).toBe("{}");
    expect(options.headers["X-Test"]).toBe("1");
    expect(options.headers["Content-Type"]).toBe("application/json");
  });

  it("throws the server message and status for failed requests", async () => {
    mockFetch({ message: "Insufficient balance" }, { ok: false, status: 400 });

    await expect(apiRequest("/api/transactions")).rejects.toMatchObject({
      message: "Insufficient balance",
      status: 400
    });
  });

  it("falls back to a generic message when the error body is not JSON", async () => {
    mockFetch(null, {
      ok: false,
      status: 502,
      json: async () => {
        throw new SyntaxError("Unexpected token <");
      }
    });

    await expect(apiRequest("/api/x")).rejects.toMatchObject({ message: "Request failed", status: 502 });
  });

  it("returns an empty object when a successful response has no JSON body", async () => {
    mockFetch(null, {
      json: async () => {
        throw new SyntaxError("Unexpected end of JSON input");
      }
    });

    expect(await apiRequest("/api/x")).toEqual({});
  });
});

describe("getFriendlyErrorMessage", () => {
  it("explains network failures", () => {
    expect(getFriendlyErrorMessage(new TypeError("Failed to fetch"))).toMatch(/not reachable/);
  });

  it("passes through server messages and has a fallback", () => {
    expect(getFriendlyErrorMessage(new Error("Account is frozen"))).toBe("Account is frozen");
    expect(getFriendlyErrorMessage(new Error(""))).toBe("Request failed");
  });
});
