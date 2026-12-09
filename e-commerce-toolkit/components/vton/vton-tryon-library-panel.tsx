"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Shirt } from "lucide-react";

import { useDialogs } from "@/components/dialogs/dialog-provider";
import { EcomImagePreviewHost, useEcomImagePreview } from "@/components/media";
import { mapPreviewItemsFromEntries } from "@/lib/media/ecom-image-preview";
import {
  EcomMediaLibraryTile,
  ECOM_LIBRARY_MEDIA_GRID_CLASS,
} from "@/components/media/ecom-media-library-tile";
import { EcomMediaSkeletonGrid } from "@/components/media/ecom-media-skeleton";
import { deleteAsset, listAssets, type EcomAsset } from "@/lib/ecom-api";
import { buildEcomOssThumbUrl } from "@/lib/ecom-oss-image-url";
import { downloadMediaUrl, mediaDownloadFilename } from "@/lib/ecom-media-download";
import { backfillTodayTextTryonToTryonLibrary } from "@/lib/ecom-generation-record-api";
import { useSaveToCatalog } from "@/lib/use-save-to-catalog";
import { ECOM_VTON_TRYON_ASSET_MODULE } from "@/lib/vton-tryon-library";

export function VtonTryonLibraryPanel() {
  const { confirm, doubleConfirm, alert } = useDialogs();
  const saveToCatalog = useSaveToCatalog();
  const [assets, setAssets] = useState<EcomAsset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setAssets(await listAssets(ECOM_VTON_TRYON_ASSET_MODULE));
    } catch (e) {
      setError(e instanceof Error ? e.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onReload = () => void load();
    window.addEventListener("ecom-tryon-library-reload", onReload);
    return () => window.removeEventListener("ecom-tryon-library-reload", onReload);
  }, [load]);

  const previewItems = useMemo(
    () =>
      mapPreviewItemsFromEntries(
        assets.map((a) => ({
          url: a.ossUrl,
          title: a.title ?? "试衣成片",
          thumbUrl: buildEcomOssThumbUrl(a.ossUrl, a.thumbnailUrl),
        })),
      ),
    [assets],
  );
  const { preview, openPreview, closePreview } = useEcomImagePreview(previewItems);

  async function handleDelete(asset: EcomAsset) {
    const label = asset.title ?? "试衣成片";
    if (
      !(await confirm({
        title: "删除试衣成片",
        message: `确定从试衣库删除「${label}」？`,
        variant: "destructive",
      }))
    ) {
      return;
    }
    if (
      !(await doubleConfirm({
        title: "再次确认",
        message: "此操作不可恢复。",
        secondTitle: "不可恢复",
        secondMessage: "删除后库记录将移除；若文件在云端存储（OSS）将尝试一并删除。",
        confirmLabel: "确认删除",
      }))
    ) {
      return;
    }
    try {
      await deleteAsset(asset.id);
      await load();
    } catch (e) {
      await alert({
        title: "删除失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    }
  }

  return (
    <>
      <div className="mx-auto max-w-6xl">
        {loading ? (
          <EcomMediaSkeletonGrid count={8} gridClass={ECOM_LIBRARY_MEDIA_GRID_CLASS} />
        ) : error ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : assets.length < 1 ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-[var(--ecom-divider)] bg-[var(--ecom-cream-muted)] px-6 py-16 text-center">
            <Shirt className="size-10 text-[var(--ecom-subtle)]" />
            <p className="text-sm text-[var(--ecom-muted)]">试衣库暂无成片</p>
            <Link
              href="/ecom/model-tryon"
              className="text-sm text-[var(--ecom-primary)] hover:underline"
            >
              去模特试衣生成 →
            </Link>
          </div>
        ) : (
          <ul className={ECOM_LIBRARY_MEDIA_GRID_CLASS}>
            {assets.map((asset) => {
              const title = asset.title ?? "试衣成片";
              return (
                <li key={asset.id} className="flex flex-col gap-1">
                  <EcomMediaLibraryTile
                    kind="image"
                    src={asset.ossUrl}
                    thumbnailSrc={asset.thumbnailUrl ?? asset.ossUrl}
                    alt={title}
                    aspectClass="aspect-[3/4]"
                    onPreview={() => openPreview(asset.ossUrl, title, previewItems)}
                    onDownload={() =>
                      void downloadMediaUrl(
                        asset.ossUrl,
                        mediaDownloadFilename(title, "image", asset.ossUrl),
                      )
                    }
                    onDelete={() => void handleDelete(asset)}
                    onSaveToCatalog={() =>
                      saveToCatalog({
                        url: asset.ossUrl,
                        prompt: asset.prompt,
                        sourceModule: ECOM_VTON_TRYON_ASSET_MODULE,
                        sourceAssetId: asset.id,
                        defaultCatalog: "full-body",
                      })
                    }
                  />
                  <p className="truncate px-0.5 text-[11px] text-[var(--ecom-muted)]" title={title}>
                    {title}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <EcomImagePreviewHost preview={preview} galleryItems={previewItems} onClose={closePreview} />
    </>
  );
}

export function VtonTryonLibraryPageHeader() {
  const { alert } = useDialogs();
  const [backfillBusy, setBackfillBusy] = useState(false);

  async function handleBackfillToday() {
    setBackfillBusy(true);
    try {
      const result = await backfillTodayTextTryonToTryonLibrary();
      await alert({
        title: "恢复完成",
        message: `扫描 ${result.resultsScanned} 条文生试衣结果，新写入试衣库 ${result.saved} 条，已有 ${result.skippedExisting} 条跳过。`,
      });
      window.dispatchEvent(new CustomEvent("ecom-tryon-library-reload"));
    } catch (e) {
      await alert({
        title: "恢复失败",
        message: e instanceof Error ? e.message : "请稍后重试",
        variant: "error",
      });
    } finally {
      setBackfillBusy(false);
    }
  }

  return (
    <header className="shrink-0 border-b border-[var(--ecom-divider)] bg-white px-4 py-4 sm:px-6 sm:py-5">
      <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold text-[var(--ecom-ink)]">试衣库</h1>
          <p className="mt-1 max-w-xl text-sm text-[var(--ecom-muted)]">
            电商模特试衣保存的成片；文生试衣成功后会自动写入。悬停可入库（个人库 / 管理员全平台库）。
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={backfillBusy}
            onClick={() => void handleBackfillToday()}
            className="inline-flex items-center rounded-lg border border-[var(--ecom-divider)] px-3 py-1.5 text-xs text-[var(--ecom-ink)] hover:bg-[var(--ecom-parchment)] disabled:opacity-50"
          >
            {backfillBusy ? "恢复中…" : "恢复今日文生试衣"}
          </button>
          <Link
            href="/ecom/model-tryon"
            className="inline-flex items-center gap-1 rounded-lg border border-[var(--ecom-divider)] px-3 py-1.5 text-xs text-[var(--ecom-primary)] hover:bg-[var(--ecom-content-selected-bg)]"
          >
            <ArrowLeft className="size-3.5" />
            返回模特试衣
          </Link>
        </div>
      </div>
    </header>
  );
}
