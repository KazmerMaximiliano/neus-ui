import type { PhotoSearch, StockPhoto, StoredSearch } from "./photos.types";
import { PHOTO_CACHE_TTL_MS, PHOTO_QUERY_MAX_LENGTH, PHOTO_SOURCE_NAMES, PHOTO_STORAGE_PREFIX } from "./photos.consts";
import { photosOf, searchParams, searchRequest } from "./photos.utils";

// ponytail: settled searches stay in memory while the tab lives and expired storage entries are
// never pruned; both are a few bytes per query, add a sweep if a page ever searches hundreds.
const searches = new Map<string, Promise<StockPhoto[]>>();

const readStored = (id: string) => {
  try {
    const entry = JSON.parse(localStorage.getItem(PHOTO_STORAGE_PREFIX + id) ?? "null") as StoredSearch | null;
    return entry && Date.now() - entry.at < PHOTO_CACHE_TTL_MS ? entry : undefined;
  } catch {
    return undefined;
  }
};

const store = (id: string, photos: StockPhoto[]) => {
  try {
    localStorage.setItem(PHOTO_STORAGE_PREFIX + id, JSON.stringify({ at: Date.now(), photos }));
  } catch {
    // Storage full or disabled: the in-memory search still serves this tab.
  }
};

/**
 * Finds the safe photos for a query in one stock photo service, best match first, or none. Searches
 * are shared while pending and cached for 24 hours, as Pixabay's terms require; the cache never
 * holds the key.
 */
export const searchPhotos = (search: PhotoSearch): Promise<StockPhoto[]> => {
  const query = search.query.trim().slice(0, PHOTO_QUERY_MAX_LENGTH);
  // An empty query would return the service's general feed.
  const params = query ? searchParams({ ...search, query }) : null;
  if (!params) return Promise.resolve([]);
  const id = `${search.source}:${params}`;
  const pending = searches.get(id);
  if (pending) return pending;
  const stored = readStored(id);
  const { url, headers } = searchRequest(search.source, params, search.key);
  const found = stored
    ? Promise.resolve(stored.photos)
    : fetch(url, { headers }).then(async (response) => {
      if (!response.ok) throw new Error(`${PHOTO_SOURCE_NAMES[search.source]} search failed with status ${response.status}`);
      const photos = photosOf(search.source, await response.json());
      // A search without hits is an answer too; failures are not cached.
      store(id, photos);
      return photos;
    });
  searches.set(id, found);
  found.catch(() => searches.delete(id));
  return found;
};
