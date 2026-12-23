import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type {
  CheckpointExamResult,
  ClassItem,
  DictationRecord,
  PronunciationRecord,
  QuizResult,
  SchoolRegistryEntry,
  StudentProgress,
  StudentSession,
  TeacherSchoolState,
} from '../types';

export const SCHOOL_KEY = 'readingmn_teacher_school';
export const REGISTRY_KEY = 'readingmn_schools_registry';
export const ACTIVE_STUDENT_KEY = 'readingmn_active_student';
export const PROGRESS_PREFIX = 'readingmn_progress_';

export const DEFAULT_SEED_SCHOOL: SchoolRegistryEntry = {
  aimag: 'Улаанбаатар',
  soum: 'Сүхбаатар дүүрэг',
  schoolName: 'Нийслэлийн 1-р сургууль',
  schoolCode: 'SCH-2026',
  teacherName: 'Сарантуяа Д.',
  classes: [{ className: '4А анги — Англи хэлний уншлага', classCode: 'MN-4A26' }],
};

export interface StudentRecordSummary {
  name: string;
  classCode: string;
  schoolCode: string;
  completed: number;
  completedStories: number[];
  quizResults: Record<string, QuizResult>;
  pronunciationResults: Record<string, PronunciationRecord>;
  quizScore: number | null;
  quizTotal: number | null;
  quizAvgPct: number | null;
  checkpointExams: Record<string, CheckpointExamResult>;
  mistakes: number | null;
  accuracy: number | null;
  submitted: boolean;
  pronCompletedCount: number;
  pronAttempts: number;
  storyLabel: string;
  studentText: string;
  diffItems: DictationRecord['diffItems'];
  lastStoryId: number;
  isLive: boolean;
}

export interface AggregatedSchoolRow {
  schoolCode: string;
  aimag: string;
  soum: string;
  schoolName: string;
  teachers: string[];
  classes: ClassItem[];
  classLabels: string[];
  studentsCount: number;
}

export interface ClassComparisonRow {
  schoolName: string;
  schoolCode: string;
  aimag: string;
  className: string;
  classCode: string;
  teacherName: string;
  studentCount: number;
  avgCompleted: number;
  avgQuizPct: number | null;
}

export function sanitizeCode(raw: string, fallback = 'SCH-2026'): string {
  const cleaned = raw.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  if (cleaned.length >= 3 && cleaned.length <= 32) return cleaned;
  return fallback;
}

export function getProgressKey(name: string, classCode: string): string {
  return `${PROGRESS_PREFIX}${classCode.trim().toUpperCase()}_${name.trim().toLowerCase()}`;
}

export function createEmptyProgress(student?: Partial<StudentSession>): StudentProgress {
  return {
    name: student?.name?.trim() || undefined,
    classCode: student?.classCode?.trim().toUpperCase() || undefined,
    schoolCode: student?.schoolCode?.trim().toUpperCase() || undefined,
    completedStories: [],
    lastStoryId: 1,
    quizResults: {},
    dictationRecords: {},
    checkpointExams: {},
    pronunciationResults: {},
  };
}

export function safeJsonParse<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function getSchoolsRegistry(): SchoolRegistryEntry[] {
  let registry: SchoolRegistryEntry[] = [];
  try {
    const parsed = safeJsonParse<SchoolRegistryEntry[]>(localStorage.getItem(REGISTRY_KEY));
    if (Array.isArray(parsed)) registry = parsed;
  } catch {
    registry = [];
  }
  if (!registry.some((s) => (s.schoolCode || '').toUpperCase() === 'SCH-2026')) {
    registry = [
      {
        ...DEFAULT_SEED_SCHOOL,
        classes: DEFAULT_SEED_SCHOOL.classes.map((c) => ({ ...c })),
      },
      ...registry,
    ];
  }
  return registry;
}

export function saveSchoolsRegistry(registry: SchoolRegistryEntry[]): void {
  try {
    localStorage.setItem(REGISTRY_KEY, JSON.stringify(registry));
  } catch {
    // ignore storage quota
  }
}

export function loadTeacherData(): TeacherSchoolState | null {
  try {
    const parsed = safeJsonParse<TeacherSchoolState>(localStorage.getItem(SCHOOL_KEY));
    if (parsed) {
      if (!Array.isArray(parsed.classes)) parsed.classes = [];
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveTeacherData(data: TeacherSchoolState): void {
  try {
    localStorage.setItem(SCHOOL_KEY, JSON.stringify(data));
    if (data.schoolCode) {
      const registry = getSchoolsRegistry();
      const idx = registry.findIndex(
        (s) => (s.schoolCode || '').toUpperCase() === data.schoolCode.toUpperCase()
      );
      const entry: SchoolRegistryEntry = {
        aimag: data.aimag || 'Улаанбаатар',
        soum: data.soum || 'Сүхбаатар дүүрэг',
        schoolName: data.schoolName,
        schoolCode: data.schoolCode.toUpperCase(),
        teacherName: data.teacherName,
        classes: Array.isArray(data.classes) ? data.classes : [],
        ownerId: data.ownerId,
      };
      if (idx >= 0) {
        registry[idx] = entry;
      } else {
        registry.push(entry);
      }
      saveSchoolsRegistry(registry);
    }
  } catch {
    // ignore
  }
}

export function getEffectiveClasses(data: TeacherSchoolState | null): ClassItem[] {
  if (!data || !Array.isArray(data.classes)) return [];
  const deleted = new Set(
    (Array.isArray(data.deletedClassCodes) ? data.deletedClassCodes : []).map((c) =>
      String(c).toUpperCase()
    )
  );
  const seen = new Set<string>();
  const list: ClassItem[] = [];
  data.classes.forEach((c) => {
    if (c && c.classCode) {
      const code = c.classCode.toUpperCase();
      if (!seen.has(code) && !deleted.has(code)) {
        seen.add(code);
        list.push({
          className: c.className || code,
          classCode: code,
          levelLabel: c.levelLabel || '',
        });
      }
    }
  });
  return list;
}

export function loadActiveStudent(): StudentSession | null {
  try {
    const parsed = safeJsonParse<StudentSession>(localStorage.getItem(ACTIVE_STUDENT_KEY));
    if (parsed && parsed.name && parsed.classCode) {
      return {
        name: parsed.name.trim(),
        username: parsed.username ? parsed.username.trim() : undefined,
        classCode: parsed.classCode.trim().toUpperCase(),
        schoolCode: (parsed.schoolCode || 'SCH-2026').trim().toUpperCase(),
        className: parsed.className,
      };
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveActiveStudent(student: StudentSession | null): void {
  try {
    if (!student) {
      localStorage.removeItem(ACTIVE_STUDENT_KEY);
      return;
    }
    localStorage.setItem(ACTIVE_STUDENT_KEY, JSON.stringify(student));
  } catch {
    // ignore
  }
}

export function loadStudentProgressLocal(student: StudentSession | null): StudentProgress {
  if (!student || !student.name || !student.classCode) {
    return createEmptyProgress();
  }
  try {
    const parsed = safeJsonParse<StudentProgress>(
      localStorage.getItem(getProgressKey(student.name, student.classCode))
    );
    if (parsed) {
      return {
        ...createEmptyProgress(student),
        ...parsed,
        completedStories: Array.isArray(parsed.completedStories) ? parsed.completedStories : [],
        quizResults: parsed.quizResults || {},
        dictationRecords: parsed.dictationRecords || {},
        checkpointExams: parsed.checkpointExams || {},
        pronunciationResults: parsed.pronunciationResults || {},
      };
    }
  } catch {
    // ignore
  }
  return createEmptyProgress(student);
}

export function saveStudentProgressLocal(
  student: StudentSession | null,
  progress: StudentProgress
): void {
  if (!student || !student.name || !student.classCode) return;
  try {
    const payload: StudentProgress = {
      ...progress,
      name: student.name.trim(),
      classCode: student.classCode.trim().toUpperCase(),
      schoolCode: (student.schoolCode || progress.schoolCode || 'SCH-2026').trim().toUpperCase(),
    };
    localStorage.setItem(getProgressKey(student.name, student.classCode), JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export function normalizeProgressToSummary(rec: StudentProgress): StudentRecordSummary | null {
  if (!rec || !rec.name) return null;
  const classCode = (rec.classCode || '').trim().toUpperCase();
  const schoolCode = (rec.schoolCode || 'SCH-2026').trim().toUpperCase();
  const completedStories = Array.isArray(rec.completedStories) ? rec.completedStories : [];
  const completedCount = completedStories.length;

  let quizScore: number | null = null;
  let quizTotal: number | null = null;
  let quizPctSum = 0;
  let quizPctCount = 0;

  if (rec.quizResults && typeof rec.quizResults === 'object') {
    const qKeys = Object.keys(rec.quizResults);
    qKeys.forEach((k) => {
      const q = rec.quizResults[k];
      if (q && typeof q.score === 'number' && q.total > 0) {
        quizPctSum += (q.score / q.total) * 100;
        quizPctCount += 1;
      }
    });
    if (qKeys.length > 0) {
      const lastQ = rec.quizResults[qKeys[qKeys.length - 1]];
      if (lastQ && typeof lastQ.score === 'number') {
        quizScore = lastQ.score;
        quizTotal = lastQ.total || 4;
      }
    }
  }

  let mistakes: number | null = null;
  let accuracy: number | null = null;
  let submitted = false;
  let studentText = '';
  let diffItems: DictationRecord['diffItems'] = [];
  let storyLabel = 'Цээж бичиг хараахан илгээгээгүй';

  if (rec.dictationRecords && typeof rec.dictationRecords === 'object') {
    const dKeys = Object.keys(rec.dictationRecords).sort((a, b) => Number(a) - Number(b));
    for (let j = dKeys.length - 1; j >= 0; j--) {
      const d = rec.dictationRecords[dKeys[j]];
      if (d && d.submitted) {
        submitted = true;
        mistakes = typeof d.mistakes === 'number' ? d.mistakes : 0;
        accuracy = typeof d.accuracy === 'number' ? d.accuracy : null;
        studentText = d.studentText || '';
        diffItems = Array.isArray(d.diffItems) ? d.diffItems : [];
        storyLabel = `Эх #${dKeys[j]} · Сүүлд илгээсэн цээж бичиг`;
        break;
      }
    }
  }

  let pronCompletedCount = 0;
  let pronAttempts = 0;
  if (rec.pronunciationResults && typeof rec.pronunciationResults === 'object') {
    Object.values(rec.pronunciationResults).forEach((p) => {
      if (p) {
        if (p.completed) pronCompletedCount += 1;
        if (typeof p.attempts === 'number') pronAttempts += p.attempts;
      }
    });
  }

  return {
    name: rec.name.trim(),
    classCode,
    schoolCode,
    completed: completedCount,
    completedStories: completedStories.slice(),
    quizResults: rec.quizResults || {},
    pronunciationResults: rec.pronunciationResults || {},
    quizScore,
    quizTotal,
    quizAvgPct: quizPctCount > 0 ? Math.round(quizPctSum / quizPctCount) : null,
    checkpointExams: rec.checkpointExams || {},
    mistakes,
    accuracy,
    submitted,
    pronCompletedCount,
    pronAttempts,
    storyLabel,
    studentText,
    diffItems,
    lastStoryId: rec.lastStoryId || 1,
    isLive: true,
  };
}

export function collectStudentRecords(
  targetClassCode: string,
  cloudRecords: StudentProgress[] = []
): StudentRecordSummary[] {
  const filterCode = (targetClassCode || '').trim().toUpperCase();
  if (!filterCode) return [];

  const map = new Map<string, StudentRecordSummary>();

  // Cloud records first, then local overrides if fresher on client
  cloudRecords.forEach((rec) => {
    const recClass = (rec.classCode || '').trim().toUpperCase();
    if (recClass !== filterCode) return;
    const summary = normalizeProgressToSummary(rec);
    if (summary) {
      map.set(summary.name.toLowerCase(), summary);
    }
  });

  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PROGRESS_PREFIX)) continue;
      const rec = safeJsonParse<StudentProgress>(localStorage.getItem(key));
      if (!rec || !rec.name) continue;
      const recClassCode = (rec.classCode || '').trim().toUpperCase();
      if (recClassCode !== filterCode) continue;
      const summary = normalizeProgressToSummary(rec);
      if (summary) {
        const existing = map.get(summary.name.toLowerCase());
        if (!existing || summary.completed >= existing.completed) {
          map.set(summary.name.toLowerCase(), summary);
        }
      }
    }

    const activeSt = loadActiveStudent();
    if (activeSt && activeSt.classCode === filterCode) {
      const lowerName = activeSt.name.toLowerCase();
      if (!map.has(lowerName)) {
        const summary = normalizeProgressToSummary(createEmptyProgress(activeSt));
        if (summary) map.set(lowerName, summary);
      }
    }
  } catch {
    // ignore
  }

  return Array.from(map.values());
}

export function getAllLocalProgressRecords(): StudentProgress[] {
  const list: StudentProgress[] = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(PROGRESS_PREFIX)) continue;
      const rec = safeJsonParse<StudentProgress>(localStorage.getItem(key));
      if (rec && rec.name && rec.classCode) list.push(rec);
    }
  } catch {
    // ignore
  }
  return list;
}

export function collectAllSchools(
  cloudSchools: SchoolRegistryEntry[] = [],
  cloudProgress: StudentProgress[] = []
): AggregatedSchoolRow[] {
  const counts: Record<string, number> = {};
  const seenStudents = new Set<string>();

  const registerStudentCount = (rec: StudentProgress) => {
    if (!rec.schoolCode || !rec.name || !rec.classCode) return;
    const uniqueKey = `${rec.schoolCode.toUpperCase()}__${rec.classCode.toUpperCase()}__${rec.name.toLowerCase()}`;
    if (seenStudents.has(uniqueKey)) return;
    seenStudents.add(uniqueKey);
    const sc = rec.schoolCode.toUpperCase();
    counts[sc] = (counts[sc] || 0) + 1;
  };

  cloudProgress.forEach(registerStudentCount);
  getAllLocalProgressRecords().forEach(registerStudentCount);

  const map = new Map<string, AggregatedSchoolRow>();

  const upsertSchool = (entry: {
    aimag?: string;
    soum?: string;
    schoolName?: string;
    schoolCode?: string;
    teacherName?: string;
    classes?: ClassItem[];
  }) => {
    if (!entry || !entry.schoolCode) return;
    const sc = entry.schoolCode.toUpperCase();
    const existing = map.get(sc);
    const entryClasses = Array.isArray(entry.classes) ? entry.classes : [];
    const clsLabels = entryClasses.map((c) => `${c.className} (${c.classCode})`);

    if (existing) {
      existing.aimag = entry.aimag || existing.aimag;
      existing.soum = entry.soum || existing.soum;
      existing.schoolName = entry.schoolName || existing.schoolName;
      if (entry.teacherName && !existing.teachers.includes(entry.teacherName)) {
        existing.teachers.push(entry.teacherName);
      }
      entryClasses.forEach((c) => {
        if (!existing.classes.some((ec) => ec.classCode.toUpperCase() === c.classCode.toUpperCase())) {
          existing.classes.push(c);
          existing.classLabels.push(`${c.className} (${c.classCode})`);
        }
      });
    } else {
      map.set(sc, {
        schoolCode: sc,
        aimag: entry.aimag || 'Улаанбаатар',
        soum: entry.soum || 'Сүхбаатар дүүрэг',
        schoolName: entry.schoolName || sc,
        teachers: entry.teacherName ? [entry.teacherName] : [],
        classes: [...entryClasses],
        classLabels: clsLabels,
        studentsCount: counts[sc] || 0,
      });
    }
  };

  cloudSchools.forEach(upsertSchool);
  getSchoolsRegistry().forEach(upsertSchool);

  const activeTeacher = loadTeacherData();
  if (activeTeacher && activeTeacher.schoolCode) {
    upsertSchool(activeTeacher);
  }

  map.forEach((row, sc) => {
    row.studentsCount = counts[sc] || row.studentsCount;
  });

  return Array.from(map.values());
}

export function collectClassReports(
  schools: AggregatedSchoolRow[],
  cloudProgress: StudentProgress[] = []
): ClassComparisonRow[] {
  const rows: ClassComparisonRow[] = [];
  schools.forEach((school) => {
    const teacherName = school.teachers[0] || 'Багш';
    school.classes.forEach((cls) => {
      const students = collectStudentRecords(cls.classCode, cloudProgress);
      const studentCount = students.length;
      const avgCompleted =
        studentCount > 0
          ? Number(
              (students.reduce((sum, s) => sum + s.completed, 0) / studentCount).toFixed(1)
            )
          : 0;
      const quizStudents = students.filter((s) => s.quizAvgPct !== null);
      const avgQuizPct =
        quizStudents.length > 0
          ? Math.round(
              quizStudents.reduce((sum, s) => sum + (s.quizAvgPct || 0), 0) / quizStudents.length
            )
          : null;

      rows.push({
        schoolName: school.schoolName,
        schoolCode: school.schoolCode,
        aimag: school.aimag,
        className: cls.className,
        classCode: cls.classCode,
        teacherName,
        studentCount,
        avgCompleted,
        avgQuizPct,
      });
    });
  });
  return rows;
}

// ---------- FIRESTORE SYNC HELPERS ----------

function simpleHash(input: string): string {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) | 0;
  }
  return Math.abs(hash).toString(36);
}

export function makeProgressId(classCode: string, ownerId: string, name: string): string {
  const cleanClass = sanitizeCode(classCode, 'MN-0000').replace(/[^A-Z0-9-]/g, '');
  const cleanUid = ownerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24);
  const nameHash = simpleHash(name.trim().toLowerCase());
  return `${cleanClass}_${cleanUid}_${nameHash}`.slice(0, 128);
}

export async function syncSchoolToFirestore(
  school: {
    schoolCode: string;
    aimag: string;
    soum: string;
    schoolName: string;
    teacherName: string;
  },
  uid: string
): Promise<boolean> {
  const schoolCode = sanitizeCode(school.schoolCode);
  const ref = doc(db, 'schools', schoolCode);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const existingData = snap.data();
      await updateDoc(ref, {
        aimag: (school.aimag || existingData.aimag || 'Улаанбаатар').slice(0, 60),
        soum: (school.soum || existingData.soum || 'Сүхбаатар дүүрэг').slice(0, 80),
        schoolName: (school.schoolName || existingData.schoolName || schoolCode).slice(0, 120),
        teacherName: (school.teacherName || existingData.teacherName || 'Багш').slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        schoolCode,
        aimag: (school.aimag || 'Улаанбаатар').slice(0, 60),
        soum: (school.soum || 'Сүхбаатар дүүрэг').slice(0, 80),
        schoolName: (school.schoolName || schoolCode).slice(0, 120),
        teacherName: (school.teacherName || 'Багш').slice(0, 80),
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `schools/${schoolCode}`);
    return false;
  }
}

export async function syncClassToFirestore(
  school: {
    schoolCode: string;
    aimag: string;
    soum: string;
    schoolName: string;
    teacherName: string;
  },
  cls: ClassItem,
  uid: string
): Promise<boolean> {
  const schoolCode = sanitizeCode(school.schoolCode);
  const classCode = sanitizeCode(cls.classCode, 'MN-4A26');
  const schoolOk = await syncSchoolToFirestore(school, uid);
  if (!schoolOk) return false;

  const ref = doc(db, 'classes', classCode);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        className: (cls.className || classCode).slice(0, 120),
        teacherName: (school.teacherName || 'Багш').slice(0, 80),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        classCode,
        className: (cls.className || classCode).slice(0, 120),
        schoolCode,
        teacherName: (school.teacherName || 'Багш').slice(0, 80),
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `classes/${classCode}`);
    return false;
  }
}

export async function deleteClassFromFirestore(classCode: string): Promise<boolean> {
  const code = sanitizeCode(classCode);
  const ref = doc(db, 'classes', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return true;
    await deleteDoc(ref);
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `classes/${code}`);
    return false;
  }
}

export async function lookupClassByCode(
  classCode: string
): Promise<{ classCode: string; className: string; schoolCode: string; ownerId: string } | null> {
  const code = sanitizeCode(classCode, '');
  if (!code) return null;
  const ref = doc(db, 'classes', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      classCode: String(data.classCode || code),
      className: String(data.className || code),
      schoolCode: String(data.schoolCode || 'SCH-2026'),
      ownerId: String(data.ownerId || ''),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `classes/${code}`);
    return null;
  }
}

export async function syncProgressToFirestore(
  student: StudentSession,
  progress: StudentProgress,
  uid: string
): Promise<boolean> {
  const classCode = sanitizeCode(student.classCode, 'MN-4A26');
  const classMeta = await lookupClassByCode(classCode);
  if (!classMeta || !classMeta.ownerId) {
    // Class doesn't exist in Firestore yet; skip cloud write gracefully while localStorage saves it.
    return false;
  }

  const progressId = makeProgressId(classCode, uid, student.name);
  const ref = doc(db, 'studentProgress', progressId);

  const sanitizedStories = Array.from(
    new Set(
      (Array.isArray(progress.completedStories) ? progress.completedStories : [])
        .map((n) => Math.floor(Number(n)))
        .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30)
    )
  ).slice(0, 30);

  const lastStoryId = Math.min(30, Math.max(1, Math.floor(Number(progress.lastStoryId || 1))));

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        name: student.name.trim().slice(0, 80),
        lastStoryId,
        completedStories: sanitizedStories,
        quizResults: progress.quizResults || {},
        dictationRecords: progress.dictationRecords || {},
        checkpointExams: progress.checkpointExams || {},
        pronunciationResults: progress.pronunciationResults || {},
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        progressId,
        ownerId: uid,
        teacherId: classMeta.ownerId,
        name: student.name.trim().slice(0, 80),
        classCode,
        schoolCode: sanitizeCode(classMeta.schoolCode || student.schoolCode || 'SCH-2026'),
        lastStoryId,
        completedStories: sanitizedStories,
        quizResults: progress.quizResults || {},
        dictationRecords: progress.dictationRecords || {},
        checkpointExams: progress.checkpointExams || {},
        pronunciationResults: progress.pronunciationResults || {},
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `studentProgress/${progressId}`);
    return false;
  }
}

export async function fetchUserSchoolsAndClasses(
  uid: string,
  isAdminUser = false
): Promise<SchoolRegistryEntry[]> {
  try {
    const schoolsQ = isAdminUser
      ? query(collection(db, 'schools'), limit(50))
      : query(collection(db, 'schools'), where('ownerId', '==', uid), limit(50));
    const classesQ = isAdminUser
      ? query(collection(db, 'classes'), limit(50))
      : query(collection(db, 'classes'), where('ownerId', '==', uid), limit(50));

    const [schoolsSnap, classesSnap] = await Promise.all([getDocs(schoolsQ), getDocs(classesQ)]);

    const classBySchool = new Map<string, ClassItem[]>();
    classesSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const sc = String(d.schoolCode || '').toUpperCase();
      if (!sc) return;
      const list = classBySchool.get(sc) || [];
      list.push({
        classCode: String(d.classCode || docSnap.id),
        className: String(d.className || d.classCode || docSnap.id),
      });
      classBySchool.set(sc, list);
    });

    const entries: SchoolRegistryEntry[] = [];
    schoolsSnap.forEach((docSnap) => {
      const d = docSnap.data();
      const sc = String(d.schoolCode || docSnap.id).toUpperCase();
      entries.push({
        schoolCode: sc,
        aimag: String(d.aimag || 'Улаанбаатар'),
        soum: String(d.soum || 'Сүхбаатар дүүрэг'),
        schoolName: String(d.schoolName || sc),
        teacherName: String(d.teacherName || 'Багш'),
        classes: classBySchool.get(sc) || [],
        ownerId: String(d.ownerId || ''),
      });
    });

    return entries;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'schools');
    return [];
  }
}

export async function fetchUserProgressList(
  uid: string,
  isAdminUser = false
): Promise<StudentProgress[]> {
  try {
    if (isAdminUser) {
      const snap = await getDocs(query(collection(db, 'studentProgress'), limit(50)));
      return snap.docs.map((d) => mapFirestoreProgress(d.data()));
    }

    const ownQ = query(collection(db, 'studentProgress'), where('ownerId', '==', uid), limit(50));
    const teacherQ = query(collection(db, 'studentProgress'), where('teacherId', '==', uid), limit(50));

    const [ownSnap, teacherSnap] = await Promise.all([getDocs(ownQ), getDocs(teacherQ)]);
    const byId = new Map<string, StudentProgress>();
    ownSnap.docs.forEach((d) => byId.set(d.id, mapFirestoreProgress(d.data())));
    teacherSnap.docs.forEach((d) => byId.set(d.id, mapFirestoreProgress(d.data())));
    return Array.from(byId.values());
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'studentProgress');
    return [];
  }
}

function mapFirestoreProgress(data: Record<string, unknown>): StudentProgress {
  const _ts = data.updatedAt as Timestamp | undefined;
  void _ts;
  return {
    name: typeof data.name === 'string' ? data.name : '',
    classCode: typeof data.classCode === 'string' ? data.classCode : '',
    schoolCode: typeof data.schoolCode === 'string' ? data.schoolCode : '',
    lastStoryId: typeof data.lastStoryId === 'number' ? data.lastStoryId : 1,
    completedStories: Array.isArray(data.completedStories)
      ? (data.completedStories as number[])
      : [],
    quizResults: (data.quizResults as Record<string, QuizResult>) || {},
    dictationRecords: (data.dictationRecords as Record<string, DictationRecord>) || {},
    checkpointExams: (data.checkpointExams as Record<string, CheckpointExamResult>) || {},
    pronunciationResults:
      (data.pronunciationResults as Record<string, PronunciationRecord>) || {},
    ownerId: typeof data.ownerId === 'string' ? data.ownerId : undefined,
    teacherId: typeof data.teacherId === 'string' ? data.teacherId : undefined,
  };
}
