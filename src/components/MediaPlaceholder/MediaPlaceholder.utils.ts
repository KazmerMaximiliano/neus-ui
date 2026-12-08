import type { PixabayPhoto } from "../../services/pixabay";

// Photos previewed on the page, by id, and the search that shows each one.
const shown = new Map<number, object>();

/** The first photo no other preview shows, now shown by `owner`; undefined when every one is taken. */
export const claimPhoto = (owner: object, photos: readonly PixabayPhoto[]) => {
  const photo = photos.find(({ id }) => (shown.get(id) ?? owner) === owner);
  if (photo) shown.set(photo.id, owner);
  return photo;
};

export const releasePhotos = (owner: object) => {
  for (const [id, holder] of shown) if (holder === owner) shown.delete(id);
};
