import type { PhotoSource } from "./photos.types";

export const PHOTO_SOURCE_NAMES: Record<PhotoSource, string> = { pixabay: "Pixabay", unsplash: "Unsplash", openverse: "Openverse" };
export const PHOTO_QUERY_MAX_LENGTH = 100;
/** Pixabay's terms require caching each request for 24 hours; the other services share the cache. */
export const PHOTO_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const PHOTO_STORAGE_PREFIX = "neus-ui:photos:";

export const PIXABAY_API_URL = "https://pixabay.com/api/";
/** Fixed search parameters: photos only, filtered for all ages, enough hits for every frame of a page to differ. */
export const PIXABAY_SEARCH = { image_type: "photo", safesearch: "true", per_page: "10" };
/** Languages the search accepts through its `lang` parameter. */
export const PIXABAY_LANGUAGES: readonly string[] = [
  "cs", "da", "de", "en", "es", "fr", "id", "it", "hu", "nl", "no", "pl", "pt",
  "ro", "sk", "fi", "sv", "tr", "vi", "th", "bg", "ru", "el", "ja", "ko", "zh",
];

export const UNSPLASH_API_URL = "https://api.unsplash.com/search/photos";
/** The strictest content filter; `lang` (ISO 639-1) is added per search. */
export const UNSPLASH_SEARCH = { per_page: "10", content_filter: "high" };

export const OPENVERSE_API_URL = "https://api.openverse.org/v1/images/";
/** Photographs whose license allows commercial use, without mature content. */
export const OPENVERSE_SEARCH = { page_size: "10", category: "photograph", license_type: "commercial", mature: "false" };
