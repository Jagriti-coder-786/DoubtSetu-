import mongoose from 'mongoose';

const { Schema } = mongoose;
const O = Schema.Types.ObjectId;
const options = { timestamps: true };
const owner = { type: O, ref: 'User', required: true, index: true };

export const User = mongoose.model(
  'User',
  new Schema(
    {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, unique: true, lowercase: true, trim: true },
      password: { type: String, required: true, select: false },
      verified: { type: Boolean, default: false },
      course: { type: String, default: '' },
      year: { type: String, default: '' },
      avatarFileId: { type: O, default: null },
      preferences: {
        theme: { type: String, default: 'system' },
        motion: { type: Boolean, default: true },
        language: { type: String, default: 'English' },
        mode: { type: String, default: 'guided' },
        minutes: { type: Number, default: 45 },
        difficulty: { type: String, default: 'adaptive' },
        explanationDepth: { type: String, default: 'Detailed' },
        answerFormat: { type: String, default: 'Complete Module Notes' },
        darkReader: { type: Boolean, default: false },
        reminders: { type: Boolean, default: false },
        weekly: { type: Boolean, default: false },
      },
    },
    options
  )
);

export const Session = mongoose.model(
  'Session',
  new Schema(
    {
      user: owner,
      hash: { type: String, required: true },
      previousHashes: { type: [String], default: [] },
      agent: String,
      expires: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
    },
    options
  )
);
Session.schema.index({ hash: 1 }, { unique: true, partialFilterExpression: { hash: { $type: 'string' } } });
Session.schema.index({ previousHashes: 1 });

export const Token = mongoose.model(
  'Token',
  new Schema(
    {
      user: owner,
      hash: { type: String },
      kind: String,
      value: String,
      expires: { type: Date, index: { expireAfterSeconds: 0 } },
    },
    options
  )
);
Token.schema.index({ hash: 1 }, { unique: true, partialFilterExpression: { hash: { $type: 'string' } } });

const Topic = new Schema(
  {
    name: String,
    page: Number,
    chapter: { type: String, default: '' },
    subtopics: { type: [String], default: [] },
    prerequisites: { type: [String], default: [] },
  },
  { _id: true }
);

export const Document = mongoose.model(
  'Document',
  new Schema(
    {
      user: owner,
      name: String,
      subject: String,
      hash: String,
      fileId: O,
      size: Number,
      pages: Number,
      ocrApplied: { type: Boolean, default: false },
      analysisState: {type:String,enum:['pending','complete']},
      analysisWarning: String,
      materialKind: { type: String, enum: ['study_material', 'syllabus'], default: 'study_material' },
      status: {
        type: String,
        enum: ['uploaded', 'extracting', 'analyzing', 'indexing', 'ready', 'failed'],
        default: 'uploaded',
      },
      error: String,
      topics: [Topic],
      chapters: [
        {
          title: String,
          page: Number,
          topics: [String],
        },
      ],
      position: { type: Number, default: 1 },
      bookmarks: [Number],
      notes: [{ page: Number, text: String, at: Date }],
    },
    options
  )
);
Document.schema.index(
  { user: 1, hash: 1 },
  { unique: true, partialFilterExpression: { user: { $type: 'objectId' }, hash: { $type: 'string' } } }
);

export const Chunk = mongoose.model(
  'Chunk',
  new Schema(
    {
      user: owner,
      documentId: { type: O, required: true, index: true },
      page: Number,
      text: String,
      embedding: { type: [Number], default: [] },
      embeddingModel: { type: String, default: '' },
      topicIds: {type:[O],default:[]},
    },
    options
  )
);

export const EmbeddingCache = mongoose.model(
  'EmbeddingCache',
  new Schema(
    {
      hash: { type: String, required: true },
      model: { type: String, required: true },
      dimensions: { type: Number, required: true },
      vector: { type: [Number], required: true },
    },
    options
  )
);
EmbeddingCache.schema.index({ hash: 1, model: 1, dimensions: 1 }, { unique: true });

export const Chat = mongoose.model(
  'Chat',
  new Schema(
    {
      user: owner,
      title: String,
      messages: [
        {
          role: String,
          text: String,
          mode: String,
          response: Schema.Types.Mixed,
          at: Date,
        },
      ],
      sources: [O],
      resourceIds: {type:[O],default:[]},
      activeSources:{type:[O],default:undefined},
      sourcePolicy:{type:String,enum:['academic','strict','general']},
    },
    options
  )
);

export const SavedExplanation = mongoose.model(
  'SavedExplanation',
  new Schema(
    {
      user: owner,
      chatId: { type: O, default: null },
      documentId: { type: O, default: null },
      question: { type: String, required: true },
      title: { type: String, required: true },
      mode: { type: String, default: 'guided' },
      language: { type: String, default: 'English' },
      response: { type: Schema.Types.Mixed, required: true },
    },
    options
  )
);

export const Quiz = mongoose.model(
  'Quiz',
  new Schema(
    {
      user: owner,
      documentId: O,
      topicId: O,
      topic: String,
      count: Number,
      level: Number,
      adaptive: Boolean,
      format: String,
      status: { type: String, default: 'active' },
      questions: [{ type: Schema.Types.Mixed }],
      attempts: [{ type: Schema.Types.Mixed }],
    },
    options
  )
);

export const Attempt = mongoose.model(
  'Attempt',
  new Schema(
    {
      user: owner,
      documentId: O,
      topicId: O,
      score: Number,
      difficulty: Number,
      hints: { type: Number, default: 0 },
      at: Date,
      origin: String,
      attemptKey: { type: String },
    },
    options
  )
);
Attempt.schema.index(
  { attemptKey: 1 },
  { unique: true, partialFilterExpression: { attemptKey: { $type: 'string' } } }
);

export const Plan = mongoose.model(
  'Plan',
  new Schema(
    {
      user: { type: O, ref: 'User', required: true },
      settings: Schema.Types.Mixed,
      tasks: [
        {
          topicId: String,
          documentId: String,
          title: String,
          kind: String,
          resourceId: String,
          minutes: Number,
          date: String,
          done: Boolean,
          reason: String,
        },
      ],
    },
    options
  )
);
Plan.schema.index({ user: 1 }, { unique: true, partialFilterExpression: { user: { $type: 'objectId' } } });

export const Resource = mongoose.model(
  'Resource',
  new Schema(
    {
      user: owner,
      documentId: { type: O, index: true },
      kind: {
        type: String,
        enum: ['notes', 'flashcards', 'mindmap', 'questions', 'explanation', 'revision'],
        required: true,
      },
      title: String,
      items: [Schema.Types.Mixed],
      coverage: [Schema.Types.Mixed],
      reviews: { type: Schema.Types.Mixed, default: {} },
      sourceChat: O,
    },
    options
  )
);

export const Exam = mongoose.model(
  'Exam',
  new Schema(
    {
      user: owner,
      documentId: O,
      title: String,
      items: [Schema.Types.Mixed],
      answers: { type: Schema.Types.Mixed, default: {} },
      marked: [Number],
      results: [Schema.Types.Mixed],
      deadline: Date,
      status: { type: String, enum: ['active', 'grading', 'complete'], default: 'active' },
      gradingAt: Date,
    },
    options
  )
);

// Validated generation checkpoints, with a seven-day expiration.
export const StudyJob = mongoose.model('StudyJob',new Schema({
 user:owner,documentId:{type:O,required:true,index:true},requestId:{type:String,required:true},configHash:String,sourceHash:String,batches:{type:Schema.Types.Mixed,default:{}},complete:{type:Boolean,default:false},leaseToken:String,leaseUntil:Date,expiresAt:Date
},options));
StudyJob.schema.index({user:1,requestId:1},{unique:true});
StudyJob.schema.index({expiresAt:1},{expireAfterSeconds:0});
