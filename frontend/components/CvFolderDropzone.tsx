"use client";

import React, { useEffect, useId, useState } from "react";
import "@/styles/cv-folder-dropzone.css";

export type CvFileFormat = "PDF" | "DOCX" | "IMG" | "TXT";

export interface UploadedCvMeta {
  name: string;
  size: number;
  type: string;
  objectUrl: string | null;
}

export interface CvFolderDropzoneProps {
  dragActive: boolean;
  consent: boolean;
  lang: "en" | "id";
  onActivate: () => void;
  titleOverride?: string;
  subtitleOverride?: string;
  badgeOverride?: string;
}

export interface CvFilePreviewCardProps {
  file: UploadedCvMeta | null;
  extractedText: string;
  wordCount: number;
  status: "analyzing" | "ready";
  lang: "en" | "id";
  onRequestDelete?: () => void;
  defaultOpen?: boolean;
  showWordCountTestId?: boolean;
}

export function detectCvFormat(file: UploadedCvMeta | null): CvFileFormat {
  if (!file) return "TXT";
  const mime = (file.type || "").toLowerCase();
  const name = (file.name || "").toLowerCase();
  if (mime === "application/pdf" || name.endsWith(".pdf")) return "PDF";
  if (
    mime.includes("wordprocessingml") ||
    mime === "application/msword" ||
    name.endsWith(".docx") ||
    name.endsWith(".doc")
  ) {
    return "DOCX";
  }
  if (
    mime.startsWith("image/") ||
    /\.(?:png|jpe?g|webp|gif|bmp)$/i.test(name)
  ) {
    return "IMG";
  }
  return "TXT";
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) {
    return kb < 10 ? `${kb.toFixed(1)} KB` : `${Math.round(kb)} KB`;
  }
  return `${(kb / 1024).toFixed(1)} MB`;
}

export function CvFolderDropzone({
  dragActive,
  consent,
  lang,
  onActivate,
  titleOverride,
  subtitleOverride,
  badgeOverride,
}: CvFolderDropzoneProps) {
  const rawId = useId();
  const clipId = `pc-cv-folder-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const isId = lang === "id";

  const title =
    titleOverride ?? (isId ? "Taruh CV kamu di sini" : "Drop your CV here");
  const subtitle =
    subtitleOverride ??
    (isId
      ? "PDF, DOCX, gambar, atau TXT · Tetap di browser kamu"
      : "PDF, DOCX, image, or TXT · Stays in your browser");
  const badgeText = badgeOverride ?? "CV";

  return (
    <div
      role="button"
      tabIndex={consent ? 0 : -1}
      aria-disabled={!consent}
      aria-label={title}
      className={`pc-cv-folder-dropzone${
        dragActive ? " pc-cv-folder-dropzone--active" : ""
      }${!consent ? " pc-cv-folder-dropzone--disabled" : ""}`}
      onClick={onActivate}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onActivate();
        }
      }}
      data-testid="cv-folder-dropzone-trigger"
    >
      <svg
        width="0"
        height="0"
        className="pc-cv-folder__clip-defs"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <clipPath id={clipId} clipPathUnits="objectBoundingBox">
            <path d="M 0,0.14 Q 0,0 0.085,0 L 0.355,0 C 0.435,0 0.45,0.205 0.54,0.205 L 0.915,0.205 Q 1,0.205 1,0.345 L 1,0.86 Q 1,1 0.915,1 L 0.085,1 Q 0,1 0,0.86 Z" />
          </clipPath>
        </defs>
      </svg>

      <div className="pc-cv-folder__stage" aria-hidden="true">
        {/* Layer 1: Warm Theme-Synced Back Folder Plate */}
        <div className="pc-cv-folder__back" />

        {/* Layer 2: 3 Fanned Overseas CV Format Cards (PDF, DOCX, IMG) */}
        <div className="pc-cv-folder__stack">
          {/* Card 1 (Far Left): PDF */}
          <div className="pc-cv-folder__doc pc-cv-folder__doc--far-left">
            <span className="pc-cv-folder__doc-pill pc-cv-folder__doc-pill--pdf">
              PDF
            </span>
            <div className="pc-cv-folder__doc-lines">
              <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--dark pc-cv-folder__doc-line--mid" />
              <span className="pc-cv-folder__doc-line" />
              <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--mid" />
              <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--short" />
            </div>
          </div>

          {/* Card 2 (Center-Left): DOCX */}
          <div className="pc-cv-folder__doc pc-cv-folder__doc--mid-left">
            <span className="pc-cv-folder__doc-pill pc-cv-folder__doc-pill--docx">
              DOCX
            </span>
            <div className="pc-cv-folder__doc-header">
              <span className="pc-cv-folder__doc-avatar" />
              <div className="pc-cv-folder__doc-head-lines">
                <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--dark" />
                <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--short" />
              </div>
            </div>
            <div className="pc-cv-folder__doc-lines">
              <span className="pc-cv-folder__doc-line" />
              <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--mid" />
              <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--short" />
            </div>
          </div>

          {/* Card 3 (Center-Right): IMG */}
          <div className="pc-cv-folder__doc pc-cv-folder__doc--mid-right">
            <span className="pc-cv-folder__doc-pill pc-cv-folder__doc-pill--img">
              IMG
            </span>
            <div className="pc-cv-folder__doc-frame">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <rect x="3" y="4" width="18" height="16" rx="3" />
                <circle cx="8.5" cy="9.5" r="1.5" />
                <path d="m21 16-5-5-6 6" />
                <path d="m14 14-2-2-5 5" />
              </svg>
            </div>
          </div>

          {/* Card 4 (Far Right): TXT */}
          <div className="pc-cv-folder__doc pc-cv-folder__doc--far-right">
            <span className="pc-cv-folder__doc-pill pc-cv-folder__doc-pill--txt">
              TXT
            </span>
            <div className="pc-cv-folder__doc-lines">
              <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--dark" />
              <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--mid" />
              <span className="pc-cv-folder__doc-line" />
              <span className="pc-cv-folder__doc-line pc-cv-folder__doc-line--short" />
            </div>
          </div>
        </div>

        {/* Layer 3: Translucent Frosted Curved-Tab Front Pocket */}
        <div
          className="pc-cv-folder__front"
          style={{
            clipPath: `url(#${clipId})`,
            WebkitClipPath: `url(#${clipId})`,
          }}
        >
          <svg
            className="pc-cv-folder__front-rim"
            viewBox="0 0 216 106"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M 1,15 Q 1,1 18,1 L 77,1 C 94,1 97,22 117,22 L 198,22 Q 215,22 215,37 L 215,91 Q 215,105 198,105 L 18,105 Q 1,105 1,91 Z"
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity="0.38"
              strokeWidth="1.5"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          <div className="pc-cv-folder__tab">
            <span className="pc-cv-folder__tab-badge">{badgeText}</span>
          </div>

          <div className="pc-cv-folder__pocket-footer">
            <span className="pc-cv-folder__pocket-kicker">PDF · DOCX · IMG · TXT</span>
            <span className="pc-cv-folder__upload-dot">
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 19V5" />
                <path d="m6 11 6-6 6 6" />
              </svg>
            </span>
          </div>
        </div>
      </div>

      {/* Layer 4: Soft Floor Shadow */}
      <div className="pc-cv-folder__shadow" aria-hidden="true" />

      <div className="pc-cv-folder__copy">
        <strong className="pc-cv-folder__title">{title}</strong>
        <span className="pc-cv-folder__sub">{subtitle}</span>
      </div>
    </div>
  );
}

export function CvFilePreviewCard({
  file,
  wordCount,
  status,
  lang,
  onRequestDelete,
  defaultOpen = true,
  showWordCountTestId = false,
}: CvFilePreviewCardProps) {
  const isId = lang === "id";
  const format = detectCvFormat(file);
  const formatKey = format.toLowerCase();
  const [previewOpen, setPreviewOpen] = useState<boolean>(defaultOpen);
  const [imgLoadError, setImgLoadError] = useState<boolean>(false);

  useEffect(() => {
    setImgLoadError(false);
  }, [file?.objectUrl]);

  const fileName =
    file?.name || (isId ? "CV tersimpan" : "Loaded CV");
  const sizeLabel = file ? formatFileSize(file.size) : "";
  const isAnalyzing = status === "analyzing";

  const statusText = isAnalyzing
    ? isId
      ? "Menganalisis..."
      : "Analyzing..."
    : wordCount > 0
      ? isId
        ? `Siap · ${wordCount} kata`
        : `Ready · ${wordCount} words`
      : isId
        ? "CV siap"
        : "CV ready";

  const hasImagePreview =
    format === "IMG" && Boolean(file?.objectUrl) && !imgLoadError;
  const hasPdfPreview = format === "PDF" && Boolean(file?.objectUrl);
  const showDocCard =
    !isAnalyzing &&
    ((format === "DOCX" || format === "TXT") ||
      (!hasImagePreview && !hasPdfPreview));
  const hasPreviewContent =
    isAnalyzing || hasImagePreview || hasPdfPreview || showDocCard;

  const toggleLabel = previewOpen
    ? isId
      ? "Tutup"
      : "Hide"
    : isId
      ? "Pratinjau"
      : "Preview";

  const changeFileLabel = isId ? "Ganti file" : "Change file";
  const docReadyNote = isId
    ? "Dokumen terbaca lokal di browser · siap diperiksa"
    : "Document read locally in your browser · ready to check";

  return (
    <div
      className={`pc-cv-preview-card${
        isAnalyzing ? " pc-cv-preview-card--analyzing" : ""
      }`}
      data-testid="cv-file-preview-card"
    >
      <div className="pc-cv-file-row">
        <div className="pc-cv-file-row__main">
          <span
            className={`pc-cv-file-row__badge pc-cv-file-row__badge--${formatKey}`}
            aria-label={format}
          >
            {format}
          </span>

          <div className="pc-cv-file-row__meta">
            <span className="pc-cv-file-row__name" title={fileName}>
              {fileName}
            </span>
            <span className="pc-cv-file-row__sub">
              <span
                className={`pc-cv-file-row__status-dot ${
                  isAnalyzing
                    ? "pc-cv-file-row__status-dot--analyzing"
                    : "pc-cv-file-row__status-dot--ready"
                }`}
                aria-hidden="true"
              />
              {sizeLabel && <span>{sizeLabel}</span>}
              {sizeLabel && <span aria-hidden="true">·</span>}
              <span
                data-testid={
                  showWordCountTestId ? "cv-word-count-status" : undefined
                }
              >
                {statusText}
              </span>
            </span>
          </div>
        </div>

        <div className="pc-cv-file-row__actions">
          {hasPreviewContent && (
            <button
              type="button"
              className="pc-cv-file-row__toggle"
              aria-expanded={previewOpen}
              onClick={() => setPreviewOpen((prev) => !prev)}
              data-testid="cv-preview-toggle"
            >
              <span>{toggleLabel}</span>
              <svg
                width="12"
                height="12"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                style={{
                  transform: previewOpen ? "rotate(180deg)" : "rotate(0deg)",
                  transition: "transform 180ms ease",
                }}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          )}

          {onRequestDelete && (
            <button
              type="button"
              className="pc-cv-file-row__remove"
              onClick={onRequestDelete}
              aria-label={changeFileLabel}
              title={changeFileLabel}
              data-testid="delete-cv-button"
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {hasPreviewContent && previewOpen && (
        <div className="pc-cv-preview-body" data-testid="cv-live-preview-box">
          <div className="pc-cv-preview-body__inner">
            {hasPdfPreview && file?.objectUrl ? (
              <div className="pc-cv-preview__pdf-wrap">
                <iframe
                  src={`${file.objectUrl}#toolbar=0&navpanes=0&view=FitH`}
                  title={isId ? "Pratinjau PDF CV" : "CV PDF preview"}
                  className="pc-cv-preview__pdf-frame"
                />
              </div>
            ) : hasImagePreview && file?.objectUrl ? (
              <div className="pc-cv-preview__img-wrap">
                <img
                  src={file.objectUrl}
                  alt={
                    isId ? "Pratinjau CV yang diunggah" : "Uploaded CV preview"
                  }
                  className="pc-cv-preview__img"
                  onError={() => setImgLoadError(true)}
                />
              </div>
            ) : isAnalyzing ? (
              <div className="pc-cv-preview__sheet" aria-busy="true">
                <div className="pc-cv-preview__skeleton" aria-hidden="true">
                  <span className="pc-cv-preview__skeleton-bar pc-cv-preview__skeleton-bar--wide" />
                  <span className="pc-cv-preview__skeleton-bar pc-cv-preview__skeleton-bar--mid" />
                  <span className="pc-cv-preview__skeleton-bar pc-cv-preview__skeleton-bar--wide" />
                  <span className="pc-cv-preview__skeleton-bar pc-cv-preview__skeleton-bar--short" />
                </div>
                <p className="pc-cv-preview__sheet-hint">
                  {isId
                    ? "Menyiapkan pratinjau CV secara lokal..."
                    : "Preparing local CV preview..."}
                </p>
              </div>
            ) : (
              <div className="pc-cv-preview__doc-card" data-testid="cv-doc-mini-card">
                <div className="pc-cv-preview__doc-icon" aria-hidden="true">
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <path d="M14 2v6h6" />
                    <path d="M8 13h8" />
                    <path d="M8 17h5" />
                  </svg>
                </div>
                <div className="pc-cv-preview__doc-info">
                  <div className="pc-cv-preview__doc-title-row">
                    <span className="pc-cv-preview__doc-name">{fileName}</span>
                    {sizeLabel && (
                      <span className="pc-cv-preview__doc-size">{sizeLabel}</span>
                    )}
                  </div>
                  <p className="pc-cv-preview__doc-status">{docReadyNote}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
