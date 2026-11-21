import { api } from "./api.js";

export const documentService = {
  async getDocuments(params = {}) {
    const res = await api.get("/documents", { params });
    return res.data;
  },

  async getDocument(id) {
    const res = await api.get(`/documents/${id}`);
    return res.data;
  },

  async getDocumentStatus(id) {
    const res = await api.get(`/documents/${id}/status`);
    return res.data;
  },

  async getDocumentSyllabus(id) {
    const res = await api.get(`/documents/${id}/syllabus`);
    return res.data;
  },

  async updateDocumentSyllabus(id, syllabus) {
    const res = await api.patch(`/documents/${id}/syllabus`, { syllabus });
    return res.data;
  },

  async uploadDocument(file, title, documentType = "STUDY_MATERIAL", onProgress = null) {
    const formData = new FormData();
    formData.append("file", file);
    if (title) formData.append("title", title);
    formData.append("documentType", documentType);

    const res = await api.post("/documents/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data"
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(percentCompleted);
        }
      }
    });
    return res.data;
  },

  async reprocessDocument(id) {
    const res = await api.post(`/documents/${id}/reprocess`);
    return res.data;
  },

  async deleteDocument(id) {
    const res = await api.delete(`/documents/${id}`);
    return res.data;
  },

  async searchDocuments(query, options = {}) {
    const res = await api.post("/documents/search", { query, ...options });
    return res.data;
  }
};
