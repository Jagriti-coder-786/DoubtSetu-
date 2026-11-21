import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Send,
  BookOpen,
  Compass,
  Lightbulb,
  CheckSquare,
  Plus,
  Trash2,
  ThumbsUp,
  ThumbsDown,
  Copy,
  Check,
  ChevronRight,
  MessageSquare,
  FileText,
  AlertCircle,
  Menu,
  X
} from "lucide-react";
import { Card } from "../../components/common/Card.jsx";
import { Button } from "../../components/common/Button.jsx";
import { Badge } from "../../components/common/Badge.jsx";
import { Modal } from "../../components/common/Modal.jsx";
import { aiService } from "../../services/aiService.js";
import { documentService } from "../../services/documentService.js";

export function AITutorPage() {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState("HINT");
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [selectedCitation, setSelectedCitation] = useState(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Filters
  const [documents, setDocuments] = useState([]);
  const [selectedDocId, setSelectedDocId] = useState("");

  const chatEndRef = useRef(null);

  // Load conversations and documents on mount
  useEffect(() => {
    loadInitialData();
  }, []);

  // Scroll to bottom when messages update
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const loadInitialData = async () => {
    try {
      const [convRes, docRes] = await Promise.all([
        aiService.listConversations(),
        documentService.getDocuments()
      ]);

      const convList = convRes?.data?.conversations || [];
      setConversations(convList);

      const docList = docRes?.data?.documents || [];
      setDocuments(docList.filter((d) => d.processingStatus === "COMPLETED"));

      if (convList.length > 0) {
        selectConversation(convList[0]._id);
      }
    } catch (err) {
      console.error("Failed to load initial chat data:", err);
    }
  };

  const selectConversation = async (id) => {
    setActiveConversationId(id);
    setLoadingMessages(true);
    setErrorMsg("");
    try {
      const res = await aiService.getConversation(id);
      if (res?.data) {
        setMessages(res.data.messages || []);
        if (res.data.conversation?.currentStage) {
          setStage(res.data.conversation.currentStage);
        }
        if (res.data.conversation?.documentId) {
          setSelectedDocId(res.data.conversation.documentId._id || res.data.conversation.documentId);
        }
      }
    } catch (err) {
      setErrorMsg("Failed to load conversation history.");
    } finally {
      setLoadingMessages(false);
    }
  };

  const handleCreateNewChat = async () => {
    try {
      const res = await aiService.createConversation({
        title: "New Doubt Session",
        documentId: selectedDocId || undefined
      });
      const newConv = res?.data?.conversation;
      if (newConv) {
        setConversations((prev) => [newConv, ...prev]);
        setActiveConversationId(newConv._id);
        setMessages([]);
        setStage("HINT");
      }
    } catch (err) {
      setErrorMsg("Could not create new session.");
    }
  };

  const handleDeleteConversation = async (e, convId) => {
    e.stopPropagation();
    if (!window.confirm("Delete this conversation?")) return;

    try {
      await aiService.deleteConversation(convId);
      const remaining = conversations.filter((c) => c._id !== convId);
      setConversations(remaining);
      if (activeConversationId === convId) {
        if (remaining.length > 0) {
          selectConversation(remaining[0]._id);
        } else {
          setActiveConversationId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      setErrorMsg("Failed to delete conversation.");
    }
  };

  const handleSendMessage = async (customStage = null) => {
    const textToSend = query.trim();
    if (!textToSend || sending) return;

    const targetStage = customStage || stage;
    setSending(true);
    setErrorMsg("");

    let convId = activeConversationId;

    // Create session if none exists
    if (!convId) {
      try {
        const createRes = await aiService.createConversation({
          title: textToSend.slice(0, 40) + "...",
          documentId: selectedDocId || undefined
        });
        const created = createRes?.data?.conversation;
        if (created) {
          convId = created._id;
          setActiveConversationId(convId);
          setConversations((prev) => [created, ...prev]);
        }
      } catch (err) {
        setErrorMsg("Failed to start session.");
        setSending(false);
        return;
      }
    }

    // Optimistic User Message
    const tempUserMsg = {
      _id: `temp_${Date.now()}`,
      sender: "USER",
      content: textToSend,
      createdAt: new Date().toISOString()
    };
    setMessages((prev) => [...prev, tempUserMsg]);
    setQuery("");

    try {
      const res = await aiService.postMessage(convId, {
        content: textToSend,
        stage: targetStage,
        documentId: selectedDocId || undefined
      });

      if (res?.data) {
        const { userMessage, aiMessage } = res.data;
        // Replace temp message with server saved messages
        setMessages((prev) => [...prev.filter((m) => m._id !== tempUserMsg._id), userMessage, aiMessage]);

        // Auto-update conversation title if it was first message
        if (messages.length === 0) {
          const newTitle = textToSend.slice(0, 36) + (textToSend.length > 36 ? "..." : "");
          await aiService.updateConversation(convId, { title: newTitle });
          setConversations((prev) =>
            prev.map((c) => (c._id === convId ? { ...c, title: newTitle } : c))
          );
        }
      }
    } catch (err) {
      const detail = err.response?.data?.detail || err.message || "Failed to get AI response.";
      setErrorMsg(detail);
    } finally {
      setSending(false);
    }
  };

  const handleFeedback = async (messageId, rating) => {
    try {
      await aiService.submitFeedback(messageId, rating);
      setMessages((prev) =>
        prev.map((m) => (m._id === messageId ? { ...m, userFeedback: rating } : m))
      );
    } catch (err) {
      console.error("Feedback error:", err);
    }
  };

  const handleCopy = (msgId, text) => {
    navigator.clipboard.writeText(text);
    setCopiedMsgId(msgId);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  return (
    <div className="h-[calc(100vh-7.5rem)] flex gap-4 overflow-hidden">
      {/* Left Sidebar: Conversations & Source Filters */}
      <div
        className={`${
          isSidebarOpen ? "fixed inset-y-16 left-0 z-40 w-72 bg-surface-1 p-4 shadow-2xl" : "hidden"
        } md:flex md:w-64 md:flex-col shrink-0 space-y-4 border-r border-white/5 pr-4`}
      >
        <div className="flex items-center justify-between">
          <Button
            onClick={handleCreateNewChat}
            variant="primary"
            size="sm"
            className="w-full gap-2 text-xs shadow-md shadow-brand-indigo/20"
          >
            <Plus className="h-4 w-4" />
            <span>New Doubt Session</span>
          </Button>
          {isSidebarOpen && (
            <button
              onClick={() => setIsSidebarOpen(false)}
              className="md:hidden p-1.5 text-slate-400 hover:text-white ml-2"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Document Grounding Selector */}
        <div className="space-y-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Source Grounding
          </label>
          <select
            value={selectedDocId}
            onChange={(e) => setSelectedDocId(e.target.value)}
            className="w-full bg-surface-2 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-brand-indigo"
          >
            <option value="">All Uploaded Documents</option>
            {documents.map((doc) => (
              <option key={doc._id} value={doc._id}>
                {doc.title}
              </option>
            ))}
          </select>
        </div>

        {/* Recent Conversations List */}
        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
            Recent Sessions
          </label>
          {conversations.length === 0 ? (
            <p className="text-xs text-slate-500 py-3 text-center">No previous sessions</p>
          ) : (
            conversations.map((conv) => (
              <div
                key={conv._id}
                onClick={() => {
                  selectConversation(conv._id);
                  setIsSidebarOpen(false);
                }}
                className={`group flex items-center justify-between p-2.5 rounded-xl cursor-pointer text-xs transition-colors ${
                  activeConversationId === conv._id
                    ? "bg-brand-indigo/20 text-white border border-brand-indigo/30 font-medium"
                    : "text-slate-300 hover:bg-surface-2 border border-transparent"
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-brand-indigo" />
                  <span className="truncate">{conv.title}</span>
                </div>
                <button
                  onClick={(e) => handleDeleteConversation(e, conv._id)}
                  className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-red-400 transition-opacity"
                  title="Delete chat"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Viewport */}
      <div className="flex-1 flex flex-col h-full bg-surface-1/40 rounded-2xl border border-white/5 overflow-hidden">
        {/* Session Header & Socratic Stage Tracker */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 border-b border-white/5 bg-surface-1/70 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <button
              onClick={() => setIsSidebarOpen(true)}
              className="md:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="h-8 w-8 rounded-lg bg-brand-violet/10 border border-brand-violet/20 flex items-center justify-center text-brand-violet">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">
                {conversations.find((c) => c._id === activeConversationId)?.title || "Socratic AI Tutor"}
              </h2>
              <p className="text-[11px] text-slate-400">
                Grounding:{" "}
                <span className="text-brand-glow">
                  {selectedDocId
                    ? documents.find((d) => d._id === selectedDocId)?.title || "Selected Document"
                    : "Active Curriculum Notes"}
                </span>
              </p>
            </div>
          </div>

          {/* Cognitive Stage Stepper */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-2 border border-white/5 text-xs self-start sm:self-auto">
            <button
              onClick={() => setStage("HINT")}
              className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                stage === "HINT"
                  ? "bg-brand-indigo text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              1. Hint
            </button>
            <button
              onClick={() => setStage("EXPLANATION")}
              className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                stage === "EXPLANATION"
                  ? "bg-brand-indigo text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              2. Explain
            </button>
            <button
              onClick={() => setStage("ANSWER")}
              className={`px-3 py-1 rounded-lg font-medium transition-colors ${
                stage === "ANSWER"
                  ? "bg-brand-indigo text-white shadow-sm"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              3. Exam Answer
            </button>
          </div>
        </div>

        {/* Message Chat Viewport */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loadingMessages ? (
            <div className="py-16 text-center text-slate-400 text-xs">Loading conversation history...</div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-3">
              <div className="h-12 w-12 rounded-2xl bg-brand-indigo/10 border border-brand-indigo/20 flex items-center justify-center text-brand-indigo">
                <Sparkles className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-white">Ask your first academic doubt</h3>
              <p className="text-xs text-slate-400 max-w-md">
                Your question will be grounded strictly in your uploaded curriculum documents. Choose whether you'd like a conceptual clue or a full exam-ready explanation.
              </p>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg._id}
                className={`flex flex-col ${msg.sender === "USER" ? "items-end" : "items-start"}`}
              >
                <div
                  className={`max-w-2xl rounded-2xl p-4 text-xs leading-relaxed space-y-2 ${
                    msg.sender === "USER"
                      ? "bg-brand-indigo text-white shadow-md shadow-brand-indigo/15"
                      : "bg-surface-2/90 border border-white/5 text-slate-200"
                  }`}
                >
                  {msg.sender === "AI" && (
                    <div className="flex items-center justify-between border-b border-white/5 pb-1.5 mb-2">
                      <div className="flex items-center gap-1.5 text-brand-glow font-semibold">
                        {msg.stage === "HINT" && <Lightbulb className="h-3.5 w-3.5 text-amber-400" />}
                        {msg.stage === "EXPLANATION" && <Compass className="h-3.5 w-3.5 text-blue-400" />}
                        {msg.stage === "ANSWER" && <CheckSquare className="h-3.5 w-3.5 text-emerald-400" />}
                        <span>
                          {msg.stage === "HINT" && "Socratic Hint & Clue"}
                          {msg.stage === "EXPLANATION" && "Conceptual Explanation"}
                          {msg.stage === "ANSWER" && "Exam-Grade Model Answer"}
                        </span>
                      </div>
                      <button
                        onClick={() => handleCopy(msg._id, msg.content)}
                        className="text-slate-400 hover:text-white p-1"
                        title="Copy text"
                      >
                        {copiedMsgId === msg._id ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  )}

                  <div className="whitespace-pre-wrap">{msg.content}</div>

                  {/* Verified Citations Badge */}
                  {msg.citations && msg.citations.length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-white/5 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] uppercase font-mono text-slate-400 font-semibold">
                        Grounded in:
                      </span>
                      {msg.citations.map((c, i) => (
                        <button
                          key={i}
                          onClick={() => setSelectedCitation(c)}
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-brand-violet/15 border border-brand-violet/30 text-brand-glow text-[11px] hover:bg-brand-violet/25 transition-colors"
                        >
                          <BookOpen className="h-3 w-3" />
                          <span>
                            {c.documentName || "Notes"} • Page {c.pageNumber}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Feedback Action Buttons for AI */}
                  {msg.sender === "AI" && (
                    <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-400">
                      <span>Helpful for your revision?</span>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleFeedback(msg._id, "HELPFUL")}
                          className={`p-1 rounded hover:text-green-400 ${
                            msg.userFeedback === "HELPFUL" ? "text-green-400" : ""
                          }`}
                          title="Helpful"
                        >
                          <ThumbsUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => handleFeedback(msg._id, "UNHELPFUL")}
                          className={`p-1 rounded hover:text-red-400 ${
                            msg.userFeedback === "UNHELPFUL" ? "text-red-400" : ""
                          }`}
                          title="Not helpful"
                        >
                          <ThumbsDown className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-center gap-2 text-xs text-brand-glow p-3 bg-surface-2/60 rounded-xl max-w-sm border border-white/5 animate-pulse">
              <Sparkles className="h-4 w-4 animate-spin text-brand-indigo" />
              <span>Analyzing curriculum & synthesizing Socratic response...</span>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-400 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Socratic Quick Action Suggestions */}
        <div className="px-4 py-2 bg-surface-1/50 border-t border-white/5 flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setStage("HINT");
              if (query.trim()) handleSendMessage("HINT");
            }}
            className="text-[11px] px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-surface-3 text-slate-300 border border-white/5 flex items-center gap-1.5 transition-colors"
          >
            <Lightbulb className="h-3 w-3 text-amber-400" />
            <span>Give me a clue (Hint)</span>
          </button>
          <button
            onClick={() => {
              setStage("EXPLANATION");
              if (query.trim()) handleSendMessage("EXPLANATION");
            }}
            className="text-[11px] px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-surface-3 text-slate-300 border border-white/5 flex items-center gap-1.5 transition-colors"
          >
            <Compass className="h-3 w-3 text-blue-400" />
            <span>Explain the mechanism</span>
          </button>
          <button
            onClick={() => {
              setStage("ANSWER");
              if (query.trim()) handleSendMessage("ANSWER");
            }}
            className="text-[11px] px-2.5 py-1 rounded-lg bg-surface-2 hover:bg-surface-3 text-slate-300 border border-white/5 flex items-center gap-1.5 transition-colors"
          >
            <CheckSquare className="h-3 w-3 text-emerald-400" />
            <span>Reveal exam-grade answer</span>
          </button>
        </div>

        {/* Message Input Box */}
        <div className="p-3 bg-surface-1 border-t border-white/5 relative">
          <textarea
            rows={2}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={sending}
            placeholder={`Ask a question from your notes (Current Mode: ${stage})...`}
            className="w-full rounded-xl bg-surface-2 border border-white/10 hover:border-white/20 focus:border-brand-indigo focus:ring-1 focus:ring-brand-indigo px-3 py-2 text-xs text-slate-100 placeholder-slate-500 resize-none focus:outline-none transition-colors pr-12"
          />
          <button
            onClick={() => handleSendMessage()}
            disabled={!query.trim() || sending}
            className="absolute right-5 bottom-5 p-2 rounded-lg bg-brand-indigo text-white hover:bg-brand-indigo/90 disabled:opacity-30 disabled:pointer-events-none transition-all shadow-md shadow-brand-indigo/30"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Citation Inspector Modal / Drawer */}
      <Modal
        isOpen={Boolean(selectedCitation)}
        onClose={() => setSelectedCitation(null)}
        title={`Verified Source: ${selectedCitation?.documentName || "Curriculum Document"}`}
      >
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between text-slate-400 border-b border-white/5 pb-2">
            <span>Page Reference: <strong className="text-white">Page {selectedCitation?.pageNumber}</strong></span>
            <Badge variant="good" size="sm">Grounding Verified</Badge>
          </div>
          <div>
            <p className="text-slate-400 mb-1 font-semibold">Supporting Source Text Excerpt:</p>
            <div className="p-3 rounded-xl bg-surface-2 border border-white/5 text-slate-200 leading-relaxed max-h-60 overflow-y-auto">
              "{selectedCitation?.supportingText}"
            </div>
          </div>
          <div className="flex justify-end pt-2 border-t border-white/5">
            <Button variant="ghost" size="sm" onClick={() => setSelectedCitation(null)}>
              Close
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
