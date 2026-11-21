import React, { useState } from "react";
import { UploadCloud, FileText, CheckCircle2, Clock, AlertCircle, Trash2, Plus, Sparkles } from "lucide-react";
import { Card, CardHeader, CardTitle, CardDescription } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Modal } from "../../components/common/Modal.jsx";
import { useAuthStore } from "../../store/authStore.js";

export function DocumentsPage() {
  const { user } = useAuthStore();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  const maxDocs = user?.planTier === "PRO" ? 25 : 2;
  const currentDocsCount = 1;

  const sampleDocs = [
    {
      id: "doc_1",
      title: "NCERT Class 12 Physics Chapter 1-3",
      fileName: "physics_class12_part1.pdf",
      fileSize: "14.2 MB",
      totalPages: 48,
      status: "COMPLETED",
      uploadedAt: "Yesterday"
    }
  ];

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
          onClick={() => setIsUploadModalOpen(true)}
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
            Document Storage: <strong className="text-white">{currentDocsCount}</strong> of {maxDocs} allowed on {user?.planTier || "FREE"} plan
          </span>
          {user?.planTier !== "PRO" && (
            <span className="text-brand-glow hover:underline cursor-pointer">Upgrade to Pro for 25 documents</span>
          )}
        </div>
        <div className="h-2 w-full bg-surface-3 rounded-full overflow-hidden">
          <div
            className="h-full bg-brand-indigo rounded-full"
            style={{ width: `${(currentDocsCount / maxDocs) * 100}%` }}
          />
        </div>
      </Card>

      {/* Document Data Table / List */}
      <div className="space-y-3">
        {sampleDocs.map((doc) => (
          <Card key={doc.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 gap-4">
            <div className="flex items-start gap-3">
              <div className="h-10 w-10 rounded-xl bg-brand-indigo/10 text-brand-indigo flex items-center justify-center shrink-0 border border-brand-indigo/20 mt-0.5">
                <FileText className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-sm font-semibold text-slate-100">{doc.title}</h4>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                  <span>{doc.fileName}</span>
                  <span>&bull;</span>
                  <span>{doc.fileSize}</span>
                  <span>&bull;</span>
                  <span>{doc.totalPages} Pages</span>
                  <span>&bull;</span>
                  <span>Uploaded {doc.uploadedAt}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-center">
              <Badge variant="good" size="sm" className="gap-1">
                <CheckCircle2 className="h-3 w-3" />
                <span>Search Ready</span>
              </Badge>
              <button
                className="p-2 rounded-lg text-slate-400 hover:text-red-400 hover:bg-surface-3 transition-colors"
                title="Delete document"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </Card>
        ))}
      </div>

      {/* Upload Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        title="Upload Curriculum Document"
      >
        <div className="space-y-4">
          <div className="border-2 border-dashed border-white/10 hover:border-brand-indigo/50 rounded-2xl p-8 text-center cursor-pointer transition-colors bg-surface-1/50 flex flex-col items-center justify-center">
            <UploadCloud className="h-10 w-10 text-brand-indigo mb-3" />
            <p className="text-sm font-semibold text-slate-200">
              Drag and drop your syllabus or textbook PDF here
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Supports standard PDFs up to {user?.planTier === "PRO" ? "50 MB" : "15 MB"}
            </p>
          </div>

          <div className="p-3 rounded-xl bg-brand-indigo/10 border border-brand-indigo/20 flex items-start gap-2.5 text-xs text-brand-glow">
            <Sparkles className="h-4 w-4 shrink-0 mt-0.5" />
            <p>
              Your document will be semantically partitioned, parsed into topics, and indexed into MongoDB Atlas Vector Search using Google gemini-embedding-001.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/5">
            <Button variant="ghost" onClick={() => setIsUploadModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!selectedFile}>
              Begin Ingestion
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
