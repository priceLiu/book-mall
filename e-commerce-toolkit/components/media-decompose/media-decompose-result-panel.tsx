"use client";

import type { ReactNode } from "react";

import {
  ecomDataTableBodyRowClass,
  ecomDataTableClass,
  ecomDataTableHeadRowClass,
  ecomDataTableTdClass,
  ecomDataTableThClass,
  ecomDataTableWrapClass,
} from "@/components/ui/ecom-data-table";
import type { MediaDecomposePatch, MediaDecomposeReplicaAssetCatalog } from "@/lib/media-decompose-types";
import { effectiveDecomposeVoiceover } from "@/lib/media-decompose-structured";
import {
  LIVE_ACTION_REPLICATION_FIELD_KEYS,
  LIVE_ACTION_REPLICATION_FIELD_LABELS,
} from "@/lib/media-decompose-live-action-labels";

type Props = {
  structured: MediaDecomposePatch;
};

const REPLICA_CATALOG_GROUPS: Array<{
  key: keyof Pick<
    MediaDecomposeReplicaAssetCatalog,
    "characters" | "products" | "props" | "scenes"
  >;
  title: string;
}> = [
  { key: "characters", title: "全身人物" },
  { key: "products", title: "产品" },
  { key: "props", title: "道具" },
  { key: "scenes", title: "场景" },
];

function ReplicaAssetCatalogSection({ catalog }: { catalog: MediaDecomposeReplicaAssetCatalog }) {
  const hasEntries = REPLICA_CATALOG_GROUPS.some((g) => catalog[g.key].length > 0);
  if (!hasEntries) return null;

  return (
    <Section title="复刻资产清单">
      {catalog.characterCount != null && catalog.characters.length > 0 ? (
        <p className="mb-2 text-xs text-[var(--ecom-muted)]">
          出镜人数：{catalog.characterCount}（已逐条列出 {catalog.characters.length} 人）
        </p>
      ) : null}
      <div className="space-y-3">
        {REPLICA_CATALOG_GROUPS.map(({ key, title }) =>
          catalog[key].length > 0 ? (
            <div key={key}>
              <p className="mb-1 text-xs font-semibold text-[var(--ecom-ink)]">{title}</p>
              <ul className="list-inside list-disc space-y-2 text-sm text-[#424245]">
                {catalog[key].map((entry) => (
                  <li key={`${key}-${entry.label}`}>
                    <span className="font-medium text-[var(--ecom-ink)]">{entry.label}</span>
                    {entry.roleInShot?.trim() ? (
                      <span className="text-[var(--ecom-muted)]">（{entry.roleInShot}）</span>
                    ) : null}
                    <span className="whitespace-pre-wrap">：{entry.description}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null,
        )}
      </div>
      {catalog.characterWardrobe && catalog.characterWardrobe.length > 0 ? (
        <div className="mt-3">
          <p className="mb-1 text-xs font-semibold text-[var(--ecom-ink)]">人物服装</p>
          <ul className="list-inside list-disc space-y-2 text-sm text-[#424245]">
            {catalog.characterWardrobe.map((entry) => (
              <li key={entry.characterLabel}>
                <span className="font-medium text-[var(--ecom-ink)]">{entry.characterLabel}</span>
                <span className="whitespace-pre-wrap">：{entry.garments}</span>
                {entry.stylingNotes?.trim() ? (
                  <span className="text-[var(--ecom-muted)]">（{entry.stylingNotes}）</span>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Section>
  );
}

export function MediaDecomposeResultPanel({ structured }: Props) {
  if (structured.mediaType === "video") {
    const scenePrep = structured.scenePrep ?? { venue: "", fixedProps: "" };
    return (
      <div className="space-y-4">
        {(structured.visualStyle?.trim() ||
          structured.globalColorTone?.trim() ||
          structured.cameraLanguageSummary?.trim() ||
          scenePrep.venue.trim() ||
          scenePrep.fixedProps.trim()) && (
          <Section title="全片视觉">
            <ul className="list-inside list-disc space-y-1 text-sm text-[#424245]">
              {structured.visualStyle?.trim() ? (
                <li>视觉风格：{structured.visualStyle}</li>
              ) : null}
              {structured.globalColorTone?.trim() ? (
                <li>色调基调：{structured.globalColorTone}</li>
              ) : null}
              {structured.cameraLanguageSummary?.trim() ? (
                <li>运镜总述：{structured.cameraLanguageSummary}</li>
              ) : null}
              {scenePrep.venue.trim() ? <li>场地：{scenePrep.venue}</li> : null}
              {scenePrep.fixedProps.trim() ? (
                <li>固定道具：{scenePrep.fixedProps}</li>
              ) : null}
            </ul>
          </Section>
        )}
        <Section title="开场 0–3 秒信息">
          <ul className="list-inside list-disc space-y-1 text-sm text-[#424245]">
            <li>
              首帧画面描述：{structured.openingHook?.firstFrame.trim() || "—"}
            </li>
            <li>
              前三秒完整台词：{structured.openingHook?.first3sLines.trim() || "—"}
            </li>
          </ul>
        </Section>
        <CopyBlock title="完整台词全文" text={structured.fullTranscript?.trim() || "—"} />
        <Section title="模特分析">
          <ul className="list-inside list-disc space-y-1 text-sm text-[#424245]">
            <li>人数：{structured.talentAnalysis?.count.trim() || "—"}</li>
            <li>形象：{structured.talentAnalysis?.appearance.trim() || "—"}</li>
            <li>表情风格：{structured.talentAnalysis?.expressionStyle.trim() || "—"}</li>
            <li>走位：{structured.talentAnalysis?.blocking.trim() || "—"}</li>
          </ul>
        </Section>
        <Section title="模特服装">
          <ul className="list-inside list-disc space-y-1 text-sm text-[#424245]">
            <li>穿着：{structured.wardrobeAnalysis?.garments.trim() || "—"}</li>
            <li>换装：{structured.wardrobeAnalysis?.changes.trim() || "—"}</li>
            <li>造型要点：{structured.wardrobeAnalysis?.stylingNotes.trim() || "—"}</li>
          </ul>
        </Section>
        <div className={ecomDataTableWrapClass}>
          <table className={`min-w-full ${ecomDataTableClass}`}>
            <thead>
              <tr className={ecomDataTableHeadRowClass}>
                {[
                  "镜号",
                  "时长",
                  "景别",
                  "运镜/相机运动",
                  "镜头角度",
                  "构图",
                  "布光",
                  "影调",
                  "画面内容",
                  "人物动作",
                  "表情",
                  "字幕",
                  "口播",
                  "音效",
                  "BGM",
                  "转场",
                  "剪辑节奏",
                ].map((h) => (
                  <th key={h} className={`whitespace-nowrap ${ecomDataTableThClass}`}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {structured.storyboardTable.map((row) => (
                <tr key={row.shotNo} className={ecomDataTableBodyRowClass}>
                  <td className={ecomDataTableTdClass}>{row.shotNo}</td>
                  <td className={ecomDataTableTdClass}>{row.duration}</td>
                  <td className={ecomDataTableTdClass}>{row.shotSize}</td>
                  <td className={ecomDataTableTdClass}>{row.cameraMove}</td>
                  <td className={ecomDataTableTdClass}>{row.cameraAngle}</td>
                  <td className={ecomDataTableTdClass}>{row.composition}</td>
                  <td className={ecomDataTableTdClass}>{row.lightingSetup || "—"}</td>
                  <td className={ecomDataTableTdClass}>{row.toneContrast || "—"}</td>
                  <td className={ecomDataTableTdClass}>{row.visualContent}</td>
                  <td className={ecomDataTableTdClass}>{row.characterAction}</td>
                  <td className={ecomDataTableTdClass}>{row.expression}</td>
                  <td className={ecomDataTableTdClass}>{row.subtitle}</td>
                  <td className={ecomDataTableTdClass}>
                    {effectiveDecomposeVoiceover(row) || "—"}
                  </td>
                  <td className={ecomDataTableTdClass}>{row.sfx}</td>
                  <td className={ecomDataTableTdClass}>{row.bgm}</td>
                  <td className={ecomDataTableTdClass}>{row.transition}</td>
                  <td className={ecomDataTableTdClass}>{row.editRhythm}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Section title="整体叙事逻辑">{structured.narrativeLogic}</Section>
        <Section title="镜头卡点要点">{structured.beatPoints}</Section>
        <Section title="可复刻拍摄脚本">{structured.replicableShootingScript}</Section>
        {structured.replicaAssetCatalog ? (
          <ReplicaAssetCatalogSection catalog={structured.replicaAssetCatalog} />
        ) : null}
      </div>
    );
  }

  const e = structured.elements;
  const l = e.lighting;
  return (
    <div className="space-y-4 text-sm text-[var(--ecom-ink)]">
      <Section title="画面要素">
        <ul className="list-inside list-disc space-y-1 text-[#424245]">
          <li>主体：{e.subject}</li>
          <li>姿态：{e.subjectPose}</li>
          <li>场景：{e.sceneEnvironment}</li>
          <li>透视：{e.spatialPerspective}</li>
          <li>构图：{e.composition}</li>
          <li>等效焦距：{e.equivalentFocalLength}</li>
          <li>拍摄角度：{e.shootingAngle}</li>
          <li>
            布光：主 {l.keyLight}；辅 {l.fillLight}；轮廓 {l.rimLight}；环境 {l.ambientLight}；方向{" "}
            {l.direction}；{l.hardSoft}；色温 {l.colorTemperature}
          </li>
          <li>材质：{e.materialTexture}</li>
          <li>色彩：{e.colorSystem}</li>
          <li>氛围：{e.atmosphere}</li>
          <li>细节：{e.detailNotes}</li>
        </ul>
      </Section>
      <CopyBlock title="正向生图 Prompt" text={structured.positivePrompt} />
      <CopyBlock title="反向负面 Prompt" text={structured.negativePrompt} />
      {structured.replicaAssetCatalog ? (
        <ReplicaAssetCatalogSection catalog={structured.replicaAssetCatalog} />
      ) : null}
      <Section title="实拍复刻方案">
        <ul className="list-inside list-disc space-y-2 text-[#424245]">
          {LIVE_ACTION_REPLICATION_FIELD_KEYS.map((key) => (
            <li key={key}>
              <span className="font-medium text-[var(--ecom-ink)]">
                {LIVE_ACTION_REPLICATION_FIELD_LABELS[key]}：
              </span>
              <span className="whitespace-pre-wrap">
                {structured.liveActionReplication[key]?.trim() || "—"}
              </span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-[var(--ecom-ink)]">{title}</h3>
      <div className="whitespace-pre-wrap rounded-lg border border-[var(--ecom-divider)] bg-[var(--ecom-cream-muted)] p-3 text-sm text-[#424245]">
        {children}
      </div>
    </div>
  );
}

function CopyBlock({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[var(--ecom-ink)]">{title}</h3>
        <button
          type="button"
          className="text-xs text-[var(--ecom-primary)] hover:underline"
          onClick={() => void navigator.clipboard.writeText(text)}
        >
          复制
        </button>
      </div>
      <pre className="whitespace-pre-wrap rounded-lg border border-[var(--ecom-divider)] bg-[var(--ecom-cream-muted)] p-3 text-xs text-[#424245]">
        {text}
      </pre>
    </div>
  );
}
