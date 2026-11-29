"use client";

import "../styles/doc-review.css";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  getDocumentRubric,
  getSampleDraftForRubric,
} from "@/lib/agents/document-rubrics";
import { CvFolderDropzone } from "./CvFolderDropzone";
import {
  deletePlanDocReview,
  loadPlanDocReviews,
  savePlanDocReview,
  type StoredCriterionStatus,
  type StoredDocumentReview,
} from "@/lib/document-review-storage";

export interface DocumentReviewWorkbenchProps {
  planKey: string;
  schemeId: string;
  schemeName: string;
  docKey: string;
  docLabel: string;
  lang: "en" | "id";
  dossier?: unknown;
  statusSlot?: React.ReactNode;
  onReviewed?: (summary: { suggestedStatus: "in_progress" | "ready" }) => void;
}

type InputMode = "upload" | "paste";

/** The draft behind the last review. Kept in memory only (never stored) so Rerun can run it again. */
type ReviewDraft = { mode: "paste"; text: string } | { mode: "upload"; file: File };

const MAX_CLIENT_FILE_BYTES = 4 * 1024 * 1024; // 4 MB
const ACCEPT_ATTR = ".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown";

function countDraftWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getStatusBadge(
  status: StoredCriterionStatus,
  lang: "en" | "id",
): { symbol: string; label: string; className: string } {
  if (status === "met") {
    return {
      symbol: "●",
      label: lang === "id" ? "Terpenuhi" : "Met",
      className: "drw-verdict drw-verdict--met",
    };
  }
  if (status === "partly") {
    return {
      symbol: "◐",
      label: lang === "id" ? "Sebagian" : "Partly",
      className: "drw-verdict drw-verdict--partly",
    };
  }
  return {
    symbol: "○",
    label: lang === "id" ? "Belum ada" : "Missing",
    className: "drw-verdict drw-verdict--missing",
  };
}

export function DocumentReviewWorkbench({
  planKey,
  schemeId,
  docKey,
  docLabel,
  lang,
  statusSlot,
  onReviewed,
}: DocumentReviewWorkbenchProps) {
  const fileInputId = useId();
  const textareaId = useId();
  const reducedMotion = useReducedMotion();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const rubric = useMemo(
    () => getDocumentRubric(schemeId, docKey),
    [schemeId, docKey],
  );

  const [expanded, setExpanded] = useState(false);
  const [inputMode, setInputMode] = useState<InputMode>("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [pastedText, setPastedText] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [review, setReview] = useState<StoredDocumentReview | null>(null);
  const [editingDraft, setEditingDraft] = useState(false);
  const [lastDraft, setLastDraft] = useState<ReviewDraft | null>(null);

  // Load persisted structured review summary on mount or when plan/doc changes
  useEffect(() => {
    const savedMap = loadPlanDocReviews(planKey);
    const saved = savedMap[docKey] ?? null;
    setReview(saved);
    setEditingDraft(false);
    setErrorMsg(null);
  }, [planKey, docKey]);

  const copy = useMemo(
    () =>
      lang === "id"
        ? {
            toggleOpen: "Ulasan Dokumen",
            toggleView: (met: number, total: number) =>
              `Ulasan Dokumen (${met}/${total} terpenuhi)`,
            toggleClose: "Ulasan Dokumen",
            tabUpload: "Unggah berkas",
            tabPaste: "Tempel draf",
            loadSample: "Muat draf contoh",
            dropTitle: "Tarik berkas ke sini atau klik untuk memilih",
            dropHint: "Format .pdf, .docx, .txt, atau .md (maksimal 4 MB)",
            changeFile: "Ganti berkas",
            clearFile: "Hapus",
            pastePlaceholder:
              "Tempel draf esai, rencana riset, CV, atau surat rekomendasi di sini untuk diperiksa terhadap rubrik beasiswa...",
            wordsTarget: (n: number, min: number, max: number) =>
              `${n} kata · Target ${min} hingga ${max} kata`,
            privacyNotice:
              "Data pribadi disensor sebelum diulas. Teks mentah tidak pernah disimpan.",
            runCta: "Jalankan Ulasan Examiner",
            cancelEdit: "Batal",
            loadingMsg: "Examiner sedang membaca drafmu terhadap rubrik beasiswa...",
            modeLive: "AI Langsung",
            modeDeterministic: "Cek rubrik",
            scrubbedChip: "Data pribadi disensor",
            reReview: "Ulas ulang",
            editDraft: "Ubah draf",
            clearReview: "Hapus ulasan",
            criteriaHeading: "Penilaian per kriteria rubrik",
            strengthsHeading: "Yang sudah kuat",
            revisionsHeading: "Perbaikan spesifik",
            fileTooBig:
              "Ukuran berkas melebihi 4 MB. Kompres berkas atau tempel teks langsung.",
            emptyInput:
              "Pilih berkas terlebih dahulu atau tempel minimal 15 kata di tab Tempel draf.",
            networkErr:
              "Gagal menghubungi layanan ulasan dokumen. Silakan coba lagi.",
          }
        : {
            toggleOpen: "Document Review",
            toggleView: (met: number, total: number) =>
              `Document Review (${met}/${total} met)`,
            toggleClose: "Document Review",
            tabUpload: "Upload file",
            tabPaste: "Paste draft",
            loadSample: "Load sample draft",
            dropTitle: "Drop a file here or click to browse",
            dropHint: "Accepts .pdf, .docx, .txt, or .md up to 4 MB",
            changeFile: "Replace file",
            clearFile: "Remove",
            pastePlaceholder:
              "Paste your essay, research plan, CV, or recommendation draft here to check against scholarship criteria...",
            wordsTarget: (n: number, min: number, max: number) =>
              `${n} words · Target ${min} to ${max} words`,
            privacyNotice:
              "Personal details are scrubbed before review. Raw text is never saved.",
            runCta: "Run Examiner Review",
            cancelEdit: "Cancel",
            loadingMsg: "Examiner is reading your draft against the scholarship rubric...",
            modeLive: "Live AI",
            modeDeterministic: "Rubric check",
            scrubbedChip: "Personal details scrubbed",
            reReview: "Re-review",
            editDraft: "Edit draft",
            clearReview: "Clear review",
            criteriaHeading: "Rubric criterion ledger",
            strengthsHeading: "What works",
            revisionsHeading: "Specific edits to make",
            fileTooBig:
              "File exceeds 4 MB. Compress the file or paste the draft text directly.",
            emptyInput:
              "Choose a file first or paste at least 15 words in the Paste draft tab.",
            networkErr:
              "Could not reach the document review service. Please try again.",
          },
    [lang],
  );

  const pastedWords = useMemo(() => countDraftWords(pastedText), [pastedText]);
  const metCount = review
    ? review.criteria.filter((c) => c.status === "met").length
    : 0;
  const totalCriteria = review ? review.criteria.length : rubric.criteria.length;

  function validateAndPickFile(file: File | null) {
    setErrorMsg(null);
    if (!file) {
      setSelectedFile(null);
      return;
    }
    if (file.size > MAX_CLIENT_FILE_BYTES) {
      setSelectedFile(null);
      setErrorMsg(copy.fileTooBig);
      return;
    }
    setSelectedFile(file);
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    validateAndPickFile(f);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setDragActive(false);
    const f = e.dataTransfer.files?.[0] ?? null;
    validateAndPickFile(f);
  }

  function handleLoadSampleDraft() {
    const sample = getSampleDraftForRubric(schemeId, docKey, lang);
    setInputMode("paste");
    setSelectedFile(null);
    setPastedText(sample);
    setErrorMsg(null);
    if (review) {
      setEditingDraft(true);
    }
  }

  function handleRunReview() {
    setErrorMsg(null);

    if (inputMode === "upload" && !selectedFile) {
      setErrorMsg(copy.emptyInput);
      return;
    }
    if (inputMode === "paste" && pastedWords < 15) {
      setErrorMsg(copy.emptyInput);
      return;
    }
    const draft: ReviewDraft =
      inputMode === "upload" && selectedFile
        ? { mode: "upload", file: selectedFile }
        : { mode: "paste", text: pastedText };
    return submitDraft(draft);
  }

  /** Run the review again with the draft behind the last result (no empty editor, no retyping). */
  function handleRerun() {
    setErrorMsg(null);
    if (lastDraft) return submitDraft(lastDraft);
    setEditingDraft(true);
  }

  /** Open the editor with the last draft filled in so it can be changed before the next run. */
  function handleEditDraft() {
    setErrorMsg(null);
    if (lastDraft?.mode === "paste") {
      setInputMode("paste");
      setPastedText(lastDraft.text);
      setSelectedFile(null);
    } else if (lastDraft?.mode === "upload") {
      setInputMode("upload");
      setSelectedFile(lastDraft.file);
    }
    setEditingDraft(true);
  }

  async function submitDraft(draft: ReviewDraft) {
    setLoading(true);
    try {
      let res: Response;
      if (draft.mode === "upload") {
        const form = new FormData();
        form.append("file", draft.file);
        form.append("schemeId", schemeId);
        form.append("docKey", docKey);
        form.append("docLabel", docLabel);
        form.append("lang", lang);
        res = await fetch("/api/document-review", {
          method: "POST",
          body: form,
        });
      } else {
        res = await fetch("/api/document-review", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            schemeId,
            docKey,
            docLabel,
            text: draft.text,
            lang,
          }),
        });
      }

      const data = (await res.json()) as
        | ({ ok: true } & StoredDocumentReview)
        | { ok: false; message?: string; error?: string };

      if (!res.ok || !data.ok) {
        const errText =
          !data.ok && typeof data.message === "string" && data.message.trim()
            ? data.message
            : copy.networkErr;
        setErrorMsg(errText);
        return;
      }

      const stored: StoredDocumentReview = {
        mode: data.mode,
        schemeId: data.schemeId,
        docKey: data.docKey,
        docLabel: data.docLabel,
        fileName: data.fileName,
        scrubbed: data.scrubbed,
        scrubbedPiiCount: data.scrubbedPiiCount,
        wordCount: data.wordCount,
        expectedRange: data.expectedRange,
        criteria: data.criteria,
        strengths: data.strengths,
        revisions: data.revisions,
        summary: data.summary,
        suggestedStatus: data.suggestedStatus,
        reviewedAt: data.reviewedAt,
        disclosure: data.disclosure,
      };

      savePlanDocReview(planKey, docKey, stored);
      setReview(stored);
      setLastDraft(draft);
      setEditingDraft(false);
      setSelectedFile(null);
      setPastedText("");
      onReviewed?.({ suggestedStatus: stored.suggestedStatus });
    } catch {
      setErrorMsg(copy.networkErr);
    } finally {
      setLoading(false);
    }
  }

  function handleClearReview() {
    deletePlanDocReview(planKey, docKey);
    setReview(null);
    setLastDraft(null);
    setEditingDraft(false);
    setSelectedFile(null);
    setPastedText("");
    setErrorMsg(null);
  }

  const showForm = !review || editingDraft;

  return (
    <div
      className="drw-root"
      data-testid={`doc-review-workbench-${docKey}`}
    >
      <div className="drw-bar">
        <span className="drw-rubric-tag">
          {rubric.minWords}{" "}
          {lang === "id" ? "hingga" : "to"} {rubric.maxWords}{" "}
          {lang === "id" ? "kata" : "words"}
        </span>

        <button
          type="button"
          className={`drw-toggle${review ? " drw-toggle--reviewed" : ""}${expanded ? " drw-toggle--open" : ""}`}
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          data-testid={`doc-review-toggle-${docKey}`}
        >
          <span className="drw-toggle__label">
            {review ? copy.toggleView(metCount, totalCriteria) : copy.toggleOpen}
          </span>
          <svg
            className="drw-toggle__chevron"
            width={15}
            height={15}
            viewBox="0 0 20 20"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5.5 7.75 10 12.25 14.5 7.75" />
          </svg>
        </button>
      </div>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key={`doc-review-panel-${docKey}`}
            className="drw-panel"
            data-testid={`doc-review-panel-${docKey}`}
            style={{ transformOrigin: "top right" }}
            initial={
              reducedMotion
                ? { opacity: 1 }
                : { opacity: 0, y: -6, scale: 0.98 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { opacity: 0, y: -4, scale: 0.98 }
            }
            transition={
              reducedMotion
                ? { duration: 0 }
                : { duration: 0.2, ease: [0.22, 1, 0.36, 1] }
            }
          >
          {loading && (
            <div
              className="drw-loading"
              role="status"
              aria-live="polite"
              data-testid={`doc-review-loading-${docKey}`}
            >
              <span className="drw-loading__dot" aria-hidden="true">
                ◐
              </span>
              <span>{copy.loadingMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div
              className="drw-error"
              role="alert"
              data-testid={`doc-review-error-${docKey}`}
            >
              {errorMsg}
            </div>
          )}

          {!loading && showForm && (
            <div className="drw-form">
              <div className="drw-mode-row">
                <div className="drw-mode-pills" role="tablist" aria-label={docLabel}>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === "upload"}
                    className={`drw-mode-pill${inputMode === "upload" ? " drw-mode-pill--active" : ""}`}
                    onClick={() => {
                      setInputMode("upload");
                      setErrorMsg(null);
                    }}
                  >
                    {copy.tabUpload}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={inputMode === "paste"}
                    className={`drw-mode-pill${inputMode === "paste" ? " drw-mode-pill--active" : ""}`}
                    onClick={() => {
                      setInputMode("paste");
                      setErrorMsg(null);
                    }}
                  >
                    {copy.tabPaste}
                  </button>
                </div>

                <button
                  type="button"
                  className="drw-sample-btn"
                  onClick={handleLoadSampleDraft}
                  data-testid={`doc-review-sample-${docKey}`}
                >
                  {copy.loadSample}
                </button>
              </div>

              {inputMode === "upload" ? (
                <div
                  className="drw-folder-drop-wrap"
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDrop}
                >
                  <input
                    ref={fileInputRef}
                    id={fileInputId}
                    type="file"
                    accept={ACCEPT_ATTR}
                    className="drw-file-input"
                    onChange={handleFileChange}
                    tabIndex={-1}
                  />
                  {selectedFile ? (
                    <div
                      className="drw-file-selected-card"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="drw-file-selected__meta">
                        <span className="drw-file-selected__name">
                          {selectedFile.name}
                        </span>
                        <span className="drw-file-selected__size">
                          {formatFileSize(selectedFile.size)}
                        </span>
                      </div>
                      <div className="drw-file-selected__actions">
                        <button
                          type="button"
                          className="drw-quiet-btn"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          {copy.changeFile}
                        </button>
                        <button
                          type="button"
                          className="drw-quiet-btn"
                          onClick={() => {
                            setSelectedFile(null);
                            if (fileInputRef.current) {
                              fileInputRef.current.value = "";
                            }
                          }}
                        >
                          {copy.clearFile}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <CvFolderDropzone
                      dragActive={dragActive}
                      consent={true}
                      lang={lang}
                      titleOverride={copy.dropTitle}
                      subtitleOverride={copy.dropHint}
                      badgeOverride={lang === "id" ? "DOK" : "DOC"}
                      onActivate={() => fileInputRef.current?.click()}
                    />
                  )}
                </div>
              ) : (
                <div className="drw-paste-wrap">
                  <label htmlFor={textareaId} className="drw-sr-only">
                    {docLabel}
                  </label>
                  <textarea
                    id={textareaId}
                    className="drw-textarea"
                    rows={6}
                    value={pastedText}
                    onChange={(e) => {
                      setPastedText(e.target.value);
                      if (errorMsg) setErrorMsg(null);
                    }}
                    placeholder={copy.pastePlaceholder}
                    data-testid={`doc-review-textarea-${docKey}`}
                  />
                  <div className="drw-paste-meta">
                    <span>
                      {copy.wordsTarget(pastedWords, rubric.minWords, rubric.maxWords)}
                    </span>
                  </div>
                </div>
              )}

              <div className="drw-form-footer">
                <div className="drw-form-actions">
                  {review && (
                    <button
                      type="button"
                      className="drw-quiet-btn"
                      onClick={() => {
                        setEditingDraft(false);
                        setErrorMsg(null);
                      }}
                    >
                      {copy.cancelEdit}
                    </button>
                  )}
                  <button
                    type="button"
                    className="drw-submit-btn"
                    disabled={
                      loading ||
                      (inputMode === "upload" ? !selectedFile : pastedWords < 15)
                    }
                    onClick={() => void handleRunReview()}
                    data-testid={`doc-review-submit-${docKey}`}
                  >
                    {copy.runCta}
                  </button>
                </div>
              </div>
            </div>
          )}

          {!loading && review && !editingDraft && (
            <div
              className="drw-result"
              data-testid={`doc-review-result-${docKey}`}
            >
              <div className="drw-result-head">
                <div className="drw-result-chips">
                  <span className="drw-chip drw-chip--disclosure">
                    {review.disclosure}
                  </span>
                  <span className="drw-chip">
                    {review.mode === "live" ? copy.modeLive : copy.modeDeterministic}
                  </span>
                  <span className="drw-chip drw-chip--words">
                    {copy.wordsTarget(
                      review.wordCount,
                      review.expectedRange[0],
                      review.expectedRange[1],
                    )}
                  </span>
                  {review.scrubbed && (
                    <span className="drw-chip">{copy.scrubbedChip}</span>
                  )}
                  {review.fileName && (
                    <span className="drw-chip">{review.fileName}</span>
                  )}
                </div>

                <div className="drw-result-actions">
                  <button
                    type="button"
                    className="drw-quiet-btn"
                    onClick={handleRerun}
                    disabled={loading}
                    data-testid={`doc-review-rerun-${docKey}`}
                  >
                    {copy.reReview}
                  </button>
                  {lastDraft && (
                    <button
                      type="button"
                      className="drw-quiet-btn"
                      onClick={handleEditDraft}
                      disabled={loading}
                      data-testid={`doc-review-edit-${docKey}`}
                    >
                      {copy.editDraft}
                    </button>
                  )}
                  <button
                    type="button"
                    className="drw-quiet-btn drw-quiet-btn--danger"
                    onClick={handleClearReview}
                    data-testid={`doc-review-clear-${docKey}`}
                  >
                    {copy.clearReview}
                  </button>
                </div>
              </div>

              {review.summary && (
                <p className="drw-summary">{review.summary}</p>
              )}

              <div className="drw-criteria-block">
                <h4 className="drw-heading">{copy.criteriaHeading}</h4>
                <ul className="drw-criteria-list">
                  {review.criteria.map((item) => {
                    const badge = getStatusBadge(item.status, lang);
                    return (
                      <li key={item.id} className="drw-criterion-row">
                        <div className="drw-criterion-row__head">
                          <span className="drw-criterion-row__label">
                            {item.label}
                          </span>
                          <span className={badge.className}>
                            <span aria-hidden="true">{badge.symbol}</span>{" "}
                            {badge.label}
                          </span>
                        </div>
                        <p className="drw-criterion-row__note">{item.note}</p>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="drw-notes-grid">
                <div className="drw-notes-col">
                  <h4 className="drw-heading">{copy.strengthsHeading}</h4>
                  <ul className="drw-notes-ul">
                    {review.strengths.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="drw-notes-col">
                  <h4 className="drw-heading">{copy.revisionsHeading}</h4>
                  <ul className="drw-notes-ul">
                    {review.revisions.map((r) => (
                      <li key={r}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default DocumentReviewWorkbench;
