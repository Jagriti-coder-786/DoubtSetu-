import React, { useState, useEffect, useRef } from "react";
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  Clock,
  AlertCircle,
  Trash2,
  Plus,
  Sparkles,
  RefreshCw,
  BookOpen,
  ChevronRight,
  X
} from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Modal } from "../../components/common/Modal.jsx";
import { useAuthStore } from "../../store/authStore.js";
import { documentService } from "../../services/documentService.js";

export function DocumentsPage() {
  const { user } = useAuthStore();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [documentTitle, setDocumentTitle] = useState("");
  const [documentType, setDocumentType] = useState("STUDY_MATERIAL");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [selectedSyllabusDoc, setSelectedSyllabusDoc] = useState(null);
  const [syllabusData, setSyllabusData] = useState(null);
  const [loadingSyllabus, setLoadingSyllabus] = useState(false);
  const [selectedLogsDoc, setSelectedLogsDoc] = useState(null);

  const fileInputRef = useRef(null);

  const maxDocs = user?.planTier === "PRO" ? 25 : 2;

  const fetchDocuments = async () => {
    try {
      const res = await documentService.getDocuments();
      if (res?.data?.documents) {
        setDocuments(res.data.documents);
      }
    } catch (err) {
      console.error("Failed to fetch documents:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, []);

  // Poll for documents currently in processing
  useEffect(() => {
    const hasProcessing = documents.some(
      (d) => !["COMPLETED", "FAILED"].includes(d.processingStatus)
    );

    if (!hasProcessing) return;

    const interval = setInterval(async () => {
      try {
        const res = await documentService.getDocuments();
        if (res?.data?.documents) {
          setDocuments(res.data.documents);
        }
      } catch (err) {
        console.error("Polling error:", err);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [documents]);

  const handleFileDrop = (e) => {
    e.preventDefault();
    setUploadError("");
    const file = e.dataTransfer?.files?.[0];
    validateAndSelectFile(file);
  };

  const handleFileSelect = (e) => {
    setUploadError("");
    const file = e.target.files?.[0];
    validateAndSelectFile(file);
  };

  const validateAndSelectFile = (file) => {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setUploadError("Only standard PDF documents are supported.");
      return;
    }
    const maxSize = user?.planTier === "PRO" ? 50 * 1024 * 1024 : 15 * 1024 * 1024;
    if (file.size > maxSize) {
      setUploadError(`File exceeds maximum allowed size of ${maxSize / (1024 * 1024)} MB.`);
      return;
    }

    setSelectedFile(file);
    if (!documentTitle) {
      setDocumentTitle(file.name.replace(/\.pdf$/i, ""));
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    setUploadError("");
    setUploadProgress(0);

    try {
      await documentService.uploadDocument(
        selectedFile,
        documentTitle,
        documentType,
        (progress) => setUploadProgress(progress)
      );

      setIsUploadModalOpen(false);
      setSelectedFile(null);
      setDocumentTitle("");
      setUploadProgress(0);
      await fetchDocuments();
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || "Failed to upload document.";
      setUploadError(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const handleReprocess = async (docId) => {
    try {
      await documentService.reprocessDocument(docId);
      await fetchDocuments();
    } catch (err) {
      alert("Failed to initiate reprocess: " + (err.response?.data?.detail || err.message));
    }
  };

  const handleDelete = async (docId) => {
    if (!window.confirm("Are you sure you want to delete this document and all its indexed chunks?")) {
      return;
    }
    try {
      await documentService.deleteDocument(docId);
      setDocuments((prev) => prev.filter((d) => d._id !== docId));
    } catch (err) {
      alert("Failed to delete document: " + (err.response?.data?.detail || err.message));
    }
  };

  const handleViewSyllabus = async (doc) => {
    setSelectedSyllabusDoc(doc);
    setLoadingSyllabus(true);
    setSyllabusData(null);
    try {
      const res = await documentService.getDocumentSyllabus(doc._id);
      setSyllabusData(res?.data?.syllabus || null);
    } catch (err) {
      console.error("Failed to load syllabus:", err);
    } finally {
      setLoadingSyllabus(false);
    }
  };

  const renderStatusBadge = (doc) => {
    const status = doc.processingStatus;
    if (status === "COMPLETED") {
      return (
        <Badge variant="good" size="sm" className="gap-1">
          <CheckCircle2 className="h-3 w-3" />
          <span>Search Ready</span>
        </Badge>
      );
    }
    if (status === "FAILED") {
      return (
        <Badge variant="danger" size="sm" className="gap-1">
          <AlertCircle className="h-3 w-3" />
          <span>Failed</span>
        </Badge>
      );
    }
    return (
      <Badge variant="brand" size="sm" className="gap-1.5 animate-pulse">
        <Clock className="h-3 w-3 animate-spin" />
        <span>{status.replace(/_/g, " ")} ({doc.processingProgress || 0}%)</span>
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">My Curriculum Documents</h1>
          <p className="text-xs text-slate-400 mt-1">
            Uploaded syllabi and textbooks grounded into vector search embeddings
          </p>
        </div>

        <Button
          onClick={() => {
            setSelectedFile(null);
            setUploadError("");
            setIsUploadModalOpen(true);
          }}
          className="gap-2 shadow-lg shadow-brand-indigo/25 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          <span>Upload Document</span>
        </Button>
      </div>

      {/* Quota Progress Bar */}
      <Card className="p-4 bg-surface-2/60 border-white/5">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="text-slate-300 font-medium">
            Document Storage: <strong className="text-white">{documents.length}</strong> of {maxDocs} allowed on{" "}
            {user?.planTier || "FREE"} plan
          </span>
          {user?.planTier !== "PRO" && (
            <span className="text-brand-glow hover:underline cursor-pointer">Upgrade to Pro for 25 documents</span>
          )}
        </div>
        <div className="h-2 w-full bg-surface-3 rounded-full overflow-hidden">
          <div
            className="h-full bg-brand-indigo rounded-full transition-all duration-500"
            style={{ width: `${Math.min(100, (documents.length / maxDocs) * 100)}%` }}
          />
        </div>
      </Card>

      {/* Document List */}
      {loading ? (
        <div className="py-12 text-center text-slate-400 text-sm">Loading your documents...</div>
      ) : documents.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-white/10 rounded-2xl p-8 bg-surface-1/30">
          <UploadCloud className="h-12 w-12 text-slate-500 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-200">No documents uploaded yet</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Upload your syllabus or textbook PDF. We will extract its structure and create semantic vector embeddings for Socratic tutoring.
          </p>
          <Button
            onClick={() => setIsUploadModalOpen(true)}
            variant="primary"
            className="mt-4 gap-2 text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Upload Your First PDF</span>
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {documents.map((doc) => (
            <Card key={doc._id} className="p-4 flex flex-col gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-xl bg-brand-indigo/10 text-brand-indigo flex items-center justify-center shrink-0 border border-brand-indigo/20 mt-0.5">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-semibold text-slate-100">{doc.title}</h4>
                    <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-400">
                      <span>{doc.originalFileName}</span>
                      <span>&bull;</span>
                      <span>{(doc.fileSize / (1024 * 1024)).toFixed(1)} MB</span>
                      {doc.totalPages > 0 && (
                        <>
                          <span>&bull;</span>
                          <span>{doc.totalPages} Pages</span>
                        </>
                      )}
                      {doc.totalChunks > 0 && (
                        <>
                          <span>&bull;</span>
                          <span>{doc.totalChunks} Chunks</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 self-end sm:self-center">
                  {renderStatusBadge(doc)}

                  {doc.processingStatus === "COMPLETED" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleViewSyllabus(doc)}
                      className="text-xs gap-1.5 text-slate-300 hover:text-white"
                    >
                      <BookOpen className="h-3.5 w-3.5 text-brand-glow" />
                      <span>Syllabus</span>
                    </Button>
                  )}

                  {doc.processingStatus === "FAILED" && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleReprocess(doc._id)}
                      className="text-xs gap-1.5 text-amber-400 hover:text-amber-300"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      <span>Retry</span>
                    </Button>
                  )}

                  <button
                    onClick={() => setSelectedLogsDoc(doc)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-surface-3 transition-colors text-xs"
                    title="View processing history"
                  >
                    Logs
                  </button>

                  <button
                    onClick={() => handleDelete(doc._id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-surface-3 transition-colors"
                    title="Delete document"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* In-Progress Progress Bar */}
              {!["COMPLETED", "FAILED"].includes(doc.processingStatus) && (
                <div className="space-y-1.5 pt-1">
                  <div className="flex justify-between text-[11px] text-slate-400">
                    <span className="capitalize">{doc.processingStatus.toLowerCase().replace(/_/g, " ")}...</span>
                    <span>{doc.processingProgress || 0}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-surface-3 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-brand-indigo rounded-full transition-all duration-300"
                      style={{ width: `${doc.processingProgress || 10}%` }}
                    />
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => !isUploading && setIsUploadModalOpen(false)}
        title="Upload Curriculum Document"
      >
        <div className="space-y-4">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileSelect}
            accept=".pdf,application/pdf"
            className="hidden"
          />

          <div
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleFileDrop}
            onClick={() => fileInputRef.current?.click()}
            className="border-2 border-dashed border-white/10 hover:border-brand-indigo/50 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-surface-1/50 flex flex-col items-center justify-center group"
          >
            <UploadCloud className="h-10 w-10 text-brand-indigo group-hover:scale-110 transition-transform mb-3" />
            <p className="text-sm font-semibold text-slate-200">
              {selectedFile ? selectedFile.name : "Drag and drop your syllabus or textbook PDF here"}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {selectedFile
                ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • Ready to ingest`
                : `Supports standard PDFs up to ${user?.planTier === "PRO" ? "50 MB" : "15 MB"}`}
            </p>
          </div>

          {selectedFile && (
            <div className="space-y-3">
              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">Document Title</label>
                <input
                  type="text"
                  value={documentTitle}
                  onChange={(e) => setDocumentTitle(e.target.value)}
                  className="w-full bg-surface-3 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-brand-indigo"
                  placeholder="Enter a descriptive title..."
                />
              </div>

              <div>
                <label className="text-xs font-medium text-slate-300 block mb-1">Document Category</label>
                <select
                  value={documentType}
                  onChange={(e) => setDocumentType(e.target.value)}
                  className="w-full bg-surface-3 border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-indigo"
                >
                  <option value="SYLLABUS">Syllabus / Curriculum Outline</option>
                  <option value="STUDY_MATERIAL">Study Material / Textbook</option>
                  <option value="QUESTION_BANK">Question Bank / Practice Problems</option>
                  <option value="OTHER">Other Academic Reference</option>
                </select>
              </div>
            </div>
          )}

          {uploadError && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{uploadError}</span>
            </div>
          )}

          {isUploading && (
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs text-slate-400">
                <span>Uploading file...</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="h-2 w-full bg-surface-3 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-indigo transition-all duration-200"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <div className="p-3 rounded-xl bg-brand-indigo/10 border border-brand-indigo/20 flex items-start gap-2.5 text-xs text-brand-glow">
            <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Your document will be semantically partitioned, parsed into topics, and indexed into MongoDB Atlas Vector Search using Google gemini-embedding-001.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/5">
            <Button
              variant="ghost"
              disabled={isUploading}
              onClick={() => setIsUploadModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              disabled={!selectedFile || isUploading}
              onClick={handleUpload}
            >
              {isUploading ? "Uploading..." : "Begin Ingestion"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Syllabus Viewer Modal */}
      <Modal
        isOpen={Boolean(selectedSyllabusDoc)}
        onClose={() => setSelectedSyllabusDoc(null)}
        title={`Extracted Syllabus: ${selectedSyllabusDoc?.title || ""}`}
      >
        <div className="space-y-4 max-h-[70vh] overflow-y-auto pr-1">
          {loadingSyllabus ? (
            <div className="py-8 text-center text-slate-400 text-sm">Extracting syllabus hierarchy...</div>
          ) : !syllabusData || !syllabusData.units || syllabusData.units.length === 0 ? (
            <div className="py-8 text-center text-slate-400 text-sm">
              No structured syllabus taxonomy found for this document.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-400 border-b border-white/5 pb-2">
                <span>Subject: <strong className="text-white">{syllabusData.subject || "General"}</strong></span>
                <span>Confidence: <strong className="text-brand-glow">{Math.round((syllabusData.confidenceScore || 0.85) * 100)}%</strong></span>
              </div>

              {syllabusData.units.map((unit, uIdx) => (
                <div key={uIdx} className="p-3 rounded-xl bg-surface-2 border border-white/5 space-y-2">
                  <h5 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span className="text-brand-indigo">Unit {unit.unitNumber}:</span> {unit.unitTitle}
                  </h5>

                  {unit.chapters && unit.chapters.length > 0 && (
                    <div className="pl-3 border-l-2 border-brand-indigo/30 space-y-2 text-xs">
                      {unit.chapters.map((ch, chIdx) => (
                        <div key={chIdx} className="space-y-1">
                          <p className="font-semibold text-slate-200">{ch.chapterTitle}</p>
                          {ch.topics && ch.topics.length > 0 && (
                            <ul className="list-disc list-inside text-slate-400 pl-2 space-y-0.5">
                              {ch.topics.map((top, tIdx) => (
                                <li key={tIdx}>{top}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-white/5">
            <Button variant="ghost" onClick={() => setSelectedSyllabusDoc(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Processing Logs Modal */}
      <Modal
        isOpen={Boolean(selectedLogsDoc)}
        onClose={() => setSelectedLogsDoc(null)}
        title={`Ingestion Logs: ${selectedLogsDoc?.title || ""}`}
      >
        <div className="space-y-3 max-h-[60vh] overflow-y-auto">
          {(!selectedLogsDoc?.processingLogs || selectedLogsDoc.processingLogs.length === 0) ? (
            <p className="text-xs text-slate-400">No log entries available.</p>
          ) : (
            selectedLogsDoc.processingLogs.map((log, idx) => (
              <div key={idx} className="p-2.5 rounded-lg bg-surface-2/80 border border-white/5 text-xs space-y-0.5">
                <div className="flex justify-between items-center text-[10px] text-slate-500">
                  <span className="font-semibold text-brand-glow">{log.stage}</span>
                  <span>{new Date(log.timestamp).toLocaleTimeString()}</span>
                </div>
                <p className="text-slate-300">{log.message}</p>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
