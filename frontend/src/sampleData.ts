import type { Interaction, RecordField } from "./types";

export const medicines = [
  "warfarin",
  "metformin",
  "amlodipine",
  "atorvastatin",
  "aspirin",
  "amoxicillin",
  "paracetamol",
];

export const foodsAndHerbs = [
  "spinach",
  "grapefruit",
  "alcohol",
  "turmeric",
  "ginger",
  "bitter gourd (karawila)",
  "garlic",
  "unknown herbal mixture",
  "rice and curry",
];

export const allergyOptions = ["None reported", "penicillin", "aspirin", "sulfa"];

export const allergyConflicts: Record<string, string[]> = {
  penicillin: ["amoxicillin"],
  aspirin: ["aspirin"],
  sulfa: [],
};

export const sampleInteractions: Record<string, Interaction> = {
  "warfarin|spinach": {
    risk: "High",
    evidence: "A",
    explanation: "Vitamin K changes warfarin effect. Keep intake steady.",
  },
  "warfarin|turmeric": {
    risk: "Moderate",
    evidence: "C",
    explanation: "May raise bleeding risk.",
  },
  "warfarin|ginger": {
    risk: "Moderate",
    evidence: "C",
    explanation: "Possible added bleeding effect.",
  },
  "warfarin|garlic": {
    risk: "Moderate",
    evidence: "C",
    explanation: "Possible added bleeding effect.",
  },
  "warfarin|alcohol": {
    risk: "High",
    evidence: "B",
    explanation: "Alcohol changes warfarin control.",
  },
  "metformin|alcohol": {
    risk: "Moderate",
    evidence: "B",
    explanation: "Raises lactic acidosis risk.",
  },
  "metformin|bitter gourd (karawila)": {
    risk: "Moderate",
    evidence: "C",
    explanation: "May add to blood-sugar lowering.",
  },
  "amlodipine|grapefruit": {
    risk: "Moderate",
    evidence: "B",
    explanation: "May raise amlodipine level.",
  },
  "atorvastatin|grapefruit": {
    risk: "Moderate",
    evidence: "B",
    explanation: "May raise statin level.",
  },
  "aspirin|alcohol": {
    risk: "Moderate",
    evidence: "B",
    explanation: "Raises stomach bleeding risk.",
  },
  "aspirin|garlic": {
    risk: "Low",
    evidence: "C",
    explanation: "Small added bleeding effect possible.",
  },
  "paracetamol|alcohol": {
    risk: "Moderate",
    evidence: "B",
    explanation: "Liver risk rises with heavy use.",
  },
  "warfarin|rice and curry": {
    risk: "Low",
    evidence: "B",
    explanation: "Usually fine if intake is consistent.",
  },
};

export const recordFields: RecordField[] = [
  { name: "Name", sensitivity: 0, purposes: ["emg", "con", "adm"], ageDays: 30 },
  { name: "Phone", sensitivity: 0, purposes: ["emg", "adm"], ageDays: 30 },
  { name: "Allergies", sensitivity: 2, purposes: ["emg", "con"], ageDays: 40 },
  { name: "Active medicines", sensitivity: 2, purposes: ["emg", "con"], ageDays: 200 },
  { name: "Chronic conditions", sensitivity: 2, purposes: ["emg", "con"], ageDays: 60 },
  { name: "Implants and devices", sensitivity: 2, purposes: ["emg"], ageDays: 90 },
  { name: "Lab results", sensitivity: 3, purposes: ["con"], ageDays: 20 },
  { name: "Mental health notes", sensitivity: 3, purposes: ["con"], ageDays: 50 },
  { name: "Home address", sensitivity: 1, purposes: ["adm"], ageDays: 10 },
  { name: "Insurance number", sensitivity: 1, purposes: ["adm"], ageDays: 10 },
];

