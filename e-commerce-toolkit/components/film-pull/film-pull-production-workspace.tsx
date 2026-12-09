"use client";

import { Check, Loader2, Pencil, RefreshCw, Save, Sparkles } from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { FilmPullConfirmScriptTable } from "@/components/film-pull/film-pull-confirm-script-table";
import { FilmPullProductionMediaStrip } from "@/components/film-pull/film-pull-production-media-strip";
import { FilmPullProductionScriptEditDialog } from "@/components/film-pull/film-pull-production-script-edit-dialog";
import { StoryboardTaskStatus } from "@/components/storyboard/storyboard-task-status";
import { EcomIconButton } from "@/components/ui/ecom-icon-button";
import { EcomIconToolbar, EcomIconToolbarGroup } from "@/components/ui/ecom-icon-toolbar";
import {
  assembleFilmPullProductionScript,
  confirmFilmPullProductionScript,
  saveFilmPullProductionPlan,
} from "@/lib/ecom-film-pull-api";
import { isFilmPullMockDevUiEnabled } from "@/lib/film-pull-mock-dev";
import {
  buildProductionPlanPatch,
  syncRefMatchWithProductionShots,
} from "@/lib/film-pull-production-script-utils";
import { FILM_PULL_SCRIPT_PREP_STEP_LABELS } from "@/lib/film-pull-production-workflow";
import { buildFilmPullMentionRefs } from "@/lib/film-pull-mention-refs";
import type { FilmPullProductionShot, FilmPullProject } from "@/lib/film-pull-types";
import type { StoryboardGatewayModel } from "@/lib/storyboard-types";
import { cn } from "@/lib/utils";

type Props = {
  project: FilmPullProject;
  imageModels: StoryboardGatewayModel[];
  imageModelKey: string;
  videoModels: StoryboardGatewayModel[];
  videoModelKey: string;
  onImageModelChange: (key: string) => void;
  onVideoModelChange: (key: string) => void;
  modelsLoading?: boolean;
  onRefreshModels?: () => void;
  busy?: boolean;
  prepBusy?: boolean;
  prepStep?: number;
  prepError?: string | null;
  onRetryPrep?: () => void;
  onProjectUpdated: (project: FilmPullProject) => void;
  onPreviewVideo: (src: string, title?: string) => void;
  onPreviewImage?: (src: string, title: string) => void;
  onAlert: (opts: { title: string; message: string; variant?: "error" }) => Promise<void>;
};

function ScriptPrepStepList({ activeStep }: { activeStep: number }) {
  return (
    <ol className="space-y-2 pt-1">
      {FILM_PULL_SCRIPT_PREP_STEP_LABELS.map((label, index) => {
        const stepNo = index + 1;
        const done = activeStep > stepNo;
        const active = activeStep === stepNo;
        return (
          <li key={label} className="flex items-start gap-2 text-xs leading-relaxed">
            {done ? (
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#34c759]" />
            ) : active ? (
              <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin text-[var(--ecom-primary)]" />
            ) : (
              <span className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border border-[var(--ecom-border-soft)]" />
            )}
            <span
              className={cn(
                done && "text-[var(--ecom-muted)]",
                active && "font-medium text-[var(--ecom-ink)]",
                !done && !active && "text-[var(--ecom-subtle)]",
              )}
            >
              {label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function FilmPullProductionWorkspace({
  project,
  imageModels,
  imageModelKey,
  videoModels,
  videoModelKey,
  onImageModelChange,
  onVideoModelChange,
  modelsLoading,
  onRefreshModels,
  busy,
  prepBusy,
  prepStep = 0,
  prepError,
  onRetryPrep,
  onProjectUpdated,
  onPreviewVideo,
  onPreviewImage,
  onAlert,
}: Props) {
  const [actionBusy, setActionBusy] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [localPrepStep, setLocalPrepStep] = useState(0);
  const plan = project.productionPlan;
  const locked = busy || actionBusy || prepBusy;
  const showPrepProgress = Boolean(prepBusy && prepStep > 0);
  const showLocalPrepProgress = Boolean(actionBusy && localPrepStep > 0);
  const activePrepStep = showLocalPrepProgress ? localPrepStep : prepStep;
  const showEmpty = !plan?.shots.length;
  const aspectRatio = project.settings.aspectRatio ?? "9:16";
  const mentionRefs = useMemo(
    () => buildFilmPullMentionRefs(project.characterRefs),
    [project.characterRefs],
  );

  const handleSaveScript = useCallback(
    async (shots: FilmPullProductionShot[], opts?: { confirm?: boolean }) => {
      if (!plan) return;
      setActionBusy(true);
      try {
        const productionPlan = buildProductionPlanPatch(plan, shots);
        const refMatch = syncRefMatchWithProductionShots(project.refMatch, productionPlan.shots);
        let updated = await saveFilmPullProductionPlan(project.id, productionPlan, { refMatch });
        if (opts?.confirm !== false && !updated.meta?.productionScriptConfirmedAt) {
          updated = await confirmFilmPullProductionScript(project.id);
        }
        onProjectUpdated(updated);
        setEditOpen(false);
      } catch (e) {
        await onAlert({
          title: "保存失败",
          message: e instanceof Error ? e.message : "请稍后重试",
          variant: "error",
        });
      } finally {
        setActionBusy(false);
      }
    },
    [onAlert, onProjectUpdated, plan, project.id, project.refMatch],
  );

  async function handleAssemble(mock = false) {
    setActionBusy(true);
    setLocalPrepStep(1);
    try {
      setLocalPrepStep(3);
      setLocalPrepStep(4);
      let updated = await assembleFilmPullProductionScript(project.id, mock);
      if (!updated.meta?.productionScriptConfirmedAt) {
        updated = await confirmFilmPullProductionScript(project.id);
      }
      onProjectUpdated(updated);
      setLocalPrepStep(FILM_PULL_SCRIPT_PREP_STEP_LABELS.length);
    } catch (e) {
      await onAlert({
        title: "生成失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setActionBusy(false);
      setLocalPrepStep(0);
    }
  }

  return (
    <div className="space-y-5 rounded-xl border border-[var(--ecom-border-soft)] bg-[var(--ecom-cream)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--ecom-ink)]">制作工作台</h2>
          <p className="text-[11px] text-[var(--ecom-muted)]">
            上方确认脚本表，下方逐镜生图/生视频并合成成片。
          </p>
        </div>
        {!showEmpty ? (
          <EcomIconToolbar>
            <EcomIconToolbarGroup label="脚本">
              <EcomIconButton
                label="编辑脚本"
                icon={Pencil}
                disabled={locked}
                onClick={() => setEditOpen(true)}
              />
              <EcomIconButton
                label={actionBusy && !editOpen ? "组装中…" : "重新组装"}
                icon={Sparkles}
                busy={actionBusy && !editOpen}
                disabled={locked}
                onClick={() => void handleAssemble(false)}
              />
              {isFilmPullMockDevUiEnabled() ? (
                <EcomIconButton
                  label="Mock 组装"
                  icon={Sparkles}
                  disabled={locked}
                  onClick={() => void handleAssemble(true)}
                />
              ) : null}
              <EcomIconButton
                label="保存脚本"
                icon={Save}
                variant="accent"
                disabled={locked}
                onClick={() => void handleSaveScript(plan!.shots)}
              />
            </EcomIconToolbarGroup>
          </EcomIconToolbar>
        ) : null}
      </div>

      {showPrepProgress || showLocalPrepProgress ? (
        <>
          <StoryboardTaskStatus
            active
            sweep
            surface="content"
            title="正在生成制作脚本"
            detail="参考图匹配与脚本组装在后台进行，请稍候…"
            className="mx-0 mb-0"
          />
          <ScriptPrepStepList activeStep={activePrepStep} />
        </>
      ) : null}

      {prepError && showEmpty && !prepBusy ? (
        <div className="rounded-lg border border-[#ffd6d1] bg-[#fff5f3] px-3 py-2">
          <p className="text-sm text-[#c0392b]">生成失败：{prepError}</p>
          {onRetryPrep ? (
            <div className="mt-2">
              <EcomIconButton
                label="重试"
                icon={RefreshCw}
                disabled={busy}
                onClick={() => void onRetryPrep()}
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {showEmpty && !prepBusy && !prepError && !actionBusy ? (
        <p className="text-sm text-[var(--ecom-muted)]">素材就绪后系统将自动生成制作脚本，请稍候…</p>
      ) : null}

      {!showEmpty ? (
        <>
          <FilmPullConfirmScriptTable
            mode="preview"
            shots={plan!.shots}
            characterRefs={project.characterRefs}
            refMatch={project.refMatch}
            mentionRefs={mentionRefs}
          />

          <FilmPullProductionMediaStrip
            project={project}
            shots={plan!.shots}
            aspectRatio={aspectRatio}
            imageModels={imageModels}
            imageModelKey={imageModelKey}
            videoModels={videoModels}
            videoModelKey={videoModelKey}
            onImageModelChange={onImageModelChange}
            onVideoModelChange={onVideoModelChange}
            modelsLoading={modelsLoading}
            onRefreshModels={onRefreshModels}
            busy={busy || actionBusy}
            onProjectUpdated={onProjectUpdated}
            onPreviewVideo={onPreviewVideo}
            onPreviewImage={onPreviewImage}
            onAlert={onAlert}
          />

          <FilmPullProductionScriptEditDialog
            open={editOpen}
            onOpenChange={setEditOpen}
            title="编辑确认脚本"
            description="修改分镜字段、参考图与生图/生视频 Prompt；支持 @图片N 引用。保存后更新工作台。"
            shots={plan!.shots}
            characterRefs={project.characterRefs}
            refMatch={project.refMatch}
            saving={actionBusy}
            onSave={(shots) => handleSaveScript(shots)}
          />
        </>
      ) : null}
    </div>
  );
}
