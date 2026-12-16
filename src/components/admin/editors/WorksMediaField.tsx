"use client";

import { LoaderCircle, Trash2, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useAdminDialog } from "@/components/admin/AdminDialog/AdminDialog";
import ImageField from "@/components/admin/ImageField/ImageField";
import { uploadMedia } from "@/components/admin/uploadMedia";
import type { ProjectShot } from "@/lib/content/schema";
import styles from "@/components/admin/ImageField/ImageField.module.css";

export default function WorksMediaField({ shot, onChange }: { shot: ProjectShot; onChange: (shot: ProjectShot) => void }) {
  const ask = useAdminDialog();
  const input = useRef<HTMLInputElement>(null);
  const statusId = useId();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  return (
    <>
      <ImageField
        folder="works"
        label={shot.video ? "Poster image" : "Photo"}
        value={shot.image}
        onChange={(image) => onChange({ ...shot, image })}
        defaultAspect="16/10"
        allowAspect
      />
      <div className={styles.field}>
        <div className={styles.header}>
          <span className={styles.label}>Video</span>
          <div className={styles.actions}>
            <input
              ref={input}
              type="file"
              accept=".mp4,video/mp4"
              className={styles.fileInput}
              aria-hidden="true"
              onChange={async (event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                setError("");
                setUploading(true);
                try {
                  const { src } = await uploadMedia(file, "works", "video");
                  onChange({ ...shot, video: src });
                } catch (error) {
                  setError(error instanceof Error ? error.message : "The upload failed. Try again.");
                } finally {
                  setUploading(false);
                  if (input.current) input.current.value = "";
                }
              }}
            />
            <button type="button" className={styles.button} onClick={() => input.current?.click()} disabled={uploading} aria-describedby={statusId}>
              {uploading ? <LoaderCircle className={styles.spin} size={15} aria-hidden="true" /> : <Upload size={15} aria-hidden="true" />}
              {uploading ? "Uploading video…" : shot.video ? "Replace video" : "Upload video"}
            </button>
            {shot.video && (
              <button
                type="button"
                className={`${styles.button} ${styles.danger}`}
                disabled={uploading}
                onClick={async () => {
                  if (await ask({
                    kind: "remove",
                    title: "Remove this video?",
                    description: "Save your changes to remove this video from the Works page.",
                    confirmLabel: "Remove video",
                  })) onChange({ ...shot, video: undefined });
                }}
              >
                <Trash2 size={15} aria-hidden="true" />
                Remove video
              </button>
            )}
          </div>
        </div>
        <p id={statusId} className={styles.hint}>MP4 up to 50 MB. The photo above can be used as the video poster.</p>
        <p className={styles.error} role="alert">{error}</p>
        {shot.video && <video className={styles.videoPreview} src={shot.video} poster={shot.image.src || undefined} controls playsInline preload="metadata" aria-label="Video preview" />}
      </div>
    </>
  );
}
