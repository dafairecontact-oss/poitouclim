const paths = {
  arrow: "M3 12h17m-7-7 7 7-7 7",
  back: "M21 12H4m7-7-7 7 7 7",
  close: "M5 5l14 14m0-14L5 19",
  check: "M4 13l5 5L20 6",
  time: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2",
  calendar: "M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM7 2v4m10-4v4M3 9h18M8.5 15l2.5 2.5 4.5-5",
  free: "M14 2H5v20h14V7l-5-5v5h5M8 11h7m-7 4h3m2 2 1.5 1.5L17 15",
  safe: "M12 2C9 4 6 5 3.5 5.5V11q0 7 8.5 11 8.5-4 8.5-11V5.5Q16 5 12 2ZM8 12l3 3 5-6",
  snow: "M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l4-.3L6 6M18 18l-2-3.7 4-.3M4 14l4 .3L6 18M18 6l-2 3.7 4 .3",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  sliders:
    "M3 6h3m4 0h11M3 12h11m4 0h3M3 18h3m4 0h11M10 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M10 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  phone: "M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 5h4m-3 14h2",
  moon: "M21 14A9 9 0 0 1 10 3a9.5 9.5 0 1 0 11 11ZM17 3v6m-3-3h6",
  expand: "M14 4h6v6m0-6-6 6M4 14v6h6m-6 0 6-6",
  menu: "M3 8h18M3 16h18",
};
export type SymbolName = keyof typeof paths;
export function Icon({ name, size = 21 }: { name: SymbolName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function Tree({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="#cadbd6" d="M0-5Q-10-4-5-21Q0-38 5-21Q10-4 0-5Z" />
      <path d="M0 0v-19m0 9 4-6m-4 3-3-4" />
    </g>
  );
}
export function Building({ flat }: { flat: boolean }) {
  return (
    <svg
      className="building"
      aria-hidden="true"
      viewBox="0 0 104 70"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M3 61h98M22 65h13m40 0h13" strokeWidth="1.1" />
      {flat ? (
        <>
          <path fill="#e1e9e9" d="M20 61V21l23-7 23 3v44Z" />
          <path fill="#faf8f3" d="M31 61V10L64 4v57Z" />
          <path fill="#b9ced1" d="M64 4l18 7v50H64Z" />
          <path d="M31 17l33-6 18 7M31 31l33-5 18 6M31 45l33-4 18 4" />
          {[0, 1, 2].map((n) => (
            <g key={n} transform={`translate(0 ${n * 15})`}>
              <path d="M36 28v-8l6-1v8m5-1v-8l10-2v9m-5-8v8m17-8v8m6-6v8M25 25v6" />
              <path d="M30 29l34-5" stroke="#ad381e" strokeWidth="2.4" />
            </g>
          ))}
          <path d="M46 61V49l11-1v13" fill="#809ba5" />
          <Tree x={15} y={61} />
          <Tree x={89} y={61} />
        </>
      ) : (
        <>
          <path fill="#d2e0e1" d="M60 61V33l18-1 8 8v21Z" />
          <path fill="#fbf8f2" d="M17 61V34L39 13l21 21v27Z" />
          <path fill="#efd0bc" d="m39 12 31 5 19 23-29-5Z" />
          <path d="M13 36 39 10l23 24M35 61V43h10v18m-5-17v17" />
          <path
            fill="#aac4ce"
            d="M22 43h8v11h-8zm28 0h6v11h-6zM34 28h10v8H34zm31 17 14 1v11l-14-1z"
          />
          <path d="M39 28v8m33 10v10M53 14V8h7v7" />
          <path
            stroke="#b74024"
            strokeWidth="2.6"
            d="M14 35 39 11l22 24 27 4"
          />
          <Tree x={10} y={61} />
          <Tree x={91} y={61} />
        </>
      )}
    </svg>
  );
}
