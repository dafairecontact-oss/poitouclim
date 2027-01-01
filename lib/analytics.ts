export type Variant = "A" | "B" | "C";
export const crmEvents = [
  "lead_qualified",
  "appointment_booked",
  "quote_sent",
  "quote_signed",
  "installation_completed",
  "commission_paid",
] as const;
type WebEvent =
  | "landing_view"
  | "hero_view"
  | "quiz_start"
  | "quiz_step_view"
  | "quiz_step_complete"
  | "quiz_back"
  | "quiz_error"
  | "contact_form_view"
  | "lead_submit"
  | "lead_success"
  | "lead_failure";
type Measurement = {
  event: WebEvent;
  variant: Variant;
  step?: number;
  mode: "test" | "live";
};
let send: ((value: Measurement) => void) | undefined;
// À raccorder à la plateforme de consentement. Aucun traceur activé par défaut.
export function setMeasurementConsent(
  granted: boolean,
  sink?: (value: Measurement) => void,
) {
  send = granted ? sink : undefined;
}
export function measure(
  event: WebEvent,
  variant: Variant,
  live: boolean,
  step?: number,
) {
  try {
    send?.({ event, variant, step, mode: live ? "live" : "test" });
  } catch {
    /* Une panne de mesure ne doit pas bloquer le devis. */
  }
}
