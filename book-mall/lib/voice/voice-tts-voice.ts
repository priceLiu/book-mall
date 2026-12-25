export type VoiceSpeakerGender = "male" | "female";

const LANG_VOICES: Record<string, { male: string; female: string }> = {
  yue: { male: "Rocky", female: "Kiki" },
  sichuan: { male: "Eric", female: "Sunny" },
  shanghai: { male: "Jada", female: "Jada" },
  minnan: { male: "Roy", female: "Roy" },
  beijing: { male: "Dylan", female: "Dylan" },
  zh: { male: "Ethan", female: "Cherry" },
  "zh-TW": { male: "Ethan", female: "Cherry" },
  en: { male: "Aiden", female: "Jennifer" },
  ja: { male: "Ethan", female: "Ono Anna" },
  ko: { male: "Ethan", female: "Sohee" },
  fr: { male: "Emilien", female: "Cherry" },
  de: { male: "Lenn", female: "Cherry" },
  es: { male: "Bodega", female: "Sonrisa" },
  pt: { male: "Ethan", female: "Cherry" },
  it: { male: "Dolce", female: "Cherry" },
  ru: { male: "Alek", female: "Katerina" },
};

const SPEAKER_LABEL_RE =
  /^(男\s*\d+|女\s*\d+|说话人\s*\d+|speaker\s*\d+|male\s*\d+|female\s*\d+|man\s*\d+|woman\s*\d+)$/i;

export function qwenVoiceForLangAndGender(
  lang: string,
  gender: VoiceSpeakerGender | null | undefined,
): string {
  const pair = LANG_VOICES[lang.trim()] ?? { male: "Ethan", female: "Cherry" };
  if (gender === "male") return pair.male || pair.female;
  return pair.female || pair.male;
}

export function genderFromSpeakerLabel(label: string): VoiceSpeakerGender | null {
  const text = label.trim();
  if (/^(男|male|man)\s*\d+$/i.test(text)) return "male";
  if (/^(女|female|woman)\s*\d+$/i.test(text)) return "female";
  return null;
}

export function normalizeSpeakerGender(raw: string | null | undefined): VoiceSpeakerGender | null {
  const text = String(raw ?? "").trim().toLowerCase();
  if (text === "male" || text === "男") return "male";
  if (text === "female" || text === "女") return "female";
  return null;
}

export type TranslationTurn = {
  label: string | null;
  text: string;
  gender: VoiceSpeakerGender | null;
};

export function parseTranslationTurns(text: string): TranslationTurn[] {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const turns: TranslationTurn[] = [];
  let current: TranslationTurn | null = null;
  const pushCurrent = () => {
    if (!current) return;
    const spoken = current.text.trim();
    if (spoken) turns.push({ ...current, text: spoken });
    current = null;
  };
  for (const line of lines) {
    const trimmed = line.trim();
    if (SPEAKER_LABEL_RE.test(trimmed)) {
      pushCurrent();
      current = {
        label: trimmed.replace(/\s+/g, " "),
        text: "",
        gender: genderFromSpeakerLabel(trimmed),
      };
      continue;
    }
    if (!current) current = { label: null, text: "", gender: null };
    current.text = current.text ? `${current.text}\n${line}` : line;
  }
  pushCurrent();
  if (turns.length === 0 && text.trim()) {
    return [{ label: null, text: text.trim(), gender: null }];
  }
  return turns;
}

export function genderFromLabeledText(text: string): VoiceSpeakerGender | null {
  const turns = parseTranslationTurns(text);
  const genders = turns
    .map((turn) => turn.gender)
    .filter((gender): gender is VoiceSpeakerGender => Boolean(gender));
  if (genders.length === 0) return null;
  const male = genders.filter((gender) => gender === "male").length;
  const female = genders.filter((gender) => gender === "female").length;
  if (male > 0 && female === 0) return "male";
  if (female > 0 && male === 0) return "female";
  return null;
}

export function majorityGender(
  genders: Array<VoiceSpeakerGender | null | undefined>,
): VoiceSpeakerGender | null {
  let male = 0;
  let female = 0;
  for (const gender of genders) {
    if (gender === "male") male += 1;
    if (gender === "female") female += 1;
  }
  if (male > female) return "male";
  if (female > male) return "female";
  return null;
}

export function translationAudioVoiceKey(
  lang: string,
  voices: string[],
): string {
  const unique = [...new Set(voices.map((voice) => voice.trim()).filter(Boolean))];
  return `${lang.trim()}:${unique.join("+") || "Cherry"}`;
}
