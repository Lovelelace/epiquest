import { MAP_IMAGE_MEDIA_TYPES, MAX_MAP_IMAGE_BYTES, type MapImage } from "@epiquest/schemas";
import { useId, useState, type ChangeEvent } from "react";
import { ApiError } from "@/shared/lib/http";
import type { MapLibrary } from "@/shared/lib/maps";
import { resize, rowsForImage, type MapDraft } from "../draft";
import { BUTTON } from "../styles";

/** The picture under the grid: pick one of the campaign's, send a new one, or none. */
export function BackgroundPicker({
  draft,
  images,
  library,
  onChange,
  onImagesChange,
  onAnnounce,
}: {
  draft: MapDraft;
  images: readonly MapImage[];
  library: MapLibrary;
  onChange: (draft: MapDraft) => void;
  onImagesChange: (images: MapImage[]) => void;
  onAnnounce: (message: string) => void;
}) {
  const ids = useId();
  const [isSending, setIsSending] = useState(false);
  const selected = images.find((image) => image.id === draft.backgroundImageId);

  async function onFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file === undefined) return;
    if (file.size > MAX_MAP_IMAGE_BYTES) {
      onAnnounce("This picture is larger than 10 MB: choose a smaller one.");
      return;
    }
    setIsSending(true);
    try {
      const image = await library.upload(file);
      onImagesChange([image, ...images]);
      onChange({ ...draft, backgroundImageId: image.id });
      onAnnounce(
        `Picture added (${image.width} × ${image.height} pixels) and chosen for this map.`,
      );
    } catch (error) {
      onAnnounce(error instanceof ApiError ? error.message : "The picture could not be sent.");
    } finally {
      setIsSending(false);
    }
  }

  async function onDelete(image: MapImage): Promise<void> {
    try {
      await library.removeImage(image.id);
      onImagesChange(images.filter((candidate) => candidate.id !== image.id));
      onAnnounce("Picture deleted.");
    } catch (error) {
      onAnnounce(error instanceof ApiError ? error.message : "The picture could not be deleted.");
    }
  }

  return (
    <section aria-labelledby={`${ids}-title`} className="space-y-2">
      <h2 id={`${ids}-title`} className="font-semibold">
        Picture under the grid
      </h2>
      <label className="flex flex-col gap-1">
        Send a picture (PNG, JPEG or WebP, up to 10 MB)
        <input
          type="file"
          accept={MAP_IMAGE_MEDIA_TYPES.join(",")}
          disabled={isSending}
          onChange={(event) => void onFile(event)}
        />
      </label>
      <fieldset className="space-y-1">
        <legend className="sr-only">Picture of this map</legend>
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name={`${ids}-image`}
            checked={draft.backgroundImageId === null}
            onChange={() => onChange({ ...draft, backgroundImageId: null })}
          />
          No picture
        </label>
        {images.map((image, index) => (
          <div key={image.id} className="flex items-center gap-2">
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name={`${ids}-image`}
                checked={draft.backgroundImageId === image.id}
                onChange={() => onChange({ ...draft, backgroundImageId: image.id })}
              />
              <img
                src={library.imageUrl(image.id)}
                alt=""
                className="h-10 w-14 rounded border border-slate-300 object-cover"
              />
              Picture {images.length - index} ({image.width} × {image.height})
            </label>
            {draft.backgroundImageId === image.id ? null : (
              <button
                type="button"
                className="text-sm underline"
                onClick={() => void onDelete(image)}
                aria-label={`Delete picture ${images.length - index}`}
              >
                Delete
              </button>
            )}
          </div>
        ))}
      </fieldset>
      {selected === undefined ? null : (
        <button
          type="button"
          className={BUTTON}
          onClick={() => {
            const rows = rowsForImage(draft.columns, selected);
            onChange(resize(draft, draft.columns, rows));
            onAnnounce(
              `The map is now ${draft.columns} by ${rows} squares, the shape of the picture.`,
            );
          }}
        >
          Fit the rows to the picture
        </button>
      )}
    </section>
  );
}
