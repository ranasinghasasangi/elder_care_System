import { createClient } from "@supabase/supabase-js";
import type { Interaction } from "./types";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseKey &&
    !supabaseUrl.includes("your-project-ref") &&
    !supabaseKey.startsWith("your_"),
);

export const supabase = supabaseConfigured
  ? createClient(supabaseUrl!, supabaseKey!, {
      auth: { autoRefreshToken: true, persistSession: false },
    })
  : null;

export async function connectSupabase(): Promise<void> {
  if (!supabase) return;
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  if (!sessionData.session) {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
  }
}

export async function getInteractionFromSupabase(
  medicine: string,
  item: string,
): Promise<Interaction | null> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { data, error } = await supabase
    .from("interactions")
    .select("risk, evidence, explanation")
    .eq("medicine", medicine)
    .eq("item", item)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  if (
    (data.risk !== "High" && data.risk !== "Moderate" && data.risk !== "Low") ||
    (data.evidence !== "A" && data.evidence !== "B" && data.evidence !== "C") ||
    typeof data.explanation !== "string"
  ) {
    throw new Error("The interaction record has an invalid format.");
  }
  return data;
}

export async function saveAuditLog(
  action: "medication-risk-check" | "dose-time-match" | "privacy-disclosure",
  result: string,
): Promise<void> {
  if (!supabase) throw new Error("Supabase is not configured.");
  const { error } = await supabase.from("audit_logs").insert({
    action,
    result: result.slice(0, 500),
  });
  if (error) throw error;
}

export async function currentSupabaseUserId(): Promise<string | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getUser();
  if (error) return null;
  return data.user?.id ?? null;
}
