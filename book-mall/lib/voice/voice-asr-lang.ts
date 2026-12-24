export const VOICE_DIALECT_LANGS = new Set([
  "yue",
  "sichuan",
  "shanghai",
  "minnan",
  "beijing",
]);

export type VoiceAsrLangHints = {
  keepDialect: boolean;
  qwen3Language?: string;
  languageHints?: string[];
};

/** 把语音站源语言映射成厂商识别参数。自动检测时不传语种。 */
export function voiceAsrHintsForSourceLang(sourceLang: string): VoiceAsrLangHints {
  const lang = sourceLang.trim();
  if (!lang || lang === "auto") return { keepDialect: false };
  const dialect = VOICE_DIALECT_LANGS.has(lang);
  if (lang === "yue") {
    return { keepDialect: true, qwen3Language: "yue" };
  }
  if (lang === "zh" || lang === "zh-TW" || dialect) {
    return {
      keepDialect: dialect,
      qwen3Language: "zh",
      languageHints: ["zh"],
    };
  }
  if (lang === "en" || lang === "ja" || lang === "ko") {
    return { keepDialect: false, qwen3Language: lang, languageHints: [lang] };
  }
  return { keepDialect: false };
}
