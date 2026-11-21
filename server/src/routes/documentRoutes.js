import express from "express";
import multer from "multer";
import { authenticate } from "../middleware/authMiddleware.js";
import {
  uploadDocument,
  getDocuments,
  getDocumentById,
  getDocumentStatus,
  getDocumentSyllabus,
  updateDocumentSyllabus,
  reprocessDocumentHandler,
  deleteDocument,
  searchDocuments
} from "../controllers/documentController.js";

const router = express.Router();

// Configure multer with memory storage and 25MB limit
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024 // 25 MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === "application/pdf" || file.originalname.toLowerCase().endsWith(".pdf")) {
      cb(null, true);
    } else {
      cb(new Error("Only PDF documents are allowed."), false);
    }
  }
});

// All document routes require authentication
router.use(authenticate);

router.post("/upload", upload.single("file"), uploadDocument);
router.get("/", getDocuments);
router.post("/search", searchDocuments);
router.get("/:id", getDocumentById);
router.get("/:id/status", getDocumentStatus);
router.get("/:id/syllabus", getDocumentSyllabus);
router.patch("/:id/syllabus", updateDocumentSyllabus);
router.post("/:id/reprocess", reprocessDocumentHandler);
router.delete("/:id", deleteDocument);

export default router;
