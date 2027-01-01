"use client";
import { useRef, useState } from "react";
import { Photo, photos, rooms } from "./Photos";
import { Icon } from "./Art";
export function Showcase({ gallery = false }: { gallery?: boolean }) {
  const [index, show] = useState(0),
    [open, setOpen] = useState(false);
  const modal = useRef<HTMLDialogElement>(null);
  const current = rooms[index];
  const next = (off: number) =>
    show((index + off + rooms.length) % rooms.length);
  const controls = (
    <div className="controls">
      <button aria-label="Image précédente" onClick={() => next(-1)}>
        <Icon name="back" />
      </button>
      <button aria-label="Image suivante" onClick={() => next(1)}>
        <Icon name="arrow" />
      </button>
    </div>
  );
  return gallery ? (
    <>
      <div className="mosaic">
        {rooms.map((r, i) => (
          <button
            key={r}
            onClick={() => {
              show(i);
              setOpen(true);
              modal.current?.showModal();
            }}
            aria-label={"Agrandir · " + photos[r][0]}
          >
            <Photo room={r} />
            <span>
              {photos[r][0]}
              <Icon name="expand" size={17} />
            </span>
          </button>
        ))}
      </div>
      <dialog
        ref={modal}
        className="viewer"
        aria-label="Exemples d’implantation"
        onClose={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowRight") next(1);
          if (e.key === "ArrowLeft") next(-1);
        }}
      >
        <button
          className="round"
          aria-label="Fermer la galerie"
          onClick={() => modal.current?.close()}
        >
          <Icon name="close" />
        </button>
        {open && <Photo room={current} large />}
        <div className="viewbar">
          <span aria-live="polite">{photos[current][0]}</span>
          {controls}
        </div>
      </dialog>
    </>
  ) : (
    <figure className="showcase">
      <Photo room={current} hero />
      <figcaption>
        <span className="photoLabel" aria-live="polite">
          <b>{String(index + 1).padStart(2, "0")}</b>
          <span />
          {photos[current][0]}
        </span>
        {controls}
      </figcaption>
    </figure>
  );
}
