"use client";

import { useState } from "react";

const SIDE = 480;

/**
 * Picks a photo and makes it a small square JPEG in the browser before it is sent, so a large camera picture
 * uploads quickly and carries none of the camera's hidden details.
 */
async function shrink(file: File) {
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIDE;
  // a little above the middle, where a face usually is in an upright photo
  canvas.getContext("2d")!.drawImage(img, (img.width - side) / 2, (img.height - side) / 4, side, side, 0, 0, SIDE, SIDE);
  const blob = await new Promise<Blob>((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("canvas"))), "image/jpeg", 0.85));
  return new File([blob], "photo.jpg", { type: "image/jpeg" });
}

export default function PhotoInput({ current, label, remove, error }: { current?: string | null; label: string; remove: string; error: string }) {
  const [preview, setPreview] = useState<string | null>(null);
  const [bad, setBad] = useState(false);

  const pick = async (input: HTMLInputElement) => {
    setBad(false);
    const file = input.files?.[0];
    if (!file) return setPreview(null);
    try {
      const small = await shrink(file);
      const list = new DataTransfer();
      list.items.add(small);
      input.files = list.files;
      setPreview(URL.createObjectURL(small));
    } catch {
      input.value = "";
      setPreview(null);
      setBad(true);
    }
  };

  const shown = preview ?? current;
  return (
    <div className="flex flex-wrap items-center gap-4">
      {shown ? (
        // a preview of a file not yet uploaded cannot go through the image optimiser
        // eslint-disable-next-line @next/next/no-img-element
        <img src={shown} alt="" className="size-20 rounded-full border border-line object-cover" />
      ) : (
        <span aria-hidden className="size-20 rounded-full border-2 border-dashed border-line" />
      )}
      <div className="space-y-2">
        <label className="block font-medium">
          {label}
          <input type="file" name="photo" accept="image/*" onChange={(e) => pick(e.currentTarget)} className="mt-1 block w-full max-w-72 text-sm font-normal" />
        </label>
        {current && !preview && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="removePhoto" className="size-5" /> {remove}
          </label>
        )}
        {bad && <p role="alert" className="text-sm font-semibold text-brand">{error}</p>}
      </div>
    </div>
  );
}
