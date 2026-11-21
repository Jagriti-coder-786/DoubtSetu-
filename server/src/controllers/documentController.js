import fs from "fs";
import path from "path";
import crypto from "crypto";
import { Document } from "../models/Document.js";
import { DocumentChunk } from "../models/DocumentChunk.js";
import { validatePdfSignature } from "../services/pdfService.js";
import { processDocumentIngestion, reprocessDocument } from "../services/ingestionService.js";
import { searchSimilarChunks } from "../services/vectorService.js";
import { logger } from "../utils/logger.js";

const UPLOADS_DIR = path.resolve(process.cwd(), "uploads", "documents");

// Ensure upload directory exists
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

/**
 * Handle PDF upload, validation, duplicate check, and kick off background ingestion.
 */
export async function uploadDocument(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "No PDF file uploaded. Please provide a valid file field."
      });
    }

    const { buffer, originalname, size, mimetype } = req.file;

    // 1. Magic-byte verification
    const sigCheck = validatePdfSignature(buffer);
    if (!sigCheck.isValid) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/invalid-pdf",
        title: "Invalid PDF Signature",
        status: 400,
        detail: sigCheck.error
      });
    }

    // 2. Calculate SHA-256 hash for duplicate detection
    const fileSha256 = crypto.createHash("sha256").update(buffer).digest("hex");

    // 3. Duplicate check within user's library
    const existingDoc = await Document.findOne({
      userId: req.user._id,
      fileSha256,
      isArchived: false
    });

    if (existingDoc) {
      return res.status(409).json({
        type: "https://doubtsetu.com/errors/duplicate-file",
        title: "Duplicate Document",
        status: 409,
        detail: `You have already uploaded this exact document as '${existingDoc.title}'.`
      });
    }

    // 4. Save file to disk storage
    const storageFilename = `${Date.now()}-${crypto.randomBytes(8).toString("hex")}.pdf`;
    const storagePath = path.join(UPLOADS_DIR, storageFilename);
    fs.writeFileSync(storagePath, buffer);

    // 5. Create Document record
    const title = req.body.title?.trim() || originalname.replace(/\.pdf$/i, "");
    const documentType = req.body.documentType || "STUDY_MATERIAL";

    const document = await Document.create({
      userId: req.user._id,
      title,
      originalFileName: originalname,
      fileSize: size,
      mimeType: mimetype || "application/pdf",
      fileSha256,
      storageKey: storagePath,
      documentType,
      processingStatus: "UPLOADED",
      processingProgress: 5,
      processingLogs: [
        {
          stage: "UPLOADED",
          message: "Document uploaded and passed cryptographic signature validation.",
          timestamp: new Date()
        }
      ]
    });

    // 6. Trigger async ingestion pipeline
    processDocumentIngestion(document._id, req.user._id, buffer).catch((err) => {
      logger.error(`[Document Controller] Async ingestion background error: ${err.message}`);
    });

    return res.status(201).json({
      success: true,
      data: {
        document: {
          id: document._id,
          title: document.title,
          originalFileName: document.originalFileName,
          fileSize: document.fileSize,
          processingStatus: document.processingStatus,
          processingProgress: document.processingProgress,
          createdAt: document.createdAt
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * List paginated documents for authenticated user.
 */
export async function getDocuments(req, res, next) {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    const query = { userId: req.user._id, isArchived: false };
    if (req.query.documentType) {
      query.documentType = req.query.documentType;
    }
    if (req.query.status) {
      query.processingStatus = req.query.status;
    }

    const [documents, total] = await Promise.all([
      Document.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      Document.countDocuments(query)
    ]);

    return res.json({
      success: true,
      data: {
        documents,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get document details by ID.
 */
export async function getDocumentById(req, res, next) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isArchived: false
    });

    if (!document) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Not Found",
        status: 404,
        detail: "Document not found or unauthorized."
      });
    }

    return res.json({
      success: true,
      data: { document }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get processing status and real-time progress logs.
 */
export async function getDocumentStatus(req, res, next) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      userId: req.user._id
    }).select("processingStatus processingProgress processingLogs processingError totalPages totalChunks");

    if (!document) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Not Found",
        status: 404,
        detail: "Document not found or unauthorized."
      });
    }

    return res.json({
      success: true,
      data: {
        status: document.processingStatus,
        progress: document.processingProgress,
        logs: document.processingLogs,
        error: document.processingError,
        totalPages: document.totalPages,
        totalChunks: document.totalChunks
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get extracted syllabus hierarchy for a document.
 */
export async function getDocumentSyllabus(req, res, next) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isArchived: false
    }).select("extractedSyllabus title originalFileName processingStatus");

    if (!document) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Not Found",
        status: 404,
        detail: "Document not found or unauthorized."
      });
    }

    return res.json({
      success: true,
      data: {
        syllabus: document.extractedSyllabus || null,
        status: document.processingStatus
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Update / confirm student edits on extracted syllabus hierarchy.
 */
export async function updateDocumentSyllabus(req, res, next) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isArchived: false
    });

    if (!document) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Not Found",
        status: 404,
        detail: "Document not found or unauthorized."
      });
    }

    if (!req.body.syllabus || !req.body.syllabus.units) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Invalid Syllabus Payload",
        status: 400,
        detail: "Syllabus object with units array is required."
      });
    }

    document.extractedSyllabus = req.body.syllabus;
    await document.save();

    return res.json({
      success: true,
      data: {
        syllabus: document.extractedSyllabus
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Reprocess a failed document.
 */
export async function reprocessDocumentHandler(req, res, next) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!document) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Not Found",
        status: 404,
        detail: "Document not found or unauthorized."
      });
    }

    // Trigger reprocess asynchronously
    reprocessDocument(document._id, req.user._id).catch((err) => {
      logger.error(`[Document Controller] Async reprocess error: ${err.message}`);
    });

    return res.json({
      success: true,
      message: "Document reprocessing initiated.",
      data: {
        id: document._id,
        status: "VALIDATING",
        retryCount: (document.retryCount || 0) + 1
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Cascade delete document, its chunks, and on-disk file.
 */
export async function deleteDocument(req, res, next) {
  try {
    const document = await Document.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!document) {
      return res.status(404).json({
        type: "https://doubtsetu.com/errors/not-found",
        title: "Not Found",
        status: 404,
        detail: "Document not found or unauthorized."
      });
    }

    // Cascade delete all associated chunks
    const chunkDeleteResult = await DocumentChunk.deleteMany({
      documentId: document._id,
      userId: req.user._id
    });

    // Clean up local file from disk if present
    if (document.storageKey && fs.existsSync(document.storageKey)) {
      try {
        fs.unlinkSync(document.storageKey);
      } catch (unlinkErr) {
        logger.warn(`[Document Controller] Could not delete disk file: ${unlinkErr.message}`);
      }
    }

    // Mark document archived or remove it
    await Document.deleteOne({ _id: document._id });

    return res.json({
      success: true,
      message: "Document and associated chunks deleted successfully.",
      data: {
        deletedChunks: chunkDeleteResult.deletedCount
      }
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Search user's documents using vector semantic similarity.
 */
export async function searchDocuments(req, res, next) {
  try {
    const { query, limit = 5, documentId, subjectId, topicId } = req.body;

    if (!query || typeof query !== "string" || !query.trim()) {
      return res.status(400).json({
        type: "https://doubtsetu.com/errors/bad-request",
        title: "Bad Request",
        status: 400,
        detail: "Search query text is required."
      });
    }

    const results = await searchSimilarChunks({
      userId: req.user._id,
      queryText: query.trim(),
      limit: parseInt(limit, 10) || 5,
      documentId,
      subjectId,
      topicId
    });

    return res.json({
      success: true,
      data: {
        query,
        count: results.length,
        results
      }
    });
  } catch (err) {
    next(err);
  }
}
