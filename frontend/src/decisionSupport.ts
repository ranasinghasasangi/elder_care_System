import { allergyConflicts, recordFields } from "./sampleData";
import type { DisclosureResult, DoseMatch, Purpose, RecipientRole } from "./types";

const roleSensitivityLimit: Record<RecipientRole, number> = {
  clin: 3,
  resp: 2,
  care: 1,
  back: 0,
};

export function allergyConflict(allergy: string, medicine: string): boolean {
  return (allergyConflicts[allergy] ?? []).includes(medicine);
}

function parseTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function matchDose(
  scheduled: string,
  observed: string,
  windowMinutes: number,
  noEvent: boolean,
  alreadyRecorded: boolean,
): DoseMatch {
  if (noEvent) {
    return {
      status: "No observed event",
      explanation:
        "This does not prove the dose was missed. Ask the patient or caregiver. Never add an extra dose because nothing was seen.",
    };
  }
  if (alreadyRecorded) {
    return {
      status: "Possible repeat dose",
      explanation: "Flag for caregiver or clinician review. The event cannot confirm swallowing.",
    };
  }

  const scheduledMinutes = parseTime(scheduled);
  const observedMinutes = parseTime(observed);
  if (scheduledMinutes === null || observedMinutes === null) {
    throw new Error("Enter both times in 24-hour HH:MM format.");
  }
  if (!Number.isFinite(windowMinutes) || windowMinutes < 10 || windowMinutes > 180) {
    throw new Error("The allowed window must be between 10 and 180 minutes.");
  }

  const difference = observedMinutes - scheduledMinutes;
  if (Math.abs(difference) <= windowMinutes) {
    return {
      status: "On time",
      explanation: `Possible intake ${difference} minutes from schedule.`,
    };
  }
  if (difference < 0) {
    return {
      status: "Early",
      explanation: `${Math.abs(difference)} minutes before the allowed window. A caregiver may check.`,
    };
  }
  return {
    status: "Late",
    explanation: `${difference} minutes after schedule. Follow the clinician's late-dose rule, not this tool.`,
  };
}

export function selectDisclosure(
  role: RecipientRole,
  purpose: Purpose,
  consentActive: boolean,
  emergencyOverrideAllowed: boolean,
): DisclosureResult {
  const consentOrPermittedOverride =
    consentActive || (purpose === "emg" && emergencyOverrideAllowed);
  const shared: DisclosureResult["shared"] = [];
  const withheld: DisclosureResult["withheld"] = [];

  for (const field of recordFields) {
    let reason = "";
    if (!consentOrPermittedOverride) reason = "No active consent";
    else if (field.sensitivity > roleSensitivityLimit[role]) {
      reason = "Too sensitive for this role";
    } else if (!field.purposes.includes(purpose)) {
      reason = "Not needed for this purpose";
    }

    if (reason) withheld.push({ name: field.name, reason });
    else {
      shared.push({
        name: field.name,
        stale: field.ageDays > 180,
        ageDays: field.ageDays,
      });
    }
  }

  return { shared, withheld };
}
