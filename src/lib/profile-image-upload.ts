const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

function compressImageToDataUrl(file: File, maxDim: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const width = Math.max(1, Math.round(img.width * scale));
      const height = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas not available"));
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const webp = canvas.toDataURL("image/webp", 0.85);
      if (webp.startsWith("data:image/webp")) {
        resolve(webp);
      } else {
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read image file."));
    };
    img.src = objectUrl;
  });
}

/**
 * Uploads a profile avatar or cover image via presigned S3 (/api/uploads).
 * If S3/MinIO is unreachable or CORS-blocked locally, falls back to a
 * compressed data URL so profile customization still works seamlessly.
 */
export async function uploadProfileImage(
  file: File,
  kind: "avatar" | "cover"
): Promise<{ storedValue: string; previewUrl: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error("Please select a JPG, PNG, WebP, or GIF image.");
  }

  if (file.size > 10 * 1024 * 1024) {
    throw new Error("Image must be 10 MB or smaller.");
  }

  try {
    const presignRes = await fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contentType: file.type, contentLength: file.size }),
    });

    if (presignRes.ok) {
      const { key, uploadUrl } = await presignRes.json();
      const putRes = await fetch(uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": file.type },
        body: file,
      });

      if (putRes.ok) {
        const confirmRes = await fetch("/api/uploads", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key }),
        });
        if (confirmRes.ok) {
          const { url } = await confirmRes.json();
          return { storedValue: key, previewUrl: url };
        }
      }
    }
  } catch {
    // Fall back to compressed data URL below when S3/MinIO is unreachable.
  }

  const maxDim = kind === "avatar" ? 512 : 1400;
  const dataUrl = await compressImageToDataUrl(file, maxDim);
  return { storedValue: dataUrl, previewUrl: dataUrl };
}
