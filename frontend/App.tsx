import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  allergyConflict,
  matchDose,
  selectDisclosure,
} from "./src/decisionSupport";
import {
  allergyOptions,
  foodsAndHerbs,
  medicines,
  sampleInteractions,
} from "./src/sampleData";
import {
  connectSupabase,
  currentSupabaseUserId,
  getInteractionFromSupabase,
  saveAuditLog,
  supabaseConfigured,
} from "./src/supabase";
import type { Interaction, Purpose, RecipientRole } from "./src/types";

type Tab = "medication" | "privacy";
type Message = { tone: "good" | "warn" | "bad"; title: string; body: string };

const colors = {
  background: "#f6f8f7",
  card: "#ffffff",
  ink: "#14282e",
  muted: "#5a6b70",
  primary: "#0f4c5c",
  line: "#d3dcde",
  warning: "#9a5b00",
  warningBg: "#fff1d6",
  danger: "#a4231b",
  dangerBg: "#fde4e1",
  success: "#1d6b3a",
  successBg: "#def3e5",
};

const titleByPurpose: Record<Purpose, string> = {
  emg: "Emergency",
  con: "Routine consultation",
  adm: "Administration",
};

const titleByRole: Record<RecipientRole, string> = {
  clin: "Treating clinician",
  resp: "Emergency responder",
  care: "Authorised caregiver",
  back: "Backup contact",
};

export default function App() {
  const [tab, setTab] = useState<Tab>("medication");
  const [backendState, setBackendState] = useState<
    "sample" | "connecting" | "connected" | "error"
  >(supabaseConfigured ? "connecting" : "sample");
  const [backendError, setBackendError] = useState("");

  useEffect(() => {
    if (!supabaseConfigured) return;
    connectSupabase()
      .then(() => setBackendState("connected"))
      .catch((error: unknown) => {
        setBackendState("error");
        setBackendError(error instanceof Error ? error.message : "Supabase sign-in failed.");
      });
  }, []);

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.heading}>Elder Care Decision Support</Text>
        <Text style={styles.subheading}>
          Sample prototype for medication checks and clinical-record privacy. Not a medical
          tool; it does not diagnose, prescribe, or contact emergency services.
        </Text>

        <View
          style={[
            styles.statusBanner,
            backendState === "error" ? styles.badBanner : styles.infoBanner,
          ]}
        >
          {backendState === "connecting" ? (
            <ActivityIndicator color={colors.primary} />
          ) : null}
          <Text style={styles.statusText}>
            {backendState === "sample"
              ? "Sample mode — Supabase is not configured; actions are not saved."
              : backendState === "connecting"
                ? "Connecting to Supabase…"
                : backendState === "connected"
                  ? "Supabase connected — audit events can be saved."
                  : `Supabase connection failed: ${backendError}`}
          </Text>
        </View>

        <View style={styles.tabs}>
          <TabButton
            active={tab === "medication"}
            label="1. Medication"
            onPress={() => setTab("medication")}
          />
          <TabButton
            active={tab === "privacy"}
            label="2. Privacy"
            onPress={() => setTab("privacy")}
          />
        </View>

        {tab === "medication" ? (
          <MedicationScreen backendState={backendState} />
        ) : (
          <PrivacyScreen backendState={backendState} />
        )}

        <Text style={styles.footer}>
          Sample data only. A pharmacist must review medication evidence. Supabase RLS
          protect audit records, but this prototype is not a validated clinical system.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function MedicationScreen({
  backendState,
}: {
  backendState: "sample" | "connecting" | "connected" | "error";
}) {
  const [medicine, setMedicine] = useState(medicines[0]);
  const [item, setItem] = useState(foodsAndHerbs[0]);
  const [allergy, setAllergy] = useState(allergyOptions[0]);
  const [riskMessage, setRiskMessage] = useState<Message | null>(null);
  const [doseMessage, setDoseMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [scheduled, setScheduled] = useState("08:00");
  const [observed, setObserved] = useState("08:20");
  const [windowMinutes, setWindowMinutes] = useState("60");
  const [noEvent, setNoEvent] = useState(false);
  const [alreadyRecorded, setAlreadyRecorded] = useState(false);
  const [error, setError] = useState("");

  async function checkRisk() {
    setBusy(true);
    setError("");
    try {
      let interaction: Interaction | null;
      if (backendState === "connected") {
        interaction = await getInteractionFromSupabase(medicine, item);
      } else if (backendState === "sample") {
        interaction = sampleInteractions[`${medicine}|${item}`] ?? null;
      } else {
        throw new Error("Wait for Supabase to connect before checking.");
      }

      const allergyMatches =
        allergy !== "None reported" && allergyConflict(allergy, medicine);
      const messages: Message[] = [];
      if (allergyMatches) {
        messages.push({
          tone: "bad",
          title: "Reported allergy conflict",
          body: `Reported ${allergy} allergy conflicts with ${medicine}. Do not rely on this prototype; contact a pharmacist or doctor.`,
        });
      } else if (allergy !== "None reported") {
        messages.push({
          tone: "good",
          title: "No sample-table allergy match",
          body: `No match for the reported ${allergy} allergy was found for ${medicine}. Confirm with a pharmacist.`,
        });
      }

      if (!interaction || item === "unknown herbal mixture") {
        messages.push({
          tone: "warn",
          title: "Not enough evidence",
          body: `No reviewed interaction record is available for ${medicine} with ${item}. This does not mean it is safe; ask a pharmacist.`,
        });
      } else {
        messages.push({
          tone:
            interaction.risk === "High"
              ? "bad"
              : interaction.risk === "Moderate"
                ? "warn"
                : "good",
          title: `${interaction.risk} risk · Evidence ${interaction.evidence}`,
          body: `${interaction.explanation}${
            interaction.risk === "High" ? " Refer to a pharmacist or clinician." : ""
          }`,
        });
      }

      const joined = messages.map((message) => `${message.title}: ${message.body}`).join(" ");
      setRiskMessage(
        messages.length === 1
          ? messages[0]
          : {
              tone: messages.some((message) => message.tone === "bad")
                ? "bad"
                : messages.some((message) => message.tone === "warn")
                  ? "warn"
                  : "good",
              title: "Assessment",
              body: joined,
            },
      );
      await writeAudit(
        "medication-risk-check",
        `${medicine} with ${item}; ${joined}`,
        backendState,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Medication check failed.");
    } finally {
      setBusy(false);
    }
  }

  async function matchScheduledDose() {
    setError("");
    try {
      const result = matchDose(
        scheduled,
        observed,
        Number(windowMinutes),
        noEvent,
        alreadyRecorded,
      );
      const tone =
        result.status === "On time"
          ? "good"
          : result.status === "Possible repeat dose"
            ? "bad"
            : "warn";
      setDoseMessage({ tone, title: result.status, body: result.explanation });
      await writeAudit(
        "dose-time-match",
        `${result.status}: ${result.explanation}`,
        backendState,
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Dose-time match failed.");
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Medication safety and adherence</Text>
      <Text style={styles.muted}>
        Select an item to see a sample interaction assessment. A possible camera event
        cannot confirm that medicine was swallowed.
      </Text>

      <Text style={styles.label}>Medicine</Text>
      <ChoiceList items={medicines} selected={medicine} onSelect={setMedicine} />
      <Text style={styles.label}>Food, drink or herb</Text>
      <ChoiceList items={foodsAndHerbs} selected={item} onSelect={setItem} />
      <Text style={styles.label}>Reported allergy</Text>
      <ChoiceList items={allergyOptions} selected={allergy} onSelect={setAllergy} />

      <ActionButton
        label={busy ? "Checking…" : "Check risk"}
        disabled={busy}
        onPress={checkRisk}
      />
      {riskMessage ? <ResultBox message={riskMessage} /> : null}

      <Text style={styles.subsectionTitle}>Dose-time tracking (simulated)</Text>
      <Text style={styles.muted}>
        Enter a 24-hour time such as 08:20. A missing event does not prove a missed dose.
      </Text>
      <Text style={styles.label}>Scheduled dose time</Text>
      <TextInput
        accessibilityLabel="Scheduled dose time"
        style={styles.input}
        value={scheduled}
        onChangeText={setScheduled}
        placeholder="08:00"
        maxLength={5}
      />
      <Text style={styles.label}>Observed possible event</Text>
      <TextInput
        accessibilityLabel="Observed possible event"
        style={styles.input}
        value={observed}
        onChangeText={setObserved}
        placeholder="08:20"
        maxLength={5}
      />
      <Text style={styles.label}>Allowed window (10–180 minutes)</Text>
      <TextInput
        accessibilityLabel="Allowed window in minutes"
        style={styles.input}
        value={windowMinutes}
        onChangeText={setWindowMinutes}
        keyboardType="number-pad"
      />
      <ToggleRow label="No event observed" value={noEvent} onChange={setNoEvent} />
      <ToggleRow
        label="An event for this dose was already recorded"
        value={alreadyRecorded}
        onChange={setAlreadyRecorded}
      />
      <ActionButton label="Match to schedule" onPress={matchScheduledDose} />
      {doseMessage ? <ResultBox message={doseMessage} /> : null}
      {error ? <InlineError text={error} /> : null}
    </View>
  );
}

function PrivacyScreen({
  backendState,
}: {
  backendState: "sample" | "connecting" | "connected" | "error";
}) {
  const [role, setRole] = useState<RecipientRole>("clin");
  const [purpose, setPurpose] = useState<Purpose>("emg");
  const [consent, setConsent] = useState(true);
  const [override, setOverride] = useState(false);
  const [result, setResult] = useState<ReturnType<typeof selectDisclosure> | null>(null);
  const [error, setError] = useState("");

  async function selectFields() {
    setError("");
    const disclosure = selectDisclosure(role, purpose, consent, override);
    setResult(disclosure);
    const details =
      `Shared: ${disclosure.shared.map(({ name }) => name).join(", ") || "none"}. ` +
      `Withheld: ${disclosure.withheld.map(({ name, reason }) => `${name} (${reason})`).join(", ") || "none"}.`;
    try {
      await writeAudit("privacy-disclosure", details, backendState);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Disclosure audit could not be saved.");
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.sectionTitle}>Clinical document privacy</Text>
      <Text style={styles.muted}>
        This sample policy explains fields that would be shared or withheld. It does not
        extract or transmit a real medical document.
      </Text>
      <Text style={styles.label}>Recipient role (demo selection)</Text>
      <ChoiceList
        items={Object.keys(titleByRole) as RecipientRole[]}
        selected={role}
        onSelect={setRole}
        getLabel={(value) => titleByRole[value]}
      />
      <Text style={styles.label}>Purpose</Text>
      <ChoiceList
        items={Object.keys(titleByPurpose) as Purpose[]}
        selected={purpose}
        onSelect={setPurpose}
        getLabel={(value) => titleByPurpose[value]}
      />
      <ToggleRow label="Patient consent is active" value={consent} onChange={setConsent} />
      <ToggleRow
        label="Emergency override permitted by law and institution"
        value={override}
        onChange={setOverride}
      />
      <ActionButton label="Select fields" onPress={selectFields} />
      {result ? (
        <View style={styles.results}>
          <ResultBox
            message={{
              tone: "good",
              title: "Shared",
              body: result.shared.length
                ? result.shared
                    .map(({ name, stale, ageDays }) =>
                      stale ? `${name} (stale, last verified ${ageDays} days ago)` : name,
                    )
                    .join(", ")
                : "Nothing",
            }}
          />
          <ResultBox
            message={{
              tone: "warn",
              title: "Withheld",
              body: result.withheld.length
                ? result.withheld.map(({ name, reason }) => `${name}: ${reason}`).join("\n")
                : "Nothing",
            }}
          />
          <Text style={styles.muted}>
            The prototype records a minimal audit event when Supabase is configured.
            Field selection is sample logic, not proof of consent or recipient identity.
          </Text>
        </View>
      ) : null}
      {error ? <InlineError text={error} /> : null}
    </View>
  );
}

async function writeAudit(
  action: "medication-risk-check" | "dose-time-match" | "privacy-disclosure",
  result: string,
  backendState: "sample" | "connecting" | "connected" | "error",
): Promise<void> {
  if (backendState === "sample") return;
  if (backendState !== "connected") {
    throw new Error("Supabase is not connected; the audit event was not saved.");
  }
  const uid = await currentSupabaseUserId();
  if (!uid) throw new Error("No signed-in Supabase session; the audit event was not saved.");
  await saveAuditLog(action, result);
}

function TabButton({
  active,
  label,
  onPress,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.tab, active && styles.activeTab]}
    >
      <Text style={[styles.tabText, active && styles.activeTabText]}>{label}</Text>
    </Pressable>
  );
}

function ChoiceList<T extends string>({
  items,
  selected,
  onSelect,
  getLabel,
}: {
  items: T[];
  selected: T;
  onSelect: (value: T) => void;
  getLabel?: (value: T) => string;
}) {
  return (
    <View style={styles.choiceList}>
      {items.map((value) => {
        const active = selected === value;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            key={value}
            onPress={() => onSelect(value)}
            style={[styles.choice, active && styles.activeChoice]}
          >
            <Text style={[styles.choiceText, active && styles.activeChoiceText]}>
              {getLabel ? getLabel(value) : value}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function ToggleRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.primary }}
      />
    </View>
  );
}

function ActionButton({
  label,
  onPress,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.actionButton, disabled && styles.disabledButton]}
    >
      <Text style={styles.actionButtonText}>{label}</Text>
    </Pressable>
  );
}

function ResultBox({ message }: { message: Message }) {
  const resultStyles =
    message.tone === "bad"
      ? styles.badResult
      : message.tone === "warn"
        ? styles.warnResult
        : styles.goodResult;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.result, resultStyles]}>
      <Text style={styles.resultTitle}>{message.title}</Text>
      <Text style={styles.resultBody}>{message.body}</Text>
    </View>
  );
}

function InlineError({ text }: { text: string }) {
  return <Text accessibilityRole="alert" style={styles.errorText}>{text}</Text>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 18, paddingBottom: 36 },
  heading: { color: colors.ink, fontSize: 28, fontWeight: "700", lineHeight: 34 },
  subheading: { color: colors.muted, fontSize: 16, lineHeight: 23, marginTop: 8 },
  statusBanner: {
    alignItems: "center",
    borderRadius: 10,
    flexDirection: "row",
    gap: 8,
    marginTop: 16,
    padding: 12,
  },
  infoBanner: { backgroundColor: "#dcebee" },
  badBanner: { backgroundColor: colors.dangerBg },
  statusText: { color: colors.ink, flex: 1, fontSize: 14, lineHeight: 20 },
  tabs: { flexDirection: "row", gap: 8, marginVertical: 16 },
  tab: {
    borderColor: colors.primary,
    borderRadius: 10,
    borderWidth: 2,
    flex: 1,
    paddingHorizontal: 10,
    paddingVertical: 11,
  },
  activeTab: { backgroundColor: colors.primary },
  tabText: { color: colors.primary, fontSize: 15, fontWeight: "700", textAlign: "center" },
  activeTabText: { color: "#ffffff" },
  card: {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderRadius: 14,
    borderWidth: 1,
    padding: 18,
  },
  sectionTitle: { color: colors.ink, fontSize: 23, fontWeight: "700" },
  subsectionTitle: {
    borderTopColor: colors.line,
    borderTopWidth: 1,
    color: colors.ink,
    fontSize: 19,
    fontWeight: "700",
    marginTop: 24,
    paddingTop: 18,
  },
  muted: { color: colors.muted, fontSize: 15, lineHeight: 21, marginTop: 6 },
  label: { color: colors.ink, fontSize: 16, fontWeight: "700", marginBottom: 7, marginTop: 16 },
  choiceList: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  choice: {
    backgroundColor: colors.background,
    borderColor: colors.line,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  activeChoice: { backgroundColor: colors.primary, borderColor: colors.primary },
  choiceText: { color: colors.ink, fontSize: 15 },
  activeChoiceText: { color: "#ffffff", fontWeight: "700" },
  actionButton: {
    alignItems: "center",
    backgroundColor: colors.primary,
    borderRadius: 10,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  disabledButton: { opacity: 0.6 },
  actionButtonText: { color: "#ffffff", fontSize: 16, fontWeight: "700" },
  result: { borderLeftWidth: 6, borderRadius: 9, marginTop: 12, padding: 12 },
  badResult: { backgroundColor: colors.dangerBg, borderLeftColor: colors.danger },
  warnResult: { backgroundColor: colors.warningBg, borderLeftColor: colors.warning },
  goodResult: { backgroundColor: colors.successBg, borderLeftColor: colors.success },
  resultTitle: { color: colors.ink, fontSize: 16, fontWeight: "700" },
  resultBody: { color: colors.ink, fontSize: 15, lineHeight: 21, marginTop: 4 },
  input: {
    backgroundColor: colors.background,
    borderColor: colors.line,
    borderRadius: 8,
    borderWidth: 2,
    color: colors.ink,
    fontSize: 17,
    minHeight: 46,
    paddingHorizontal: 10,
  },
  toggleRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 12,
  },
  toggleLabel: { color: colors.ink, flex: 1, fontSize: 15, lineHeight: 21, paddingRight: 10 },
  results: { marginTop: 4 },
  errorText: { color: colors.danger, fontSize: 15, lineHeight: 21, marginTop: 12 },
  footer: { color: colors.muted, fontSize: 14, lineHeight: 20, marginTop: 18 },
});
