import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from "vitest";
import type { PhotoSearch } from "./photos.types";

const hits = {
  hits: [
    { id: 1, webformatURL: "https://cdn.pixabay.com/photo/dog_640.jpg", user: "Ana" },
    { id: 2, webformatURL: "https://cdn.pixabay.com/photo/puppy_640.jpg", user: "Luis" },
  ],
};
const answer = (body: object, status = 200) =>
  ({ ok: status < 400, status, json: () => Promise.resolve(body) }) as Response;
// A fresh module is a page reload: the in-memory searches are gone, the storage stays.
const load = async () => (await import("./photos")).searchPhotos;
const dog: PhotoSearch = { source: "pixabay", key: "secret key", query: "vet dog", ratio: "4 / 3" };
const requested = (fetch: MockInstance<typeof globalThis.fetch>, call = 0) =>
  new URL(String(fetch.mock.calls[call][0])).searchParams;

let fetch: MockInstance<typeof globalThis.fetch>;

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(answer(hits));
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("searchPhotos from Pixabay", () => {
  it("asks for safe photos matching the query and returns them with their authors, best match first", async () => {
    const search = await load();
    await expect(search(dog)).resolves.toEqual([
      { id: "pixabay:1", src: "https://cdn.pixabay.com/photo/dog_640.jpg", credit: "Ana" },
      { id: "pixabay:2", src: "https://cdn.pixabay.com/photo/puppy_640.jpg", credit: "Luis" },
    ]);
    expect(String(fetch.mock.calls[0][0])).toMatch(/^https:\/\/pixabay\.com\/api\/\?/);
    expect(Object.fromEntries(requested(fetch))).toEqual({
      key: "secret key",
      q: "vet dog",
      image_type: "photo",
      safesearch: "true",
      per_page: "10",
      orientation: "horizontal",
    });
  });

  it("picks the orientation from the ratio", async () => {
    const search = await load();
    const orientation = async (ratio: string) => {
      fetch.mockClear();
      await search({ ...dog, query: `dog ${ratio}`, ratio });
      return requested(fetch).get("orientation");
    };
    expect(await orientation("16 / 9")).toBe("horizontal");
    expect(await orientation("3/4")).toBe("vertical");
    expect(await orientation("2")).toBe("horizontal");
    expect(await orientation("1 / 1")).toBeNull();
    expect(await orientation("auto")).toBeNull();
  });

  it("sends a supported primary language and leaves out the rest", async () => {
    const search = await load();
    await search({ ...dog, lang: "es-AR" });
    await search({ ...dog, query: "dog", lang: "xx" });
    await search({ ...dog, query: "cat", lang: "" });
    expect(requested(fetch, 0).get("lang")).toBe("es");
    expect(requested(fetch, 1).has("lang")).toBe(false);
    expect(requested(fetch, 2).has("lang")).toBe(false);
  });

  it("asks only for pictures with a transparent background when the search wants a cut-out", async () => {
    const search = await load();
    await search({ ...dog, transparent: true });
    await search({ ...dog, query: "cat" });

    expect(requested(fetch, 0).get("colors")).toBe("transparent");
    expect(requested(fetch, 1).has("colors")).toBe(false);
  });

  it("trims the query to 100 characters and never sends an empty one", async () => {
    const search = await load();
    await search({ ...dog, query: ` ${"a".repeat(120)} ` });
    expect(requested(fetch).get("q")).toHaveLength(100);
    await expect(search({ ...dog, query: "   " })).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("returns no photos when nothing matches and caches that answer", async () => {
    fetch.mockResolvedValue(answer({ hits: [] }));
    const search = await load();
    await expect(search(dog)).resolves.toEqual([]);
    await expect((await load())(dog)).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("shares a pending search and keeps answers for 24 hours across reloads, without the key", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const search = await load();
    await Promise.all([search(dog), search({ ...dog, key: "other" })]);
    expect(fetch).toHaveBeenCalledTimes(1);
    const stored = Object.entries(localStorage);
    expect(stored).toHaveLength(1);
    expect(JSON.stringify(stored)).not.toContain("secret");

    vi.resetModules();
    vi.advanceTimersByTime(23 * 60 * 60 * 1000);
    await expect((await load())(dog)).resolves.toMatchObject([{ credit: "Ana" }, { credit: "Luis" }]);
    expect(fetch).toHaveBeenCalledTimes(1);

    vi.resetModules();
    vi.advanceTimersByTime(2 * 60 * 60 * 1000);
    await (await load())(dog);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("does not cache failures", async () => {
    fetch.mockResolvedValueOnce(answer({}, 429)).mockRejectedValueOnce(new TypeError("offline"));
    const search = await load();
    await expect(search(dog)).rejects.toThrow("status 429");
    await expect(search(dog)).rejects.toThrow("offline");
    await expect(search(dog)).resolves.toMatchObject([{ credit: "Ana" }, { credit: "Luis" }]);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("still searches when the storage is unavailable", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    const search = await load();
    await expect(search(dog)).resolves.toMatchObject([{ credit: "Ana" }, { credit: "Luis" }]);
  });
});

describe("searchPhotos from Unsplash", () => {
  const coffee: PhotoSearch = { source: "unsplash", key: "access key", query: "café en la barra", ratio: "16 / 9", lang: "es-AR" };

  it("sends the key in a header and the language, and reads the photos and their authors", async () => {
    fetch.mockResolvedValue(answer({ results: [{ id: "a1", urls: { regular: "https://images.unsplash.com/a1?ixid=x" }, user: { name: "Ana" } }] }));
    const search = await load();
    await expect(search(coffee)).resolves.toEqual([{ id: "unsplash:a1", src: "https://images.unsplash.com/a1?ixid=x", credit: "Ana" }]);
    expect(String(fetch.mock.calls[0][0])).toMatch(/^https:\/\/api\.unsplash\.com\/search\/photos\?/);
    expect(fetch.mock.calls[0][1]).toEqual({ headers: { Authorization: "Client-ID access key" } });
    expect(Object.fromEntries(requested(fetch))).toEqual({
      query: "café en la barra", per_page: "10", content_filter: "high", orientation: "landscape", lang: "es",
    });
    expect(JSON.stringify(Object.entries(localStorage))).not.toContain("access key");
  });

  it("finds no cut-outs, so a cut-out frame never searches", async () => {
    const search = await load();
    await expect(search({ ...coffee, transparent: true })).resolves.toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("searchPhotos from Openverse", () => {
  const coffee: PhotoSearch = { source: "openverse", query: "coffee cup", ratio: "3 / 4" };

  it("asks without a key for commercial-use photographs and previews their thumbnails", async () => {
    fetch.mockResolvedValue(answer({ results: [
      { id: "u1", url: "https://live.staticflickr.com/1.jpg", thumbnail: "https://api.openverse.org/v1/images/u1/thumb/", creator: "Ana" },
      { id: "u2", url: "https://upload.wikimedia.org/2.jpg", creator: null },
    ] }));
    const search = await load();
    await expect(search(coffee)).resolves.toEqual([
      { id: "openverse:u1", src: "https://api.openverse.org/v1/images/u1/thumb/", credit: "Ana" },
      { id: "openverse:u2", src: "https://upload.wikimedia.org/2.jpg", credit: "" },
    ]);
    expect(fetch.mock.calls[0][1]).toEqual({ headers: {} });
    expect(Object.fromEntries(requested(fetch))).toEqual({
      q: "coffee cup", page_size: "10", category: "photograph", license_type: "commercial", mature: "false", aspect_ratio: "tall",
    });
  });

  it("keeps each service's answers apart", async () => {
    const search = await load();
    await search(coffee);
    await search({ ...coffee, source: "pixabay", key: "k" });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
