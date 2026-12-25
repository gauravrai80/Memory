import { supabase } from "@/integrations/supabase/client";
import { BUCKET } from "@/lib/archive-data";
import { RESUMABLE_FROM_BYTES, UPLOAD_CHUNK_BYTES, type MediaKind } from "@/lib/archive";

export interface PreparedFile {
  key: string;
  file: File;
  kind: MediaKind;
  contentType: string;
  /** Local object URL for the on-page preview. */
  previewUrl: string;
  /** Small JPEG used in galleries; null when the browser can't read the file. */
  thumb: Blob | null;
  /** Local object URL of that small JPEG, so previews never decode the original. */
  thumbUrl: string | null;
  width: number | null;
  height: number | null;
}

export function releasePreviews(file: PreparedFile): void {
  URL.revokeObjectURL(file.previewUrl);
  if (file.thumbUrl) URL.revokeObjectURL(file.thumbUrl);
}

const THUMB_EDGE = 1000;

function canvasToJpeg(canvas: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
}

async function drawScaled(
  source: CanvasImageSource,
  width: number,
  height: number,
  maxEdge: number,
): Promise<Blob | null> {
  if (width === 0 || height === 0) return null;
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvasToJpeg(canvas);
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.addEventListener("load", () => resolve(img));
    img.addEventListener("error", () => reject(new Error("unreadable image")));
    img.src = url;
  });
}

/** Grabs a frame near the start of a video. Resolves with nulls when the browser can't decode it. */
function videoPoster(
  url: string,
): Promise<{ thumb: Blob | null; width: number | null; height: number | null }> {
  return new Promise((resolve) => {
    const video = document.createElement("video");
    let settled = false;
    const finish = (result: { thumb: Blob | null; width: number | null; height: number | null }) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      video.removeAttribute("src");
      video.load();
      resolve(result);
    };
    const timer = window.setTimeout(() => finish({ thumb: null, width: null, height: null }), 8000);
    video.muted = true;
    video.playsInline = true;
    video.preload = "auto";
    video.addEventListener("error", () => finish({ thumb: null, width: null, height: null }));
    video.addEventListener("loadeddata", () => {
      const target = Number.isFinite(video.duration) ? Math.min(1, video.duration / 3) : 0;
      if (target > 0) video.currentTime = target;
      else void capture();
    });
    const capture = async () => {
      const thumb = await drawScaled(video, video.videoWidth, video.videoHeight, THUMB_EDGE);
      finish({ thumb, width: video.videoWidth || null, height: video.videoHeight || null });
    };
    video.addEventListener("seeked", () => void capture());
    video.src = url;
  });
}

/** Reads a chosen file: its dimensions and a small gallery preview. */
export async function prepareFile(
  file: File,
  kind: MediaKind,
  contentType: string,
): Promise<PreparedFile> {
  const previewUrl = URL.createObjectURL(file);
  const base = { key: crypto.randomUUID(), file, kind, contentType, previewUrl };
  if (kind === "video") {
    const poster = await videoPoster(previewUrl);
    return { ...base, ...poster, thumbUrl: poster.thumb ? URL.createObjectURL(poster.thumb) : null };
  }
  try {
    const img = await loadImage(previewUrl);
    const thumb = await drawScaled(img, img.naturalWidth, img.naturalHeight, THUMB_EDGE);
    return {
      ...base,
      thumb,
      thumbUrl: thumb ? URL.createObjectURL(thumb) : null,
      width: img.naturalWidth,
      height: img.naturalHeight,
    };
  } catch {
    return { ...base, thumb: null, thumbUrl: null, width: null, height: null };
  }
}

/** A square-cropped JPEG for a profile photo. */
export async function makeAvatar(file: File): Promise<Blob | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImage(url);
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    if (side === 0) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(
      img,
      (img.naturalWidth - side) / 2,
      (img.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      400,
      400,
    );
    return await canvasToJpeg(canvas);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

interface UploadAccess {
  token: string;
  baseUrl: string;
  apiKey: string;
}

async function uploadAccess(): Promise<UploadAccess> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error("Your session has ended. Please sign in again.");
  const baseUrl: unknown = import.meta.env["VITE_SUPABASE_URL"];
  const apiKey: unknown = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
  if (typeof baseUrl !== "string" || typeof apiKey !== "string") {
    throw new Error("Uploads aren't available right now.");
  }
  return { token, baseUrl: baseUrl.replace(/\/+$/, ""), apiKey };
}

/** One request, for small files. A file that already arrived on an earlier try counts as sent. */
function uploadInOneRequest(
  access: UploadAccess,
  path: string,
  body: Blob,
  contentType: string,
  onProgress: (sentBytes: number) => void,
): Promise<void> {
  const encodedPath = path.split("/").map(encodeURIComponent).join("/");
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${access.baseUrl}/storage/v1/object/${BUCKET}/${encodedPath}`);
    xhr.setRequestHeader("Authorization", `Bearer ${access.token}`);
    xhr.setRequestHeader("apikey", access.apiKey);
    xhr.setRequestHeader("Content-Type", contentType);
    xhr.setRequestHeader("cache-control", "max-age=3600");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.upload.addEventListener("progress", (event) => onProgress(event.loaded));
    xhr.addEventListener("load", () => {
      const alreadyThere = xhr.status === 409 || xhr.responseText.includes("Duplicate");
      if ((xhr.status >= 200 && xhr.status < 300) || alreadyThere) {
        onProgress(body.size);
        resolve();
      } else if (xhr.status === 413) {
        reject(new Error("That file is too large to upload."));
      } else if (xhr.status === 401 || xhr.status === 403) {
        reject(new Error("You don't have permission to upload. Have you joined the archive?"));
      } else {
        reject(new Error("The upload didn't go through."));
      }
    });
    xhr.addEventListener("error", () =>
      reject(new Error("The connection dropped during the upload.")),
    );
    xhr.send(body);
  });
}

/** Resumable chunks, for large files: a dropped connection continues where it stopped. */
async function uploadInChunks(
  access: UploadAccess,
  path: string,
  body: Blob,
  contentType: string,
  onProgress: (sentBytes: number) => void,
): Promise<void> {
  const { Upload } = await import("tus-js-client");
  await new Promise<void>((resolve, reject) => {
    const upload = new Upload(body, {
      endpoint: `${access.baseUrl}/storage/v1/upload/resumable`,
      retryDelays: [0, 1500, 4000, 8000],
      headers: {
        authorization: `Bearer ${access.token}`,
        apikey: access.apiKey,
        "x-upsert": "false",
      },
      uploadDataDuringCreation: true,
      removeFingerprintOnSuccess: true,
      chunkSize: UPLOAD_CHUNK_BYTES,
      metadata: { bucketName: BUCKET, objectName: path, contentType, cacheControl: "3600" },
      onProgress: (sent) => onProgress(sent),
      onSuccess: () => {
        onProgress(body.size);
        resolve();
      },
      onError: (error) => {
        if (error.message.includes("409") || error.message.includes("Duplicate")) {
          onProgress(body.size);
          resolve();
        } else if (error.message.includes("413")) {
          reject(new Error("That file is too large to upload."));
        } else {
          reject(new Error("The connection dropped during the upload."));
        }
      },
    });
    upload
      .findPreviousUploads()
      .then((previous) => {
        const last = previous[0];
        if (last) upload.resumeFromPreviousUpload(last);
        upload.start();
      })
      .catch(() => upload.start());
  });
}

/**
 * Uploads one file to storage as the signed-in member, reporting bytes sent as it goes.
 * The file is streamed from disk, never read into memory.
 */
export async function uploadWithProgress(
  path: string,
  body: Blob,
  contentType: string,
  onProgress: (sentBytes: number) => void,
): Promise<void> {
  const access = await uploadAccess();
  if (body.size > RESUMABLE_FROM_BYTES) {
    await uploadInChunks(access, path, body, contentType, onProgress);
  } else {
    await uploadInOneRequest(access, path, body, contentType, onProgress);
  }
}

export async function removeFiles(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  await supabase.storage.from(BUCKET).remove(paths);
}
