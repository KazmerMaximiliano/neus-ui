/** Stock photo services a MediaPlaceholder can preview from while a page is designed. */
export type PhotoSource = "pixabay" | "unsplash" | "openverse";

/**
 * A stock photo found for a query and the name of the person who published it. `id` names the
 * photo across answers (`<source>:<id>`): Pixabay signs `src` per answer, so one photo comes back
 * under different URLs.
 */
export type StockPhoto = { id: string; src: string; credit: string };

export type PhotoSearch = {
  source: PhotoSource;
  /** The service's key; Openverse needs none. */
  key?: string;
  query: string;
  /** CSS aspect ratio of the frame, which picks the photo's orientation. */
  ratio: string;
  /** BCP 47 language of the query; sent where the service supports it. */
  lang?: string;
  /** Only pictures with a transparent background: a subject cut out of its photo. Pixabay only. */
  transparent?: boolean;
};

export type StoredSearch = { at: number; photos: StockPhoto[] };
