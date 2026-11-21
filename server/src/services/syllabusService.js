import { GoogleGenerativeAI } from "@google/generative-ai";
import Joi from "joi";
import { aiConfig } from "../config/aiConfig.js";
import { logger } from "../utils/logger.js";

const syllabusSchema = Joi.object({
  documentTitle: Joi.string().required(),
  subject: Joi.string().required(),
  confidenceScore: Joi.number().min(0).max(1).default(0.85),
  units: Joi.array()
    .items(
      Joi.object({
        unitNumber: Joi.number().required(),
        unitTitle: Joi.string().required(),
        chapters: Joi.array()
          .items(
            Joi.object({
              chapterTitle: Joi.string().required(),
              topics: Joi.array().items(Joi.string()).default([]),
              subtopics: Joi.array().items(Joi.string()).default([])
            })
          )
          .default([])
      })
    )
    .required()
});

/**
 * Fallback rule-based syllabus parser using regex and text structure
 * when GEMINI_API_KEY is not available or for offline testing.
 * 
 * @param {string} fullText
 * @param {string} fallbackTitle
 * @returns {Object}
 */
export function parseSyllabusHeuristic(fullText, fallbackTitle = "Course Syllabus") {
  const lines = fullText
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

  const units = [];
  let currentUnit = null;
  let currentChapter = null;
  let unitCount = 0;

  for (const line of lines) {
    const unitMatch = line.match(/^(?:unit|module|part)\s+(\d+)[:.-]?\s*(.*)/i);
    const chapterMatch = line.match(/^(?:chapter|section|lesson)\s+(\d+)[:.-]?\s*(.*)/i);

    if (unitMatch) {
      unitCount++;
      currentUnit = {
        unitNumber: parseInt(unitMatch[1], 10) || unitCount,
        unitTitle: unitMatch[2] || `Unit ${unitCount}`,
        chapters: []
      };
      units.push(currentUnit);
      currentChapter = null;
    } else if (chapterMatch) {
      if (!currentUnit) {
        unitCount++;
        currentUnit = {
          unitNumber: unitCount,
          unitTitle: "General Module",
          chapters: []
        };
        units.push(currentUnit);
      }
      currentChapter = {
        chapterTitle: chapterMatch[2] || `Chapter ${chapterMatch[1]}`,
        topics: [],
        subtopics: []
      };
      currentUnit.chapters.push(currentChapter);
    } else if (line.startsWith("-") || line.startsWith("•") || /^\d+\.\d+/.test(line)) {
      const topicText = line.replace(/^[-•\d.]+\s*/, "").trim();
      if (topicText.length > 2) {
        if (!currentUnit) {
          unitCount++;
          currentUnit = { unitNumber: unitCount, unitTitle: "Unit 1", chapters: [] };
          units.push(currentUnit);
        }
        if (!currentChapter) {
          currentChapter = { chapterTitle: "Core Concepts", topics: [], subtopics: [] };
          currentUnit.chapters.push(currentChapter);
        }
        currentChapter.topics.push(topicText);
      }
    }
  }

  // If no units were detected via regex, create a default structured representation
  if (units.length === 0) {
    units.push({
      unitNumber: 1,
      unitTitle: "Core Syllabus Overview",
      chapters: [
        {
          chapterTitle: "Foundational Topics",
          topics: lines.slice(0, 5).filter((l) => l.length < 80),
          subtopics: []
        }
      ]
    });
  }

  return {
    documentTitle: fallbackTitle,
    subject: fallbackTitle.replace(/\.pdf$/i, ""),
    confidenceScore: 0.85,
    units
  };
}

/**
 * Extracts a structured syllabus hierarchy using Gemini 2.5 Pro or rule-based fallback.
 * 
 * @param {string} fullText
 * @param {string} documentTitle
 * @returns {Promise<Object>}
 */
export async function extractSyllabusHierarchy(fullText, documentTitle = "Course Syllabus") {
  if (!fullText || typeof fullText !== "string" || fullText.trim().length === 0) {
    throw new Error("Cannot extract syllabus from empty text.");
  }

  // If no Gemini API key configured, use rule-based extraction
  if (!aiConfig.apiKey) {
    logger.debug("[Syllabus Service] No GEMINI_API_KEY. Using heuristic syllabus extraction.");
    return parseSyllabusHeuristic(fullText, documentTitle);
  }

  const prompt = `You are an expert curriculum architect. Analyze the provided syllabus text and return a strictly structured JSON object adhering to this schema:
{
  "documentTitle": "string",
  "subject": "string",
  "confidenceScore": number (between 0.0 and 1.0),
  "units": [
    {
      "unitNumber": number,
      "unitTitle": "string",
      "chapters": [
        {
          "chapterTitle": "string",
          "topics": ["string"],
          "subtopics": ["string"]
        }
      ]
    }
  ]
}

Document Title Context: "${documentTitle}"

Text to analyze:
${fullText.slice(0, 15000)}

Respond ONLY with valid JSON. Do not wrap in markdown quotes if possible, or provide raw JSON.`;

  try {
    const genAI = new GoogleGenerativeAI(aiConfig.apiKey);
    const model = genAI.getGenerativeModel({
      model: aiConfig.syllabusParserModelName,
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1
      }
    });

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();

    const cleanJson = responseText
      .replace(/^```json\s*/, "")
      .replace(/```\s*$/, "")
      .trim();

    const parsed = JSON.parse(cleanJson);
    const { error, value } = syllabusSchema.validate(parsed, { stripUnknown: true });

    if (error) {
      logger.warn(`[Syllabus Service] Schema validation failed on LLM output: ${error.message}. Using fallback.`);
      return parseSyllabusHeuristic(fullText, documentTitle);
    }

    return value;
  } catch (err) {
    logger.warn(`[Syllabus Service] Gemini syllabus extraction failed: ${err.message}. Using heuristic fallback.`);
    return parseSyllabusHeuristic(fullText, documentTitle);
  }
}
