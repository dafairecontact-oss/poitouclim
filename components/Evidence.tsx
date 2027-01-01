import evidence from "../content/evidence.json";
type Verified = { proof: string; approved: boolean };
type Review = Verified & { consent: boolean; author: string; text: string };
type Brand = Verified & { name: string };
const confirmed = (e: Verified) => e.approved && Boolean(e.proof?.trim());
export function Brands() {
  const list = (evidence.brands as Brand[]).filter(confirmed);
  if (!list.length) return null;
  return (
    <section className="wrap section">
      <h2>Les marques proposées par les installateurs</h2>
      <p>{list.map((b) => b.name).join(" · ")}</p>
    </section>
  );
}
export function Reviews() {
  const list = (evidence.reviews as Review[]).filter(
    (r) => r.consent && confirmed(r),
  );
  if (!list.length) return null;
  return (
    <section className="wrap section">
      <h2>Les avis de nos clients</h2>
      {list.map((r) => (
        <blockquote key={r.proof}>
          {r.text}
          <cite>{r.author}</cite>
        </blockquote>
      ))}
    </section>
  );
}
