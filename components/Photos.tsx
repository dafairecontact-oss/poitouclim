export const photos = {
  sejour: [
    "Séjour",
    "Unité murale au-dessus du canapé, près de la baie vitrée",
  ],
  chambre: [
    "Chambre",
    "Unité murale sur le côté du lit dans une chambre sous les combles",
  ],
  etage: [
    "Maison à étage",
    "Climatisation du bureau à l’étage, près de l’escalier",
  ],
  multi: [
    "Multisplit",
    "Deux pièces voisines avec chacune une unité intérieure",
  ],
  exterieur: [
    "Groupe extérieur",
    "Groupe de climatisation sur plots, à côté de la maison",
  ],
  gainable: [
    "Gainable",
    "Grille de soufflage intégrée au-dessus de la cuisine",
  ],
};
export type Room = keyof typeof photos;
export const rooms = Object.keys(photos) as Room[];
export function Photo({
  room,
  hero = false,
  large = false,
}: {
  room: Room;
  hero?: boolean;
  large?: boolean;
}) {
  const file = "/clim/" + room;
  const sizes = large
    ? "(max-width:1280px) 100vw,1280px"
    : hero
      ? "(min-width:1320px) 590px, (min-width:850px) 46vw, 100vw"
      : "(min-width:1080px) 420px, (min-width:700px) 45vw, 100vw";
  return (
    <picture>
      {!large && (
        <>
          <source
            type="image/avif"
            media="(max-width: 560px)"
            srcSet={file + "-sm.avif"}
          />
          <source
            type="image/webp"
            media="(max-width: 560px)"
            srcSet={file + "-sm.webp"}
          />
        </>
      )}
      <source
        type="image/avif"
        srcSet={file + "-sm.avif 640w, " + file + ".avif 1280w"}
        sizes={sizes}
      />
      <img
        src={file + ".webp"}
        srcSet={file + "-sm.webp 640w, " + file + ".webp 1280w"}
        sizes={sizes}
        loading={hero || large ? "eager" : "lazy"}
        fetchPriority={hero ? "high" : "auto"}
        width="1280"
        height={room === "sejour" ? 1280 : 853}
        alt={photos[room][1]}
      />
    </picture>
  );
}
