export type AppPage =
  | 'home'
  | 'class-entry'
  | 'levels'
  | 'reading-practice'
  | 'checkpoint-exam'
  | 'class-progress'
  | 'teacher-dashboard'
  | 'admin-overview';

export type LevelId = 'Low A1' | 'A1' | 'Low A2';

export interface QuizQuestion {
  prompt: string;
  options: string[];
  answer: number;
}

export interface VocabItem {
  word: string;
  level: string;
  mn: string;
  example?: string;
}

export interface Story {
  id: number;
  level: LevelId;
  title: string;
  passage: string;
  dictation: string;
  wordCount: number;
  questions: QuizQuestion[];
  vocab: VocabItem[];
}

export interface LevelMeta {
  id: LevelId;
  name: string;
  subtitle: string;
  desc: string;
  storyIds: number[];
}

export interface ExamQuestion {
  q: string;
  opts: string[];
  ans: number;
  exp: string;
}

export interface CheckpointExam {
  id: number;
  level: LevelId;
  range: string;
  title: string;
  passages: string[];
  vocab: ExamQuestion[];
  grammar: ExamQuestion[];
}

export interface ClassItem {
  className: string;
  classCode: string;
  levelLabel?: string;
}

export interface SchoolRegistryEntry {
  aimag: string;
  soum: string;
  schoolName: string;
  schoolCode: string;
  teacherName: string;
  classes: ClassItem[];
  ownerId?: string;
}

export interface TeacherSchoolState {
  aimag: string;
  soum: string;
  schoolName: string;
  teacherName: string;
  schoolCode: string;
  className: string;
  classCode: string;
  classes: ClassItem[];
  deletedClassCodes?: string[];
  loggedIn: boolean;
  ownerId?: string;
}

export interface StudentSession {
  name: string;
  username?: string;
  classCode: string;
  schoolCode: string;
  className?: string;
}

export interface StudentAccountRecord {
  key: string;
  classCode: string;
  username: string;
  displayName: string;
  saltHex: string;
  hashHex: string;
  createdAt: string;
}

export interface QuizResult {
  score: number;
  total: number;
}

export interface DictationDiffItem {
  ok: boolean;
  text: string;
  expected?: string;
  actual?: string;
  correct?: boolean;
}

export interface DictationRecord {
  submitted: boolean;
  studentText: string;
  mistakes: number;
  accuracy: number;
  diffItems: DictationDiffItem[];
}

export interface PronunciationRecord {
  completed: boolean;
  correctCount: number;
  total: number;
  accuracy: number;
  attempts: number;
  wordStatuses: boolean[];
}

export interface CheckpointExamResult {
  score: number;
  total: number;
  vocabScore: number;
  grammarScore: number;
  passed: boolean;
  answers: Record<string, number>;
  locked: boolean;
  date: string;
}

export interface StudentProgress {
  name?: string;
  classCode?: string;
  schoolCode?: string;
  completedStories: number[];
  lastStoryId: number;
  quizResults: Record<string, QuizResult>;
  dictationRecords: Record<string, DictationRecord>;
  checkpointExams: Record<string, CheckpointExamResult>;
  pronunciationResults: Record<string, PronunciationRecord>;
  ownerId?: string;
  teacherId?: string;
}
