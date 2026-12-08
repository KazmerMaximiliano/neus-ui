import type { PixabayPhoto, PixabayPhotoSearch, StoredSearch } from "./pixabay.types";
import {
  PIXABAY_API_URL,
  PIXABAY_CACHE_TTL_MS,
  PIXABAY_LANGUAGES,
  PIXABAY_QUERY_MAX_LENGTH,
  PIXABAY_SEARCH,
  PIXABAY_STORAGE_PREFIX,
} from "./pixabay.consts";

// ponytail: settled searches stay in memory while the tab lives and expired storage entries are
// never pruned; both are a few bytes per query, add a sweep if a page ever searches hundreds.
const searches = new Map<string, Promise<PixabayPhoto[]>>();

const readStored = (id: string) => {
  try {
    const entry = JSON.parse(localStorage.getItem(PIXABAY_STORAGE_PREFIX + id) ?? "null") as StoredSearch | null;
    return entry && Date.now() - entry.at < PIXABAY_CACHE_TTL_MS ? entry : undefined;
  } catch {
    return undefined;
  }
};

const store = (id: string, photos: PixabayPhoto[]) => {
  try {
    localStorage.setItem(PIXABAY_STORAGE_PREFIX + id, JSON.stringify({ at: Date.now(), photos }));
  } catch {
    // Storage full or disabled: the in-memory search still serves this tab.
  }
};

/**
 * Finds the safe photos for a query, best match first, or none. Searches are shared while pending
 * and cached for 24 hours, as Pixabay's terms require; the cache never holds the key.
 */
export const searchPixabayPhotos = ({ key, query, ratio, lang, transparent }: PixabayPhotoSearch): Promise<PixabayPhoto[]> => {
  const q = query.trim().slice(0, PIXABAY_QUERY_MAX_LENGTH);
  // An empty query would return Pixabay's general feed.
  if (!q) return Promise.resolve([]);
  const params = new URLSearchParams({ q, ...PIXABAY_SEARCH });
  const [width, height = 1] = ratio.split("/").map(Number);
  if (width > 0 && height > 0 && width !== height) {
    params.set("orientation", width > height ? "horizontal" : "vertical");
  }
  const language = lang?.split("-")[0].toLowerCase();
  if (language && PIXABAY_LANGUAGES.includes(language)) params.set("lang", language);
  if (transparent) params.set("colors", "transparent");
  const id = params.toString();
  const pending = searches.get(id);
  if (pending) return pending;
  const stored = readStored(id);
  const search = stored
    ? Promise.resolve(stored.photos)
    : fetch(`${PIXABAY_API_URL}?key=${encodeURIComponent(key)}&${id}`).then(async (response) => {
      if (!response.ok) throw new Error(`Pixabay search failed with status ${response.status}`);
      const { hits } = (await response.json()) as { hits?: { id: number; webformatURL: string; user: string }[] };
      const photos = (hits ?? []).map(({ id: photoId, webformatURL, user }) => ({ id: photoId, src: webformatURL, credit: user }));
      // A search without hits is an answer too; failures are not cached.
      store(id, photos);
      return photos;
    });
  searches.set(id, search);
  search.catch(() => searches.delete(id));
  return search;
};
