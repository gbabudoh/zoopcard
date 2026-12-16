"use client";

import { useRef, useState } from "react";
import { ImagePlus, Video, Trash2, UploadCloud } from "lucide-react";

function isVideoUrl(url: string): boolean {
  return /\.(mp4|webm|mov|m4v|ogg)(\?|$)/i.test(url) || url.includes("/video/");
}

export default function AdMediaUploader({
  mediaUrl,
  onChange,
}: {
  mediaUrl: string;
  onChange: (url: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadedKey, setUploadedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setUploading(true);

    try {
      const presignRes = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contentType: file.type,
          contentLength: file.size,
          fileName: file.name,
          copyrightConfirmed: true,
        }),
      });
      const presignData = await presignRes.json();
      if (!presignRes.ok) {
        throw new Error(presignData.error || "Failed to initialize upload");
      }

      const putRes = await fetch(presignData.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });
      if (!putRes.ok) {
        throw new Error("Failed to upload file to storage");
      }

      const confirmRes = await fetch("/api/uploads", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: presignData.key }),
      });
      const confirmData = await confirmRes.json();
      if (!confirmRes.ok) {
        throw new Error(confirmData.error || "Failed to verify uploaded media");
      }

      setUploadedKey(confirmData.key);
      onChange(confirmData.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  async function handleRemove() {
    if (uploadedKey) {
      fetch(`/api/uploads?key=${encodeURIComponent(uploadedKey)}`, {
        method: "DELETE",
      }).catch(() => {});
      setUploadedKey(null);
    }
    onChange("");
  }

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-muted">
        Ad Media (Optional: Image or Video with your text)
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/*,video/*"
          onChange={handleFileSelect}
          className="hidden"
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-subtle border border-border text-xs font-semibold text-text-primary hover:border-accent disabled:opacity-50"
        >
          <UploadCloud className="w-4 h-4 text-accent" />
          {uploading ? "Uploading..." : "Upload Image / Video"}
        </button>

        <input
          type="url"
          placeholder="Or paste Image / Video URL (https://...)"
          value={mediaUrl}
          onChange={(e) => {
            setUploadedKey(null);
            onChange(e.target.value);
          }}
          className="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-subtle border border-border text-xs text-text-primary"
        />

        {mediaUrl && (
          <button
            type="button"
            onClick={handleRemove}
            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-red-500/10 border border-red-500/20 text-xs font-semibold text-red-500"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Remove
          </button>
        )}
      </div>

      {error && (
        <p className="text-xs text-red-500">{error}</p>
      )}

      {mediaUrl && (
        <div className="rounded-xl border border-border bg-subtle p-2 max-w-sm">
          <div className="flex items-center gap-1.5 text-[11px] text-muted mb-1.5">
            {isVideoUrl(mediaUrl) ? (
              <>
                <Video className="w-3.5 h-3.5 text-accent" /> Video Creative Preview
              </>
            ) : (
              <>
                <ImagePlus className="w-3.5 h-3.5 text-accent" /> Image Creative Preview
              </>
            )}
          </div>
          {isVideoUrl(mediaUrl) ? (
            <video
              src={mediaUrl}
              controls
              playsInline
              muted
              className="w-full max-h-48 rounded-lg object-cover bg-black"
            />
          ) : (
            <img
              src={mediaUrl}
              alt="Ad creative preview"
              width={640}
              height={360}
              className="w-full max-h-48 rounded-lg object-cover"
            />
          )}
        </div>
      )}
    </div>
  );
}
