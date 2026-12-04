"use client";

import { useState, type ReactNode } from "react";

/* Grande photo en haut, vignettes cliquables en bas (comme une fiche d'hôtel moderne) */
export function PartnerGallery({ images, name, children }: { images: string[]; name: string; children?: ReactNode }) {
  const [index, setIndex] = useState(0);
  const thumbs = images.slice(0, 4);
  const extra = images.length - thumbs.length;
  return (
    <div className="relative h-[52vh] min-h-[320px] w-full overflow-hidden bg-forest sm:h-[60vh]">
      <img key={index} src={images[index]} alt={`${name} — photo ${index + 1}`} className="h-full w-full object-cover" />
      <span className="absolute inset-0 bg-gradient-to-b from-ink/50 via-transparent to-ink/40" />
      {children}
      {images.length > 1 && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center gap-2 px-4">
          {thumbs.map((src, i) => (
            <button key={i} type="button" onClick={() => setIndex(i)} aria-label={`Photo ${i + 1}`} className={`relative h-14 w-14 overflow-hidden rounded-xl border-2 sm:h-16 sm:w-16 ${i === index ? "border-orange" : "border-white/80"}`}>
              <img src={src} alt="" className="h-full w-full object-cover" />
              {i === thumbs.length - 1 && extra > 0 && <span className="absolute inset-0 grid place-items-center bg-ink/60 text-sm font-extrabold text-white">+{extra}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
