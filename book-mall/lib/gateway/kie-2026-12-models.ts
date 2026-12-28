/**
 * KIE 2026-12 模型：选模键、上游 model、按模态组装 createTask input。
 * 权威说明：book-mall/doc/product/25-kie-2026-12-model-onboarding.md
 */

export const KIE_SEEDANCE_25_MODEL_KEY = "bytedance/seedance-2-5";
export const KIE_NANO_BANANA_3_MODEL_KEY = "nano-banana-3";
export const KIE_NANO_BANANA_3_LAYER_MODEL_KEY = "nano-banana-3-layer-decomposition";
export const KIE_GPT_IMAGE_26_FLARE_KEY = "gpt-image-2-6-flare";
export const KIE_GPT_IMAGE_26_SUNBURST_KEY = "gpt-image-2-6-sunburst";
export const KIE_GPT_IMAGE_26_ECONOMY_KEY = "gpt-image-2-6-economy";
export const KIE_KLING_40_KEY = "kling-4.0";
export const KIE_KLING_40_FLASH_KEY = "kling-4.0-flash";
export const KIE_KLING_45_PREVIEW_KEY = "kling-4.5-preview";
export const KIE_HAPPYWAN_KEY = "happywan/video";
export const KIE_HAPPYWAN_PRIME_KEY = "happywan/video-prime";
export const KIE_MUSE_IMAGE_20_KEY = "muse/image-2-0";
export const KIE_MUSE_VIDEO_20_KEY = "muse/video-2-0";
export const KIE_GPT_63_ASTRA_KEY = "gpt-6-3-astra";

export const KIE_MUSIC_API_MODELS = [
  "ai-music-api/generate",
  "ai-music-api/extend",
  "ai-music-api/upload-and-cover-audio",
  "ai-music-api/upload-and-extend-audio",
  "ai-music-api/add-vocals",
  "ai-music-api/add-instrumental",
  "ai-music-api/mashup",
  "ai-music-api/replace-section",
  "ai-music-api/separate-vocals",
  "ai-music-api/generate-midi-from-audio",
  "ai-music-api/convert-to-wav-format",
] as const;

export const KIE_MUSIC_GENERATE_VERSIONS = [
  "V6",
  "V6_MINI",
  "V6_WILD",
  "V6_1",
  "V6_1_WILD",
] as const;

export const KIE_2026_IMAGE_MODEL_KEYS = [
  KIE_NANO_BANANA_3_MODEL_KEY,
  KIE_NANO_BANANA_3_LAYER_MODEL_KEY,
  KIE_GPT_IMAGE_26_FLARE_KEY,
  KIE_GPT_IMAGE_26_SUNBURST_KEY,
  KIE_GPT_IMAGE_26_ECONOMY_KEY,
  KIE_MUSE_IMAGE_20_KEY,
] as const;

export const KIE_2026_VIDEO_MODEL_KEYS = [
  "bytedance/seedance-2",
  KIE_SEEDANCE_25_MODEL_KEY,
  KIE_KLING_40_KEY,
  KIE_KLING_40_FLASH_KEY,
  KIE_KLING_45_PREVIEW_KEY,
  KIE_HAPPYWAN_KEY,
  KIE_HAPPYWAN_PRIME_KEY,
  KIE_MUSE_VIDEO_20_KEY,
] as const;

export type KieCreateArgs = { model: string; input: Record<string, unknown> };

function httpUrls(urls: Array<string | null | undefined> | undefined, limit: number): string[] {
  const out: string[] = [];
  for (const raw of urls ?? []) {
    const u = raw?.trim() ?? "";
    if (!/^https?:\/\//.test(u) || out.includes(u)) continue;
    out.push(u);
    if (out.length >= limit) break;
  }
  return out;
}

function str(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

export function isKie2026ImageModel(modelKey: string): boolean {
  const k = modelKey.trim().toLowerCase();
  return (KIE_2026_IMAGE_MODEL_KEYS as readonly string[]).includes(k);
}

export function isKie2026VideoModel(modelKey: string): boolean {
  const k = modelKey.trim().toLowerCase();
  return (KIE_2026_VIDEO_MODEL_KEYS as readonly string[]).includes(k);
}

export function isKieMusicApiModel(modelKey: string): boolean {
  const k = modelKey.trim().toLowerCase();
  return k.startsWith("ai-music-api/") || (KIE_MUSIC_API_MODELS as readonly string[]).includes(k);
}

export function isKieGpt63AstraModel(modelKey: string): boolean {
  const k = modelKey.trim().toLowerCase();
  return k === "gpt-6-3-astra" || k === "gpt-6.3-astra";
}

/** 选模列表展示名（按名称排序时 Nano Banana 2 / 3 会相邻） */
export const KIE_2026_MODEL_DISPLAY_NAMES: Record<string, string> = {
  "gpt-6-3-astra": "GPT 6.3 Astra",
  "nano-banana-2": "Nano Banana 2",
  "nano-banana-3": "Nano Banana 3",
  "nano-banana-3-layer-decomposition": "Nano Banana 3 Layer Decomposition",
  "gpt-image-2-6-flare": "GPT Image 2.6 Flare",
  "gpt-image-2-6-sunburst": "GPT Image 2.6 Sunburst",
  "gpt-image-2-6-economy": "GPT Image 2.6 Economy",
  "muse/image-2-0": "Muse Image 2.0",
  "bytedance/seedance-2": "Seedance 2.0",
  "bytedance/seedance-2-5": "Seedance 2.5",
  "kling-4.0": "Kling 4.0",
  "kling-4.0-flash": "Kling 4.0 Flash",
  "kling-4.5-preview": "Kling 4.5 Preview",
  "happywan/video": "HappyWan",
  "happywan/video-prime": "HappyWan Prime",
  "muse/video-2-0": "Muse Video 2.0",
  "ai-music-api/generate": "Music API Generate",
  "ai-music-api/extend": "Music API Extend",
  "ai-music-api/upload-and-cover-audio": "Music API Cover",
  "ai-music-api/upload-and-extend-audio": "Music API Upload Extend",
  "ai-music-api/add-vocals": "Music API Add Vocals",
  "ai-music-api/add-instrumental": "Music API Add Instrumental",
  "ai-music-api/mashup": "Music API Mashup",
  "ai-music-api/replace-section": "Music API Replace Section",
  "ai-music-api/separate-vocals": "Music API Separate Vocals",
  "ai-music-api/generate-midi-from-audio": "Music API MIDI",
  "ai-music-api/convert-to-wav-format": "Music API WAV",
};

export function kie2026ModelDisplayName(modelKey: string): string {
  const k = modelKey.trim();
  return KIE_2026_MODEL_DISPLAY_NAMES[k] ?? KIE_2026_MODEL_DISPLAY_NAMES[k.toLowerCase()] ?? k;
}

export function buildKieSeedanceCreateArgs(args: {
  modelKey: string;
  prompt: string;
  imageUrls?: string[];
  videoUrls?: string[];
  audioUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const model =
    args.modelKey.trim().toLowerCase() === KIE_SEEDANCE_25_MODEL_KEY
      ? KIE_SEEDANCE_25_MODEL_KEY
      : "bytedance/seedance-2";
  const params = args.params ?? {};
  const explicitFirst = str(params.first_frame_url);
  const last = str(params.last_frame_url);
  const first = explicitFirst || (last ? str(args.imageUrls?.[0]) : "");
  const useFrames = Boolean(explicitFirst || last);
  const input: Record<string, unknown> = {
    prompt: args.prompt,
    aspect_ratio: str(params.aspect_ratio, "16:9"),
    resolution: str(params.resolution, model === KIE_SEEDANCE_25_MODEL_KEY ? "720p" : "1080p"),
    duration: Number(params.duration ?? 5) || 5,
    generate_audio: params.generate_audio !== false && params.generateAudio !== false,
  };
  if (useFrames) {
    if (first) input.first_frame_url = first;
    if (last && first) input.last_frame_url = last;
  } else {
    const images = httpUrls(args.imageUrls, model === KIE_SEEDANCE_25_MODEL_KEY ? 30 : 9);
    const videos = httpUrls(args.videoUrls, model === KIE_SEEDANCE_25_MODEL_KEY ? 10 : 3);
    const audios = httpUrls(args.audioUrls, model === KIE_SEEDANCE_25_MODEL_KEY ? 10 : 3);
    if (images.length) input.reference_image_urls = images;
    if (videos.length) input.reference_video_urls = videos;
    if (audios.length) input.reference_audio_urls = audios;
  }
  return { model, input };
}

export function buildKieNanoBanana3CreateArgs(args: {
  modelKey: string;
  prompt: string;
  imageUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const k = args.modelKey.trim().toLowerCase();
  if (k === KIE_NANO_BANANA_3_LAYER_MODEL_KEY) {
    return {
      model: KIE_NANO_BANANA_3_LAYER_MODEL_KEY,
      input: {
        prompt: args.prompt,
        image_input: httpUrls(args.imageUrls, 1),
        resolution: str(args.params?.resolution, "2K"),
      },
    };
  }
  const params = args.params ?? {};
  const input: Record<string, unknown> = {
    prompt: args.prompt,
    image_input: httpUrls(args.imageUrls, 14),
    aspect_ratio: str(params.aspect_ratio, "auto"),
    resolution: str(params.resolution, "2K"),
    background: str(params.background, "auto"),
  };
  const video = str(params.video_url);
  const mask = str(params.mask_url);
  if (video && !mask) input.video_url = video;
  if (mask) input.mask_url = mask;
  return { model: KIE_NANO_BANANA_3_MODEL_KEY, input };
}

export function buildKieGptImage26CreateArgs(args: {
  modelKey: string;
  prompt: string;
  imageUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const k = args.modelKey.trim().toLowerCase();
  const tier = k.includes("sunburst")
    ? "sunburst"
    : k.includes("economy")
      ? "economy"
      : "flare";
  const refs = httpUrls(args.imageUrls, 8);
  const kind = refs.length ? "image-to-image" : "text-to-image";
  const params = args.params ?? {};
  const input: Record<string, unknown> = {
    prompt: args.prompt,
    aspect_ratio: str(params.aspect_ratio, "auto"),
    output_format: str(params.output_format, "png"),
  };
  if (tier !== "economy") input.resolution = str(params.resolution, "1K");
  if (refs.length) input.input_urls = refs;
  return { model: `gpt-image-2-6/${tier}-${kind}`, input };
}

export function buildKieMuseImageCreateArgs(args: {
  prompt: string;
  imageUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const params = args.params ?? {};
  const input: Record<string, unknown> = {
    prompt: args.prompt,
    images: httpUrls(args.imageUrls, 10),
    aspect_ratio: str(params.aspect_ratio, "auto"),
    resolution: str(params.resolution, "1K"),
    output_format: str(params.output_format, "webp"),
  };
  return { model: KIE_MUSE_IMAGE_20_KEY, input };
}

export function buildKie2026ImageCreateArgs(args: {
  modelKey: string;
  prompt: string;
  imageUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs | null {
  const k = args.modelKey.trim().toLowerCase();
  if (k === KIE_NANO_BANANA_3_MODEL_KEY || k === KIE_NANO_BANANA_3_LAYER_MODEL_KEY) {
    return buildKieNanoBanana3CreateArgs(args);
  }
  if (k.startsWith("gpt-image-2-6")) return buildKieGptImage26CreateArgs(args);
  if (k === KIE_MUSE_IMAGE_20_KEY) return buildKieMuseImageCreateArgs(args);
  return null;
}

export function buildKieKling40CreateArgs(args: {
  modelKey: string;
  prompt: string;
  imageUrls?: string[];
  videoUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const flash = args.modelKey.trim().toLowerCase().includes("flash");
  const params = args.params ?? {};
  const explicitFirst = str(params.first_frame_url);
  const last = str(params.last_frame_url);
  const first = explicitFirst || (last ? str(args.imageUrls?.[0]) : "");
  const keyframes = httpUrls(
    Array.isArray(params.keyframe_urls) ? (params.keyframe_urls as string[]) : [],
    8,
  );
  const useKeyframe = Boolean(explicitFirst || last || keyframes.length);
  if (useKeyframe) {
    const input: Record<string, unknown> = {
      prompt: args.prompt,
      duration: Number(params.duration ?? 5) || 5,
    };
    if (first) input.first_frame_url = first;
    if (!flash && keyframes.length) input.keyframe_urls = keyframes;
    if (!flash && last) input.last_frame_url = last;
    if (!flash) {
      input.resolution = str(params.resolution, "720p");
      input.dynamic_range = str(params.dynamic_range, "sdr");
    }
    return {
      model: flash
        ? "kling-4.0/flash-keyframe-to-video"
        : "kling-4.0/keyframe-to-video",
      input,
    };
  }
  const images = httpUrls(args.imageUrls, 10);
  const videos = httpUrls(args.videoUrls, 5);
  const input: Record<string, unknown> = {
    prompt: args.prompt,
    duration: Number(params.duration ?? 5) || 5,
    aspect_ratio: str(params.aspect_ratio, images.length || videos.length ? "auto" : "16:9"),
  };
  if (images.length) input[flash ? "image_urls" : "images"] = images;
  if (videos.length) input[flash ? "video_urls" : "videos"] = videos;
  if (!flash) {
    input.resolution = str(params.resolution, "720p");
    input.dynamic_range = str(params.dynamic_range, "sdr");
  }
  return {
    model: flash
      ? "kling-4.0/flash-reference-to-video"
      : "kling-4.0/reference-to-video",
    input,
  };
}

export function buildKieKling45CreateArgs(args: {
  prompt: string;
  imageUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const params = args.params ?? {};
  const draftTask = str(params.draft_task_id);
  if (draftTask) {
    return {
      model: "kling-4.5-preview/draft-to-video",
      input: { draft_task_id: draftTask },
    };
  }
  const first = str(params.first_frame_url);
  const last = str(params.last_frame_url);
  const refs = httpUrls(args.imageUrls, 9);
  const base: Record<string, unknown> = {
    prompt: args.prompt,
    resolution: params.draft === true ? "480p" : str(params.resolution, "1080p"),
    duration: Number(params.duration ?? 5) || 5,
    draft: params.draft === true,
  };
  if (first) {
    return {
      model: "kling-4.5-preview/image-to-video",
      input: { ...base, first_frame_url: first, ...(last ? { last_frame_url: last } : {}) },
    };
  }
  if (refs.length) {
    return {
      model: "kling-4.5-preview/reference-to-video",
      input: {
        ...base,
        image_urls: refs,
        aspect_ratio: str(params.aspect_ratio, "16:9"),
      },
    };
  }
  return {
    model: "kling-4.5-preview/text-to-video",
    input: { ...base, aspect_ratio: str(params.aspect_ratio, "16:9") },
  };
}

export function buildKieHappyWanCreateArgs(args: {
  modelKey: string;
  prompt: string;
  imageUrls?: string[];
  videoUrls?: string[];
  audioUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const prime = args.modelKey.trim().toLowerCase().includes("prime");
  const params = args.params ?? {};
  const first = str(params.first_frame_url);
  const last = str(params.last_frame_url);
  const taskType = str(params.reference_task_type, "auto");
  const input: Record<string, unknown> = {
    prompt: args.prompt,
    resolution: str(params.resolution, "1080P"),
    aspect_ratio: str(params.aspect_ratio, "16:9"),
    duration: Number(params.duration ?? 5) || 5,
    audio: params.audio !== false,
    reference_task_type: taskType,
  };
  if (prime && str(params.resolution) === "4K") {
    input.dynamic_range = str(params.dynamic_range, "sdr");
  }
  if (first || last) {
    if (first) input.first_frame_url = first;
    if (last) input.last_frame_url = last;
  } else {
    const images = httpUrls(args.imageUrls, 50);
    const videos = httpUrls(args.videoUrls, 10);
    const audios = httpUrls(args.audioUrls, 10);
    if (images.length) input.reference_image_urls = images;
    if (videos.length) input.reference_video_urls = videos;
    if (audios.length) input.reference_audio_urls = audios;
  }
  return { model: prime ? KIE_HAPPYWAN_PRIME_KEY : KIE_HAPPYWAN_KEY, input };
}

export function buildKieMuseVideoCreateArgs(args: {
  prompt: string;
  imageUrls?: string[];
  videoUrls?: string[];
  audioUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const params = args.params ?? {};
  const previous = str(params.previous_video);
  const input: Record<string, unknown> = {
    prompt: args.prompt,
    ratio: str(params.ratio ?? params.aspect_ratio, "16:9"),
    duration: Number(params.duration ?? 5) || 5,
    resolution: "720p",
  };
  if (previous) input.previous_video = previous;
  else {
    const images = httpUrls(args.imageUrls, 20);
    const videos = httpUrls(args.videoUrls, 5);
    const audios = httpUrls(args.audioUrls, 5);
    if (images.length) input.reference_images = images;
    if (videos.length) input.reference_videos = videos;
    if (audios.length) input.reference_audios = audios;
  }
  return { model: KIE_MUSE_VIDEO_20_KEY, input };
}

export function buildKie2026VideoCreateArgs(args: {
  modelKey: string;
  prompt: string;
  imageUrls?: string[];
  videoUrls?: string[];
  audioUrls?: string[];
  params?: Record<string, unknown>;
}): KieCreateArgs | null {
  const k = args.modelKey.trim().toLowerCase();
  if (k === "bytedance/seedance-2" || k === KIE_SEEDANCE_25_MODEL_KEY) {
    return buildKieSeedanceCreateArgs(args);
  }
  if (k === KIE_KLING_40_KEY || k === KIE_KLING_40_FLASH_KEY) {
    return buildKieKling40CreateArgs(args);
  }
  if (k === KIE_KLING_45_PREVIEW_KEY) return buildKieKling45CreateArgs(args);
  if (k === KIE_HAPPYWAN_KEY || k === KIE_HAPPYWAN_PRIME_KEY) {
    return buildKieHappyWanCreateArgs(args);
  }
  if (k === KIE_MUSE_VIDEO_20_KEY) return buildKieMuseVideoCreateArgs(args);
  return null;
}

export function resolveKieMusicUpstreamModel(modelKey: string): string {
  const k = modelKey.trim().toLowerCase();
  if (k === "suno/generate" || k.startsWith("suno/")) return "ai-music-api/generate";
  if ((KIE_MUSIC_API_MODELS as readonly string[]).includes(k)) return k;
  return "ai-music-api/generate";
}

export function kieMusicAllowsEmptyPrompt(modelKey: string): boolean {
  const model = resolveKieMusicUpstreamModel(modelKey);
  return (
    model.endsWith("/separate-vocals") ||
    model.endsWith("/generate-midi-from-audio") ||
    model.endsWith("/convert-to-wav-format")
  );
}

export function kieMusicNeedsSourceAudio(modelKey: string): boolean {
  const model = resolveKieMusicUpstreamModel(modelKey);
  return !model.endsWith("/generate") && !model.endsWith("/extend") && !model.endsWith("/replace-section");
}

function musicVersion(params: Record<string, unknown>): string {
  const version = str(params.model, "V6");
  return (KIE_MUSIC_GENERATE_VERSIONS as readonly string[]).includes(version)
    ? version
    : "V6";
}

function musicUploadUrl(params: Record<string, unknown>): string {
  return (
    str(params.upload_url) ||
    str(params.audio_url) ||
    str(params.sourceAudioUrl)
  );
}

function musicUrlList(params: Record<string, unknown>, upload: string): string[] {
  const raw = Array.isArray(params.upload_url_list)
    ? (params.upload_url_list as unknown[])
    : Array.isArray(params.audio_urls)
      ? (params.audio_urls as unknown[])
      : [];
  const urls = httpUrls(
    [
      ...raw.map((u) => (typeof u === "string" ? u : "")),
      upload,
      str(params.secondAudioUrl),
    ],
    2,
  );
  return urls;
}

export function buildKieMusicCreateArgs(args: {
  modelKey: string;
  prompt?: string;
  params?: Record<string, unknown>;
}): KieCreateArgs {
  const model = resolveKieMusicUpstreamModel(args.modelKey);
  const params = { ...(args.params ?? {}) };
  const prompt = (args.prompt ?? str(params.prompt)).trim();
  const version = musicVersion(params);
  const upload = musicUploadUrl(params);
  const title = str(params.title, prompt.slice(0, 80) || "Untitled");
  const style = str(params.style, prompt.slice(0, 200) || "pop");
  const negative = str(params.negative_tags, "none");
  const instrumental = params.instrumental === true;
  const customMode = params.custom_mode === true || params.customMode === true;

  if (model.endsWith("/generate")) {
    const input: Record<string, unknown> = {
      custom_mode: customMode,
      instrumental,
      model: version,
    };
    if (prompt) input.prompt = prompt;
    if (customMode) {
      input.title = title;
      input.style = style;
      if (str(params.lyrics)) input.lyrics = str(params.lyrics);
    } else {
      input.style = style;
      const audioUrls = musicUrlList(params, upload);
      if (audioUrls.length) input.audio_urls = audioUrls;
    }
    return { model, input };
  }

  if (model.endsWith("/extend")) {
    return {
      model,
      input: {
        audio_id: str(params.audio_id),
        model: version,
        ...(prompt ? { prompt } : {}),
        ...(str(params.continue_at) ? { continue_at: Number(params.continue_at) } : {}),
        ...(title ? { title } : {}),
        ...(style ? { style } : {}),
      },
    };
  }

  if (model.endsWith("/upload-and-cover-audio")) {
    return {
      model,
      input: {
        upload_url: upload,
        instrumental,
        model: version,
        ...(prompt ? { prompt } : {}),
        title,
        style,
      },
    };
  }

  if (model.endsWith("/upload-and-extend-audio")) {
    return {
      model,
      input: {
        upload_url: upload,
        model: version,
        ...(prompt ? { prompt } : {}),
        ...(title ? { title } : {}),
        ...(style ? { style } : {}),
        instrumental,
      },
    };
  }

  if (model.endsWith("/add-vocals")) {
    return {
      model,
      input: {
        upload_url: upload,
        title,
        negative_tags: negative,
        style,
        model: version,
        ...(prompt ? { prompt } : {}),
      },
    };
  }

  if (model.endsWith("/add-instrumental")) {
    return {
      model,
      input: {
        upload_url: upload,
        title,
        negative_tags: negative,
        tags: str(params.tags, style),
        model: version,
        ...(prompt ? { lyrics: prompt } : {}),
      },
    };
  }

  if (model.endsWith("/mashup")) {
    return {
      model,
      input: {
        upload_url_list: musicUrlList(params, upload),
        model: version,
        style,
        title,
        ...(prompt ? { prompt } : {}),
      },
    };
  }

  if (model.endsWith("/replace-section")) {
    return {
      model,
      input: {
        task_id: str(params.task_id),
        audio_id: str(params.audio_id),
        prompt: prompt || title,
        tags: str(params.tags, style),
        title,
        infill_start_s: Number(params.infill_start_s ?? 10),
        infill_end_s: Number(params.infill_end_s ?? 20),
        full_lyrics: str(params.full_lyrics, prompt || title),
        ...(str(params.lyrics) ? { lyrics: str(params.lyrics) } : {}),
      },
    };
  }

  if (model.endsWith("/separate-vocals")) {
    const input: Record<string, unknown> = {
      type: str(params.type, "separate_vocal"),
    };
    if (upload) input.audio_url = upload;
    if (str(params.task_id)) input.task_id = str(params.task_id);
    if (str(params.audio_id) && !upload) input.audio_id = str(params.audio_id);
    if (str(params.stem_name)) input.stem_name = str(params.stem_name);
    return { model, input };
  }

  if (model.endsWith("/generate-midi-from-audio") || model.endsWith("/convert-to-wav-format")) {
    return {
      model,
      input: {
        task_id: str(params.task_id),
        ...(str(params.audio_id) ? { audio_id: str(params.audio_id) } : {}),
      },
    };
  }

  return {
    model,
    input: {
      prompt,
      custom_mode: customMode,
      instrumental,
      model: version,
    },
  };
}
