"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  MAX_ATTACHMENTS,
  validateFileUpload,
  validateMagicBytes,
  type MediaKind,
} from "./media-constraints";

export interface Attachment {
  /** Local id, not the storage key. */
  id: string;
  name: string;
  kind: MediaKind;
  /** blob: URL for the local preview. Revoked when the item is dropped. */
  previewUrl: string;
  status: "uploading" | "done" | "error";
  /** 0–100, from the real XHR upload progress. */
  progress: number;
  /** Storage key, set once the server confirms the object landed. */
  key?: string;
  error?: string;
}

/**
 * PUTs a file straight to MinIO using the presigned URL.
 *
 * XMLHttpRequest rather than fetch: fetch still has no upload progress events
 * in browsers, and an upload with no progress bar feels broken on video.
 */
function putWithProgress(
  url: string,
  file: File,
  onProgress: (percent: number) => void,
  signal: AbortSignal
): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () =>
      xhr.status >= 200 && xhr.status < 300
        ? resolve()
        : reject(new Error(`Storage rejected the upload (${xhr.status})`));

    xhr.onerror = () =>
      reject(new Error("Network error while uploading to storage"));
    xhr.onabort = () => reject(new DOMException("Aborted", "AbortError"));

    signal.addEventListener("abort", () => xhr.abort(), { once: true });
    xhr.send(file);
  });
}

export function useMediaUploads() {
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  // Kept in a ref so unmount cleanup sees the latest list without
  // re-running the effect on every state change.
  const latest = useRef<Attachment[]>([]);
  const controllers = useRef(new Map<string, AbortController>());

  useEffect(() => {
    latest.current = attachments;
  }, [attachments]);

  useEffect(() => {
    // The Map is created once and never reassigned, but capture it locally so
    // the cleanup does not read a ref during teardown.
    const inFlight = controllers.current;
    const tracked = latest;
    return () => {
      for (const controller of inFlight.values()) controller.abort();
      for (const item of tracked.current) URL.revokeObjectURL(item.previewUrl);
    };
  }, []);

  const update = useCallback((id: string, patch: Partial<Attachment>) => {
    setAttachments((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  }, []);

  const upload = useCallback(
    async (id: string, file: File) => {
      const controller = new AbortController();
      controllers.current.set(id, controller);

      try {
        const headerBytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
        const check = validateFileUpload({
          fileName: file.name,
          contentType: file.type,
          size: file.size,
        });
        if (!check.ok || !validateMagicBytes(headerBytes, check.media.extension)) {
          throw new Error(
            !check.ok ? check.error : "File signature does not match declared file type."
          );
        }

        // 1. Ask our server for a presigned PUT. The server picks the key,
        //    so the client can never choose where the object lands.
        const presign = await fetch("/api/uploads", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fileName: file.name,
            contentType: file.type,
            contentLength: file.size,
          }),
          signal: controller.signal,
        });

        const presigned = await presign.json().catch(() => null);
        if (!presign.ok) {
          throw new Error(presigned?.error ?? "Could not start upload");
        }

        // 2. Bytes go browser → MinIO directly.
        await putWithProgress(
          presigned.uploadUrl,
          file,
          (progress) => update(id, { progress }),
          controller.signal
        );

        // 3. Confirm the object actually exists before we let the key be
        //    attached to a zoop.
        const confirm = await fetch("/api/uploads", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: presigned.key }),
          signal: controller.signal,
        });

        const confirmed = await confirm.json().catch(() => null);
        if (!confirm.ok) {
          throw new Error(confirmed?.error ?? "Upload could not be confirmed");
        }

        update(id, { status: "done", progress: 100, key: presigned.key });
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
        update(id, {
          status: "error",
          error: (error as Error).message || "Upload failed",
        });
      } finally {
        controllers.current.delete(id);
      }
    },
    [update]
  );

  const add = useCallback(
    (files: FileList | File[]) => {
      setNotice(null);
      const incoming = Array.from(files);
      // File is carried next to its Attachment: pairing by array index
      // would desync as soon as one file is rejected.
      const accepted: { item: Attachment; file: File }[] = [];
      const rejected: string[] = [];

      // Read the current length once; the slot budget covers this batch too.
      let budget = MAX_ATTACHMENTS - latest.current.length;

      for (const file of incoming) {
        if (budget <= 0) {
          rejected.push(`${file.name}: only ${MAX_ATTACHMENTS} attachments allowed`);
          continue;
        }

        const check = validateFileUpload({
          fileName: file.name,
          contentType: file.type,
          size: file.size,
        });
        if (!check.ok) {
          rejected.push(`${file.name}: ${check.error}`);
          continue;
        }
        const media = check.media;

        accepted.push({
          file,
          item: {
            id: crypto.randomUUID(),
            name: file.name,
            kind: media.kind,
            previewUrl: URL.createObjectURL(file),
            status: "uploading",
            progress: 0,
          },
        });
        budget -= 1;
      }

      if (rejected.length) setNotice(rejected.join(" · "));
      if (!accepted.length) return;

      setAttachments((prev) => [...prev, ...accepted.map((a) => a.item)]);
      for (const { item, file } of accepted) void upload(item.id, file);
    },
    [upload]
  );

  const remove = useCallback((id: string) => {
    controllers.current.get(id)?.abort();
    controllers.current.delete(id);

    setAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        // Best-effort: reclaim the object so abandoned uploads do not
        // accumulate in the bucket. Failure here is not worth surfacing.
        if (target.key) {
          void fetch(`/api/uploads?key=${encodeURIComponent(target.key)}`, {
            method: "DELETE",
          }).catch(() => {});
        }
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const reset = useCallback(() => {
    for (const controller of controllers.current.values()) controller.abort();
    controllers.current.clear();
    for (const item of latest.current) URL.revokeObjectURL(item.previewUrl);
    setAttachments([]);
    setNotice(null);
  }, []);

  return {
    attachments,
    notice,
    setNotice,
    add,
    remove,
    reset,
    /** Storage keys to send with the zoop. */
    keys: attachments
      .filter((item) => item.status === "done" && item.key)
      .map((item) => item.key as string),
    isUploading: attachments.some((item) => item.status === "uploading"),
    hasError: attachments.some((item) => item.status === "error"),
    isFull: attachments.length >= MAX_ATTACHMENTS,
  };
}
