"use client";

import { Maximize, Minus, Play, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import SiteImage, { frameStyle } from "@/components/ui/SiteImage/SiteImage";
import type { ProjectShot } from "@/lib/content/schema";
import styles from "./ProjectCard.module.css";

const MAX_ZOOM = 3;
const ZOOM_STEP = 0.5;

export default function ProjectGallery({ shots, projectTitle }: { shots: ProjectShot[]; projectTitle: string }) {
  const [active, setActive] = useState<ProjectShot | null>(null);
  const [zoom, setZoom] = useState(1);
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (active && dialog.current && !dialog.current.open) dialog.current.showModal();
  }, [active]);

  useEffect(() => {
    const element = viewport.current;
    if (element && zoom > 1) {
      element.scrollTo((element.scrollWidth - element.clientWidth) / 2, (element.scrollHeight - element.clientHeight) / 2);
    }
  }, [zoom]);

  return (
    <>
      <ul className={styles.shots}>
        {shots.map((shot, index) => {
          const { caption, note, image, video } = shot;
          const name = caption || image.alt || `${projectTitle} ${video ? "video" : "photo"} ${index + 1}`;
          return (
            <li key={index} className={styles.shot} style={frameStyle(image)}>
              {video || image.src ? (
                <button
                  type="button"
                  className={styles.mediaButton}
                  aria-haspopup="dialog"
                  aria-label={`Open ${name}`}
                  onClick={() => {
                    setZoom(1);
                    setActive(shot);
                  }}
                >
                  <SiteImage image={image} sizes="(max-width: 768px) 100vw, 560px" />
                  <span className={video ? styles.playBadge : styles.openBadge}>
                    {video ? <Play size={22} aria-hidden="true" /> : <Maximize size={17} aria-hidden="true" />}
                  </span>
                </button>
              ) : null}
              {(caption || note) && (
                <div className={styles.caption}>
                  <span className={styles.captionTitle}>{caption}</span>
                  <span className={styles.captionNote}>{note}</span>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {active && (
        <dialog ref={dialog} className={styles.viewer} aria-labelledby={titleId} onClose={() => setActive(null)}>
          <div className={styles.viewerHeader}>
            <div className={styles.viewerCopy}>
              <h3 id={titleId}>{active.caption || projectTitle || (active.video ? "Project video" : "Project photo")}</h3>
              {active.note && <p>{active.note}</p>}
            </div>
            <button type="button" className={styles.viewerButton} aria-label="Close media viewer" onClick={() => dialog.current?.close()}>
              <X size={21} aria-hidden="true" />
            </button>
          </div>
          <div
            ref={viewport}
            className={styles.viewport}
            style={{ "--media-zoom": zoom } as CSSProperties}
            tabIndex={0}
            role="region"
            aria-label="Media viewport"
          >
            {active.video ? (
              <video
                className={styles.viewerMedia}
                src={active.video}
                poster={active.image.src || undefined}
                aria-label={active.caption || projectTitle || "Project video"}
                controls
                playsInline
                preload="metadata"
              />
            ) : (
              // Keep the original image resolution for inspection at higher zoom.
              // eslint-disable-next-line @next/next/no-img-element
              <img className={styles.viewerMedia} src={active.image.src} alt={active.image.alt || active.caption || "Project photo"} />
            )}
          </div>
          <div className={styles.viewerActions} role="group" aria-label="Media zoom">
            <button type="button" className={styles.viewerButton} aria-label="Zoom out" disabled={zoom === 1} onClick={() => setZoom((level) => Math.max(1, level - ZOOM_STEP))}>
              <Minus size={19} aria-hidden="true" />
            </button>
            <button type="button" className={`${styles.viewerButton} ${styles.zoomReset}`} aria-label={`Reset zoom, currently ${Math.round(zoom * 100)} percent`} onClick={() => setZoom(1)}>
              {Math.round(zoom * 100)}%
            </button>
            <button type="button" className={styles.viewerButton} aria-label="Zoom in" disabled={zoom === MAX_ZOOM} onClick={() => setZoom((level) => Math.min(MAX_ZOOM, level + ZOOM_STEP))}>
              <Plus size={19} aria-hidden="true" />
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}
