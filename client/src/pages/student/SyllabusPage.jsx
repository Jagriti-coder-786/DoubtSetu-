import React, { useState, useEffect } from "react";
import { FolderTree, BookOpen, Layers, CheckCircle2, ChevronRight, FileText } from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { documentService } from "../../services/documentService.js";

export function SyllabusPage() {
  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState(null);
  const [selectedSyllabus, setSelectedSyllabus] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await documentService.getDocuments();
        const docs = res?.data?.documents || [];
        setDocuments(docs);
        const firstCompleted = docs.find((d) => d.processingStatus === "COMPLETED" && d.extractedSyllabus?.units?.length > 0);
        if (firstCompleted) {
          setSelectedDocId(firstCompleted._id);
          setSelectedSyllabus(firstCompleted.extractedSyllabus);
        }
      } catch (err) {
        console.error("Failed to load documents for syllabus:", err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSelectDoc = async (doc) => {
    setSelectedDocId(doc._id);
    if (doc.extractedSyllabus?.units) {
      setSelectedSyllabus(doc.extractedSyllabus);
    } else {
      try {
        const res = await documentService.getDocumentSyllabus(doc._id);
        setSelectedSyllabus(res?.data?.syllabus || null);
      } catch (err) {
        console.error("Failed to load syllabus:", err);
      }
    }
  };

  const completedDocs = documents.filter((d) => d.processingStatus === "COMPLETED");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Syllabus Explorer</h1>
        <p className="text-xs text-slate-400 mt-1">
          Hierarchical curriculum tree extracted from your uploaded documents via Gemini AI
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-center text-slate-400 text-sm">Loading curriculum tree...</div>
      ) : completedDocs.length === 0 ? (
        <Card className="p-8 text-center bg-surface-1/40 border-dashed border-white/10">
          <FolderTree className="h-10 w-10 text-slate-500 mx-auto mb-3" />
          <h3 className="text-sm font-semibold text-slate-200">No syllabus ingested yet</h3>
          <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
            Upload your course syllabus or textbook in the Documents section to generate an interactive hierarchy.
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Document Picker Sidebar */}
          <div className="lg:col-span-1 space-y-2">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 px-1 mb-2">
              Curriculum Sources
            </h3>
            {completedDocs.map((doc) => (
              <button
                key={doc._id}
                onClick={() => handleSelectDoc(doc)}
                className={`w-full text-left p-3 rounded-xl border transition-colors flex items-center justify-between text-xs ${
                  selectedDocId === doc._id
                    ? "bg-brand-indigo/15 border-brand-indigo/40 text-white shadow-sm"
                    : "bg-surface-2/60 border-white/5 text-slate-300 hover:bg-surface-2"
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <FileText className="h-4 w-4 shrink-0 text-brand-indigo" />
                  <span className="truncate font-medium">{doc.title}</span>
                </div>
                <ChevronRight className="h-3.5 w-3.5 text-slate-500 shrink-0" />
              </button>
            ))}
          </div>

          {/* Syllabus Tree Content */}
          <div className="lg:col-span-3">
            <Card className="p-6 space-y-6">
              <div className="flex items-center gap-3 pb-4 border-b border-white/5">
                <div className="h-10 w-10 rounded-xl bg-brand-indigo/10 border border-brand-indigo/20 text-brand-indigo flex items-center justify-center">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">
                    {selectedSyllabus?.subject || documents.find((d) => d._id === selectedDocId)?.title || "Subject Curriculum"}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {selectedSyllabus?.units?.length || 0} Units &bull; Confidence:{" "}
                    {Math.round((selectedSyllabus?.confidenceScore || 0.85) * 100)}%
                  </p>
                </div>
              </div>

              {!selectedSyllabus || !selectedSyllabus.units || selectedSyllabus.units.length === 0 ? (
                <p className="text-xs text-slate-400 py-4">No unit hierarchy found for this document.</p>
              ) : (
                <div className="space-y-6">
                  {selectedSyllabus.units.map((unit, uIdx) => (
                    <div key={uIdx} className="space-y-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-2">
                        <Layers className="h-3.5 w-3.5 text-brand-indigo" />
                        <span>Unit {unit.unitNumber}: {unit.unitTitle}</span>
                      </h4>

                      <div className="pl-4 border-l-2 border-brand-indigo/30 space-y-3">
                        {unit.chapters?.map((ch, cIdx) => (
                          <div key={cIdx} className="p-3.5 rounded-xl bg-surface-2/70 border border-white/5 space-y-2">
                            <div className="flex items-center justify-between">
                              <h5 className="text-xs font-semibold text-slate-100">{ch.chapterTitle}</h5>
                              <Badge variant="good" size="sm">Active</Badge>
                            </div>
                            {ch.topics && ch.topics.length > 0 && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-xs">
                                {ch.topics.map((topic, tIdx) => (
                                  <div
                                    key={tIdx}
                                    className="p-2 rounded-lg bg-surface-3/60 border border-white/5 text-slate-300 flex items-center gap-2"
                                  >
                                    <div className="h-1.5 w-1.5 rounded-full bg-brand-glow" />
                                    <span className="truncate">{topic}</span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
