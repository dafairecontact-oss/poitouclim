"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { consentText } from "../../lib/consent";
import { lookup, isLocal } from "../../lib/communes";
import { measure, type Variant } from "../../lib/analytics";
import { Building, Icon } from "../Art";
import { steps, options, variants } from "./questions";
type Values = Record<string, string>;
const fields = [
  [
    "prenom",
    "Prénom",
    "text",
    "Indiquez un prénom de 2 à 40 caractères.",
    "given-name",
  ],
  [
    "tel",
    "Téléphone",
    "tel",
    "Saisissez un numéro français, par exemple 06 00 00 00 00.",
    "tel",
  ],
  [
    "email",
    "Adresse e-mail",
    "email",
    "Vérifiez votre adresse e-mail.",
    "email",
  ],
  [
    "creneau",
    "Créneau de rappel",
    "select",
    "Choisissez un créneau ou « Sans préférence ».",
    "off",
  ],
] as const;
export default function Quiz({ live = false }: { live?: boolean }) {
  const [step, setStep] = useState(0),
    [data, setData] = useState<Values>({}),
    [contact, setContact] = useState<Values>({});
  const [cities, setCities] = useState<Awaited<ReturnType<typeof lookup>>>([]),
    [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<Values>({}),
    [busy, setBusy] = useState(false),
    [accepted, setAccepted] = useState(false);
  const [variant, setVariant] = useState<Variant>("A");
  const modal = useRef<HTMLDialogElement>(null),
    title = useRef<HTMLHeadingElement>(null),
    invalidField = useRef<HTMLElement | null>(null),
    start = useRef<HTMLDivElement>(null);
  const lookupId = useRef(0),
    lockedUntil = useRef(0),
    attempt = useRef({ body: "", key: "", time: "" });
  const flat = data.typeLogement === "appartement";
  const q = steps[step];
  const track = (event: Parameters<typeof measure>[0], n = step) =>
    measure(event, variant, live, n + 1);
  useEffect(() => {
    const v = live ? "A" : new URLSearchParams(location.search).get("variante");
    const active = v === "B" || v === "C" ? v : "A";
    if (active !== "A") queueMicrotask(() => setVariant(active));
    measure("landing_view", active, live);
    const io = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        measure("hero_view", active, live);
        measure("quiz_step_view", active, live, 1);
        io.disconnect();
      }
    });
    if (start.current) io.observe(start.current);
    return () => io.disconnect();
  }, [live]);
  function focusStep() {
    modal.current?.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!step) {
      modal.current?.close();
      return;
    }
    if (!modal.current?.open) modal.current?.showModal();
    focusStep();
  }, [step]);
  // Attendre que le champ soit réactivé et son message affiché avant de lui rendre le focus.
  useEffect(() => {
    if (busy || !invalidField.current) return;
    invalidField.current.focus();
    invalidField.current = null;
  }, [busy, errors]);
  useEffect(() => {
    function goToQuote(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest("a") : null;
      if (
        !link ||
        link.hash !== "#devis" ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey
      )
        return;
      e.preventDefault();
      if (step) {
        modal.current?.showModal();
        focusStep();
      } else {
        start.current?.scrollIntoView({ block: "center" });
        start.current?.querySelector("button")?.focus({ preventScroll: true });
      }
    }
    document.addEventListener("click", goToQuote);
    return () => document.removeEventListener("click", goToQuote);
  }, [step]);
  function move(n: number) {
    setErrors({});
    setStep(n);
    if (n < 8) track("quiz_step_view", n);
    if (n === 7) track("contact_form_view", n);
  }
  function pick(value: string, timestamp: number, at = step) {
    if (timestamp < lockedUntil.current) {
      focusStep();
      return;
    }
    lockedUntil.current = timestamp + 230;
    if (at === 0) track("quiz_start", 0);
    const updated = { ...data, [steps[at].key]: value };
    if (!at && value !== data.typeLogement) delete updated.niveaux;
    setData(updated);
    track("quiz_step_complete", at);
    move(at + 1);
  }
  function back(n: number) {
    if (busy) return;
    lockedUntil.current = 0;
    track("quiz_back");
    move(n);
    if (!n)
      requestAnimationFrame(() => {
        start.current?.querySelector("button")?.focus({ preventScroll: true });
        start.current?.scrollIntoView({ block: "center" });
      });
  }
  function reset() {
    lockedUntil.current = 0;
    setData({});
    setContact({});
    setCities([]);
    setAccepted(false);
    setErrors({});
    setStep(0);
    attempt.current = { body: "", key: "", time: "" };
  }
  function dismiss() {
    if (!busy) modal.current?.close();
  }
  async function postal(cp: string) {
    const token = ++lookupId.current;
    const base = { ...data, codePostal: cp, codeInsee: "", commune: "" };
    setData(base);
    setErrors({});
    setCities([]);
    setLoading(cp.length === 5);
    if (cp.length !== 5) return;
    try {
      const list = await lookup(cp);
      if (lookupId.current !== token) return;
      setCities(list);
      if (!list.length) {
        setErrors({
          cp: "Ce code postal est introuvable. Vérifiez les cinq chiffres.",
        });
        track("quiz_error");
      } else if (list.length === 1)
        setData((old) => ({
          ...old,
          codeInsee: list[0].code,
          commune: list[0].nom,
        }));
    } catch {
      if (lookupId.current === token) {
        setErrors({ retry: "Impossible de charger les communes." });
        track("quiz_error");
      }
    } finally {
      if (lookupId.current === token) setLoading(false);
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const form = e.currentTarget;
    const submitted = new FormData(form);
    setBusy(true);
    const schema = await import("../../lib/quiz-schema").catch(() => null);
    if (!schema) {
      setBusy(false);
      track("quiz_error");
      setErrors({
        server:
          "Vérification indisponible. Vérifiez votre connexion puis réessayez.",
      });
      return;
    }
    const result = schema.quizSchema.safeParse({
      ...data,
      contact,
      meta: { pagePath: "/", consentRgpd: accepted, variant },
    });
    if (!result.success) {
      setBusy(false);
      const messages: Values = {};
      for (const issue of result.error.issues) {
        const key = String(issue.path.at(-1));
        if (key === "consentRgpd")
          messages.accord = "Confirmez votre demande de rappel pour continuer.";
        else
          messages[key] =
            fields.find((f) => f[0] === key)?.[3] ??
            "Vérifiez les réponses de votre récapitulatif.";
      }
      const el = form.elements.namedItem(Object.keys(messages)[0]);
      invalidField.current = el instanceof HTMLElement ? el : null;
      setErrors(messages);
      track("quiz_error");
      return;
    }
    setErrors({});
    track("lead_submit");
    try {
      if (live) {
        const body = JSON.stringify({
          ...result.data,
          website: submitted.get("website"),
        });
        if (body !== attempt.current.body)
          attempt.current = {
            body,
            key: crypto.randomUUID(),
            time: new Date().toISOString(),
          };
        const response = await fetch("/api/lead", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Idempotency-Key": attempt.current.key,
            "X-Submitted-At": attempt.current.time,
          },
          body,
          redirect: "error",
          signal: AbortSignal.timeout(15000),
        });
        if (
          ![200, 201].includes(response.status) ||
          response.headers.get("X-Lead-Recorded") !== "true"
        )
          throw Error();
      }
      track("quiz_step_complete");
      track("lead_success");
      move(8);
      setAccepted(false);
      setContact({});
      lockedUntil.current = 0;
      setData({});
      attempt.current = { body: "", key: "", time: "" };
    } catch {
      track("lead_failure");
      setErrors({
        server:
          "Enregistrement non confirmé. Vos réponses sont conservées dans cet onglet. Réessayez dans un instant.",
      });
    } finally {
      setBusy(false);
    }
  }
  const copy = variants[variant];
  return (
    <div className="pitch">
      <p className="kicker">
        Climatisation réversible <span>—</span> Vienne (86)
      </p>
      <h1>
        {copy[0]} <em>{copy[1]}</em>
      </h1>
      <p className="intro">{copy[2]}</p>
      <div id="devis" ref={start}>
        <h2>
          {step === 8
            ? "Parcours terminé"
            : step > 0 && step < 8
              ? "Reprendre ma demande de devis"
              : steps[0].title}
        </h2>
        <noscript>
          Activez JavaScript, puis rechargez cette page pour commencer votre
          demande de devis.
        </noscript>
        {step === 0 ? (
          <div className="buildings">
            {["maison", "appartement"].map((type, i) => (
              <button key={type} onClick={(e) => pick(type, e.timeStamp, 0)}>
                <Building flat={!!i} />
                {i ? "Appartement" : "Maison"}
                <Icon name="arrow" size={20} />
              </button>
            ))}
          </div>
        ) : (
          <button
            className="primary"
            onClick={() => {
              modal.current?.showModal();
              focusStep();
            }}
          >
            {step === 8
              ? "Voir la suite"
              : "Continuer · Étape " + (step + 1) + " sur 8"}
            <Icon name="arrow" />
          </button>
        )}
        {step !== 8 && (
          <div className="micro">
            <Icon name="time" size={16} />{" "}
            {step < 8 && (
              <>
                Étape {step + 1} sur 8 <span />
              </>
            )}{" "}
            Gratuit <span /> Sans engagement
          </div>
        )}
      </div>
      <dialog
        onMouseDownCapture={(e) => {
          if (e.timeStamp < lockedUntil.current && e.detail > 1)
            e.preventDefault();
        }}
        id="tunnel"
        aria-labelledby="titre-etape"
        ref={modal}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
      >
        {step > 0 && (
          <>
            <div className="toolbar">
              {step < 8 && (
                <button
                  className="back"
                  onClick={() => back(step - 1)}
                  disabled={busy}
                >
                  <Icon name="back" size={18} /> Retour
                </button>
              )}
              <strong aria-live="polite">
                {step < 8
                  ? "Étape " + (step + 1) + " sur 8"
                  : "Fin du parcours"}
              </strong>
              <button
                className="round"
                disabled={busy}
                aria-label="Fermer et conserver mes réponses"
                onClick={dismiss}
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="progress">
              <div style={{ width: Math.min(100, (step + 1) * 12.5) + "%" }} />
            </div>
            <div className="screen" key={step}>
              <h2 id="titre-etape" tabIndex={-1} ref={title}>
                {step === 8
                  ? live
                    ? "Votre demande de devis a bien été reçue."
                    : "Simulation terminée. Aucun envoi effectué."
                  : q.title}
              </h2>
              {step === 2 && (
                <p>
                  {data.nbPieces === "1"
                    ? "Indiquez la surface de la pièce à équiper."
                    : "Additionnez uniquement les surfaces des pièces à équiper."}
                </p>
              )}
              {step === 3 && (
                <p>
                  {flat
                    ? "Pour votre appartement, indiquez l’étage ou choisissez « Duplex »."
                    : "Si votre maison compte plus d’un étage, choisissez « Plusieurs niveaux »."}
                </p>
              )}
              {step < 6 && (
                <div className="answers">
                  {Object.entries(options(step, flat)).map(
                    ([value, label], i) => (
                      <button
                        key={value}
                        aria-pressed={data[q.key] === value}
                        onClick={(e) => {
                          if (e.detail <= 1) pick(value, e.timeStamp);
                          else focusStep();
                        }}
                      >
                        <span>{String(i + 1).padStart(2, "0")}</span>
                        {label}
                        <Icon
                          name={data[q.key] === value ? "check" : "arrow"}
                        />
                      </button>
                    ),
                  )}
                </div>
              )}
              {step === 6 && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!data.codeInsee) {
                      track("quiz_error");
                      setErrors({
                        ...errors,
                        city: !cities.length
                          ? "Indiquez un code postal valide."
                          : "Choisissez votre commune.",
                      });
                      document
                        .getElementById(cities.length ? "commune" : "cp")
                        ?.focus();
                      return;
                    }
                    track("quiz_step_complete");
                    move(7);
                  }}
                >
                  <label htmlFor="cp">Code postal</label>
                  <input
                    id="cp"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="Ex. 86000"
                    maxLength={5}
                    value={data.codePostal ?? ""}
                    onChange={(e) => postal(e.target.value.replace(/\D/g, ""))}
                  />
                  <div role="status">
                    {loading && "Recherche des communes…"}
                    {errors.cp || errors.retry}
                  </div>
                  {errors.retry && (
                    <button
                      type="button"
                      className="back"
                      onClick={() => postal(data.codePostal)}
                    >
                      Réessayer
                    </button>
                  )}
                  {cities.length > 0 && (
                    <>
                      <label htmlFor="commune">Commune</label>
                      <select
                        value={data.codeInsee}
                        id="commune"
                        onChange={(e) => {
                          const c = cities.find(
                            (c) => c.code === e.target.value,
                          );
                          setData({
                            ...data,
                            codeInsee: c?.code ?? "",
                            commune: c?.nom ?? "",
                          });
                          setErrors({});
                        }}
                      >
                        <option value="">Choisir ma commune</option>
                        {cities.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.nom}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                  {errors.city && <p role="alert">{errors.city}</p>}
                  <p className="hint">
                    {data.codeInsee && !isLocal(data.codeInsee)
                      ? "Votre commune se trouve hors de la Vienne. Vous pouvez continuer. "
                      : ""}
                    Nous vous confirmerons les disponibilités dans votre
                    secteur lors du rappel.
                  </p>
                  <button className="primary" disabled={loading}>
                    Continuer <Icon name="arrow" />
                  </button>
                </form>
              )}
              {step === 7 && (
                <>
                  <div className="summary">
                    {steps.slice(0, 7).map((s, i) => (
                      <button
                        key={s.key}
                        disabled={busy}
                        title="Modifier cette réponse"
                        onClick={() => back(i)}
                      >
                        {i === 6
                          ? data.commune + " (" + data.codePostal + ")"
                          : i === 4
                            ? (
                                {
                                  proprietaire: "Propriétaire",
                                  acquisition: "En cours d’acquisition",
                                  locataire: "Locataire",
                                } as Values
                              )[data.statut]
                            : data[s.key] === "inconnu"
                              ? i === 1
                                ? "Pièces à préciser"
                                : "Surface à préciser"
                              : options(i, flat)[data[s.key]]}
                        <span aria-hidden="true">↗</span>
                      </button>
                    ))}
                  </div>
                  <h3>
                    Où pouvons-nous vous contacter pour votre demande de devis ?
                  </h3>
                  {!live && (
                    <p className="demo">
                      Simulation · Utilisez des coordonnées fictives. Aucun
                      envoi réel.
                    </p>
                  )}
                  <form
                    noValidate
                    onSubmit={submit}
                    autoComplete={live ? "on" : "off"}
                  >
                    <input
                      type="text"
                      name="website"
                      tabIndex={-1}
                      aria-hidden="true"
                      className="trap"
                      autoComplete="off"
                    />
                    <div className="fields">
                      {fields.map(([name, label, type, , completion]) => {
                        const props = {
                          name,
                          required: true,
                          disabled: busy,
                          "aria-invalid": !!errors[name],
                          value: contact[name] ?? "",
                          onChange: (
                            e: React.ChangeEvent<
                              HTMLInputElement | HTMLSelectElement
                            >,
                          ) => {
                            setContact({ ...contact, [name]: e.target.value });
                            setErrors({ ...errors, [name]: "" });
                          },
                        };
                        return (
                          <label key={name}>
                            {label}
                            {type === "select" ? (
                              <select {...props}>
                                <option value="">Choisir</option>
                                <option value="peu-importe">
                                  Sans préférence
                                </option>
                                <option value="matin">Matin</option>
                                <option value="apres-midi">Après-midi</option>
                                <option value="fin-journee">
                                  Fin de journée
                                </option>
                              </select>
                            ) : (
                              <input
                                {...props}
                                type={type}
                                autoComplete={live ? completion : "off"}
                                maxLength={
                                  name === "prenom"
                                    ? 40
                                    : name === "tel"
                                      ? 24
                                      : 254
                                }
                              />
                            )}
                            {errors[name] && (
                              <span role="alert">{errors[name]}</span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                    <label className="agree">
                      <input
                        required
                        type="checkbox"
                        name="accord"
                        aria-invalid={!!errors.accord}
                        aria-describedby={errors.accord ? "erreur-accord" : undefined}
                        disabled={busy}
                        checked={accepted}
                        onChange={(e) => {
                          setAccepted(e.target.checked);
                          setErrors({ ...errors, accord: "" });
                        }}
                      />
                      {consentText}
                    </label>
                    {errors.accord && (
                      <p id="erreur-accord" role="alert">{errors.accord}</p>
                    )}
                    {errors.server && <p role="alert">{errors.server}</p>}
                    <button type="submit" className="primary" disabled={busy}>
                      {busy ? "Envoi en cours…" : "Envoyer ma demande de devis"}
                      <Icon name="arrow" size={18} />
                    </button>
                    <p className="fine">Demande gratuite et sans engagement.</p>
                    <details>
                      <summary>Confidentialité</summary>
                      <p>
                        {live
                          ? "Poitou Clim utilise vos coordonnées pour vous rappeler au sujet du devis. Elles ne sont transmises qu’à un seul installateur, après vous l’avoir présenté et avoir obtenu votre accord distinct."
                          : "Pour cette simulation, les réponses restent en mémoire dans cet onglet. Rechargez la page pour les effacer."}
                      </p>
                    </details>
                  </form>
                </>
              )}
              {step === 8 && (
                <>
                  {live ? (
                    <p>
                      Nous vous rappellerons sous 24 h ouvrées pour préciser
                      votre projet et organiser la suite de votre demande.
                    </p>
                  ) : (
                    <p>
                      Cette simulation ne déclenche aucun rappel. Voici les
                      étapes prévues pour une demande réelle.
                    </p>
                  )}
                  <ol>
                    <li>
                      Échange sur les pièces à climatiser et votre calendrier.
                    </li>
                    <li>
                      Présentation d’un installateur disponible, avec votre
                      accord avant toute transmission.
                    </li>
                    <li>
                      Visite technique puis devis personnalisé de
                      l’installateur.
                    </li>
                  </ol>
                  <button className="primary" onClick={reset}>
                    {live ? "Terminer" : "Recommencer"}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
