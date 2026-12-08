/**
 * A stock photo found for a query and the name of the person who published it. `id` names the
 * photo: Pixabay signs `src` per answer, so one photo comes back under different URLs.
 */
export type PixabayPhoto = { id: number; src: string; credit: string };

export type PixabayPhotoSearch = {
  key: string;
  query: string;
  /** CSS aspect ratio of the frame, which picks the photo's orientation. */
  ratio: string;
  /** BCP 47 language of the query; ignored when Pixabay does not support it. */
  lang?: string;
  /** Only pictures with a transparent background: a subject cut out of its photo. */
  transparent?: boolean;
};

export type StoredSearch = { at: number; photos: PixabayPhoto[] };
