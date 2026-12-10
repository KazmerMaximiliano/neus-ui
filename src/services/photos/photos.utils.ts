import type { PhotoSearch, PhotoSource, StockPhoto } from "./photos.types";
import {
  OPENVERSE_API_URL,
  OPENVERSE_SEARCH,
  PIXABAY_API_URL,
  PIXABAY_LANGUAGES,
  PIXABAY_SEARCH,
  UNSPLASH_API_URL,
  UNSPLASH_SEARCH,
} from "./photos.consts";

const shapeOf = (ratio: string) => {
  const [width, height = 1] = ratio.split("/").map(Number);
  return width > 0 && height > 0 && width !== height ? (width > height ? "wide" : "tall") : undefined;
};

/** The parameters a service is asked with, without the key; null when it cannot answer the search. */
export const searchParams = ({ source, query, ratio, lang, transparent }: PhotoSearch) => {
  const shape = shapeOf(ratio);
  const language = lang?.split("-")[0].toLowerCase();
  if (source === "pixabay") {
    const params = new URLSearchParams({ q: query, ...PIXABAY_SEARCH });
    if (shape) params.set("orientation", shape === "wide" ? "horizontal" : "vertical");
    if (language && PIXABAY_LANGUAGES.includes(language)) params.set("lang", language);
    if (transparent) params.set("colors", "transparent");
    return params;
  }
  // Only Pixabay finds pictures with a transparent background.
  if (transparent) return null;
  if (source === "unsplash") {
    const params = new URLSearchParams({ query, ...UNSPLASH_SEARCH });
    if (shape) params.set("orientation", shape === "wide" ? "landscape" : "portrait");
    if (language) params.set("lang", language);
    return params;
  }
  const params = new URLSearchParams({ q: query, ...OPENVERSE_SEARCH });
  if (shape) params.set("aspect_ratio", shape);
  return params;
};

/** The URL and headers of a search: Pixabay takes the key in the query, Unsplash in a header. */
export const searchRequest = (source: PhotoSource, params: URLSearchParams, key = ""): { url: string; headers: Record<string, string> } => {
  if (source === "pixabay") return { url: `${PIXABAY_API_URL}?key=${encodeURIComponent(key)}&${params}`, headers: {} };
  if (source === "unsplash") return { url: `${UNSPLASH_API_URL}?${params}`, headers: { Authorization: `Client-ID ${key}` } };
  return { url: `${OPENVERSE_API_URL}?${params}`, headers: {} };
};

type PixabayAnswer = { hits?: { id: number; webformatURL: string; user: string }[] };
type UnsplashAnswer = { results?: { id: string; urls: { regular: string }; user: { name: string } }[] };
type OpenverseAnswer = { results?: { id: string; url: string; thumbnail?: string; creator?: string | null }[] };

/** The photos of an answer, best match first. */
export const photosOf = (source: PhotoSource, body: unknown): StockPhoto[] => {
  if (source === "pixabay") {
    return ((body as PixabayAnswer).hits ?? []).map(({ id, webformatURL, user }) => ({ id: `pixabay:${id}`, src: webformatURL, credit: user }));
  }
  if (source === "unsplash") {
    return ((body as UnsplashAnswer).results ?? []).map(({ id, urls, user }) => ({ id: `unsplash:${id}`, src: urls.regular, credit: user.name }));
  }
  // The thumbnail is a small copy Openverse serves itself; the original may be a large file on another host.
  return ((body as OpenverseAnswer).results ?? []).map(({ id, url, thumbnail, creator }) =>
    ({ id: `openverse:${id}`, src: thumbnail ?? url, credit: creator ?? "" }));
};
