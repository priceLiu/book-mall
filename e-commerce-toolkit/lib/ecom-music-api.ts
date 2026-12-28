import { ecomBookFetch } from "@/lib/ecom-book-fetch";
import type { StoryboardGatewayModel } from "@/lib/storyboard-types";

const BASE = "api/sso/tools/ecom/music";

export type EcomMusicWorkspace = {
  prompt: string;
  modelKey: string;
  params: Record<string, unknown>;
  sourceAudioUrl?: string;
  secondAudioUrl?: string;
  lastTaskId?: string;
  resultAudioUrl?: string;
  firstOrigin?: string;
  history: Array<{
    id: string;
    modelKey: string;
    prompt: string;
    ossUrl: string;
    createdAt: string;
  }>;
};

export type EcomMusicProject = {
  id: string;
  title: string | null;
  status: string;
  workspace: EcomMusicWorkspace;
  updatedAt: string;
};

export async function listEcomMusicProjects() {
  const data = await ecomBookFetch(`${BASE}/projects`);
  return (data.items as EcomMusicProject[]) ?? [];
}

export async function createEcomMusicProject(title?: string) {
  const data = await ecomBookFetch(`${BASE}/projects`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title }),
  });
  return data.project as EcomMusicProject;
}

export async function getEcomMusicProject(id: string) {
  const data = await ecomBookFetch(`${BASE}/projects/${id}`);
  return data.project as EcomMusicProject;
}

export async function saveEcomMusicWorkspace(
  id: string,
  patch: Partial<EcomMusicWorkspace>,
) {
  const data = await ecomBookFetch(`${BASE}/projects/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  return data.workspace as EcomMusicWorkspace;
}

export async function deleteEcomMusicProject(id: string) {
  await ecomBookFetch(`${BASE}/projects/${id}`, { method: "DELETE" });
}

export async function uploadEcomMusicAudio(
  id: string,
  file: File,
  firstOrigin: string,
) {
  const form = new FormData();
  form.set("file", file);
  form.set("firstOrigin", firstOrigin);
  const data = await ecomBookFetch(`${BASE}/projects/${id}/upload`, {
    method: "POST",
    body: form,
  });
  return data as { ossUrl: string; workspace: EcomMusicWorkspace };
}

export async function generateEcomMusic(
  id: string,
  body: { modelKey: string; prompt: string; params?: Record<string, unknown> },
) {
  const data = await ecomBookFetch(`${BASE}/projects/${id}/generate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return data as {
    ossUrl: string;
    workspace: EcomMusicWorkspace;
  };
}

export async function loadEcomMusicModels() {
  const data = await ecomBookFetch(`${BASE}/models`);
  return {
    musicModels: (data.musicModels as StoryboardGatewayModel[]) ?? [],
    platformOffering: Boolean(data.platformOffering),
  };
}
