export type RiskLevel = "High" | "Moderate" | "Low";

export type Interaction = {
  risk: RiskLevel;
  evidence: "A" | "B" | "C";
  explanation: string;
};

export type DoseMatch = {
  status: "No observed event" | "Possible repeat dose" | "On time" | "Early" | "Late";
  explanation: string;
};

export type RecipientRole = "clin" | "resp" | "care" | "back";
export type Purpose = "emg" | "con" | "adm";

export type RecordField = {
  name: string;
  sensitivity: number;
  purposes: Purpose[];
  ageDays: number;
};

export type DisclosureResult = {
  shared: Array<{ name: string; stale: boolean; ageDays: number }>;
  withheld: Array<{ name: string; reason: string }>;
};
