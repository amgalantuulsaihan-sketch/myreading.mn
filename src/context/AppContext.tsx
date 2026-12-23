import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, googleProvider, testConnection } from '../firebase';
import type {
  AppPage,
  SchoolRegistryEntry,
  StudentProgress,
  StudentSession,
  TeacherSchoolState,
} from '../types';
import {
  collectAllSchools,
  collectClassReports,
  createEmptyProgress,
  deleteClassFromFirestore,
  fetchUserProgressList,
  fetchUserSchoolsAndClasses,
  loadActiveStudent,
  loadStudentProgressLocal,
  loadTeacherData,
  saveActiveStudent,
  saveStudentProgressLocal,
  saveTeacherData,
  syncClassToFirestore,
  syncProgressToFirestore,
  syncSchoolToFirestore,
  type AggregatedSchoolRow,
  type ClassComparisonRow,
} from '../utils/storage';

const ADMIN_EMAIL = 'amgalantuulsaihan@gmail.com';

const VALID_PAGES: AppPage[] = [
  'home',
  'class-entry',
  'levels',
  'reading-practice',
  'checkpoint-exam',
  'class-progress',
  'teacher-dashboard',
  'admin-overview',
];

function parseLocationState(): { page: AppPage; storyId: number; examId: number } {
  const params = new URLSearchParams(window.location.search);
  const rawPage = params.get('page') as AppPage | null;
  const page: AppPage = rawPage && VALID_PAGES.includes(rawPage) ? rawPage : 'home';
  const rawStory = parseInt(params.get('story') || '', 10);
  const rawExam = parseInt(params.get('exam') || '', 10);
  return {
    page,
    storyId: !Number.isNaN(rawStory) && rawStory >= 1 && rawStory <= 30 ? rawStory : 1,
    examId: !Number.isNaN(rawExam) && rawExam >= 1 && rawExam <= 6 ? rawExam : 1,
  };
}

interface NavigateOptions {
  storyId?: number;
  examId?: number;
}

interface AppContextValue {
  currentPage: AppPage;
  selectedStoryId: number;
  selectedExamId: number;
  navigate: (page: AppPage, opts?: NavigateOptions) => void;
  setSelectedStoryId: (storyId: number) => void;
  setSelectedExamId: (examId: number) => void;

  // Auth
  authReady: boolean;
  firebaseUser: User | null;
  isAdmin: boolean;
  authBusy: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutGoogle: () => Promise<void>;

  // App Domain State
  teacherSchool: TeacherSchoolState | null;
  activeStudent: StudentSession | null;
  activeProgress: StudentProgress;
  cloudSchools: SchoolRegistryEntry[];
  cloudProgress: StudentProgress[];
  allSchools: AggregatedSchoolRow[];
  classReports: ClassComparisonRow[];

  // Actions
  updateTeacherSchool: (next: TeacherSchoolState) => void;
  logoutTeacher: () => void;
  syncTeacherSchoolToCloud: (next: TeacherSchoolState) => Promise<void>;
  syncTeacherClassToCloud: (next: TeacherSchoolState, classCode: string) => Promise<void>;
  deleteTeacherClass: (classCode: string) => Promise<void>;
  setStudentSessionAndProgress: (student: StudentSession | null, progress?: StudentProgress) => void;
  logoutStudent: () => void;
  updateActiveProgress: (updater: (prev: StudentProgress) => StudentProgress) => void;
  refreshCloudData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const initialLoc = parseLocationState();
  const [currentPage, setCurrentPage] = useState<AppPage>(initialLoc.page);
  const [selectedStoryId, setSelectedStoryIdState] = useState<number>(initialLoc.storyId);
  const [selectedExamId, setSelectedExamIdState] = useState<number>(initialLoc.examId);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [teacherSchool, setTeacherSchool] = useState<TeacherSchoolState | null>(() => loadTeacherData());
  const [activeStudent, setActiveStudent] = useState<StudentSession | null>(() => loadActiveStudent());
  const [activeProgress, setActiveProgress] = useState<StudentProgress>(() =>
    loadStudentProgressLocal(loadActiveStudent())
  );

  const [cloudSchools, setCloudSchools] = useState<SchoolRegistryEntry[]>([]);
  const [cloudProgress, setCloudProgress] = useState<StudentProgress[]>([]);
  const [storageTick, setStorageTick] = useState(0);

  const syncUrl = useCallback((page: AppPage, storyId: number, examId: number) => {
    const params = new URLSearchParams();
    if (page !== 'home') params.set('page', page);
    if (page === 'reading-practice') params.set('story', String(storyId));
    if (page === 'checkpoint-exam') params.set('exam', String(examId));
    const qs = params.toString();
    const nextUrl = qs ? `?${qs}` : window.location.pathname;
    try {
      window.history.pushState({ page, storyId, examId }, '', nextUrl);
    } catch {
      // ignore
    }
  }, []);

  const navigate = useCallback(
    (page: AppPage, opts?: NavigateOptions) => {
      const rawNextStory =
        opts?.storyId !== undefined
          ? opts.storyId
          : activeProgress.lastStoryId || selectedStoryId;
      const nextStory = Math.max(1, Math.min(30, rawNextStory));
      const nextExam =
        opts?.examId !== undefined ? Math.max(1, Math.min(6, opts.examId)) : Math.max(1, Math.min(6, selectedExamId));

      setCurrentPage(page);
      setSelectedStoryIdState(nextStory);
      if (opts?.examId !== undefined) setSelectedExamIdState(nextExam);
      syncUrl(page, nextStory, nextExam);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [activeProgress.lastStoryId, selectedExamId, selectedStoryId, syncUrl]
  );

  const setSelectedStoryId = useCallback(
    (storyId: number) => {
      const clamped = Math.max(1, Math.min(30, storyId));
      setSelectedStoryIdState(clamped);
      if (currentPage === 'reading-practice') {
        syncUrl('reading-practice', clamped, selectedExamId);
      }
    },
    [currentPage, selectedExamId, syncUrl]
  );

  const setSelectedExamId = useCallback(
    (examId: number) => {
      const clamped = Math.max(1, Math.min(6, examId));
      setSelectedExamIdState(clamped);
      if (currentPage === 'checkpoint-exam') {
        syncUrl('checkpoint-exam', selectedStoryId, clamped);
      }
    },
    [currentPage, selectedStoryId, syncUrl]
  );

  useEffect(() => {
    const onPopState = () => {
      const loc = parseLocationState();
      setCurrentPage(loc.page);
      setSelectedStoryIdState(loc.storyId);
      setSelectedExamIdState(loc.examId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshCloudDataForUser = useCallback(async (user: User | null, adminFlag: boolean) => {
    if (!user) {
      setCloudSchools([]);
      setCloudProgress([]);
      return;
    }
    const [schoolsList, progressList] = await Promise.all([
      fetchUserSchoolsAndClasses(user.uid, adminFlag),
      fetchUserProgressList(user.uid, adminFlag),
    ]);
    setCloudSchools(schoolsList);
    setCloudProgress(progressList);
  }, []);

  const refreshCloudData = useCallback(async () => {
    await refreshCloudDataForUser(firebaseUser, isAdmin);
  }, [firebaseUser, isAdmin, refreshCloudDataForUser]);

  useEffect(() => {
    void testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      let adminFlag = false;
      if (user) {
        if (user.emailVerified && user.email === ADMIN_EMAIL) {
          adminFlag = true;
        } else {
          try {
            const adminSnap = await getDoc(doc(db, 'admins', user.uid));
            adminFlag = adminSnap.exists();
          } catch {
            adminFlag = false;
          }
        }
      }
      setIsAdmin(adminFlag);
      setAuthReady(true);
      await refreshCloudDataForUser(user, adminFlag);
    });
    return () => unsub();
  }, [refreshCloudDataForUser]);

  const signInWithGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Нэвтрэх үед алдаа гарлаа';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Google бүртгэлээр нэвтэрч чадсангүй. Дахин оролдоно уу.');
      }
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const signOutGoogle = useCallback(async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOut(auth);
    } finally {
      setAuthBusy(false);
    }
  }, []);

  const updateTeacherSchool = useCallback((next: TeacherSchoolState) => {
    saveTeacherData(next);
    setTeacherSchool({ ...next });
    setStorageTick((t) => t + 1);
  }, []);

  const logoutTeacher = useCallback(() => {
    const latest = loadTeacherData();
    if (latest) {
      const next = { ...latest, loggedIn: false };
      saveTeacherData(next);
      setTeacherSchool(next);
    } else {
      setTeacherSchool(null);
    }
    setStorageTick((t) => t + 1);
  }, []);

  const syncTeacherSchoolToCloud = useCallback(
    async (next: TeacherSchoolState) => {
      if (!authReady || !firebaseUser || !firebaseUser.emailVerified || !next.schoolCode) return;
      await syncSchoolToFirestore(
        {
          schoolCode: next.schoolCode,
          aimag: next.aimag,
          soum: next.soum,
          schoolName: next.schoolName,
          teacherName: next.teacherName,
        },
        firebaseUser.uid
      );
      await refreshCloudDataForUser(firebaseUser, isAdmin);
    },
    [authReady, firebaseUser, isAdmin, refreshCloudDataForUser]
  );

  const syncTeacherClassToCloud = useCallback(
    async (next: TeacherSchoolState, classCode: string) => {
      if (!authReady || !firebaseUser || !firebaseUser.emailVerified || !next.schoolCode) return;
      const cls = next.classes.find(
        (c) => c.classCode.toUpperCase() === classCode.toUpperCase()
      );
      if (!cls) return;
      await syncClassToFirestore(
        {
          schoolCode: next.schoolCode,
          aimag: next.aimag,
          soum: next.soum,
          schoolName: next.schoolName,
          teacherName: next.teacherName,
        },
        cls,
        firebaseUser.uid
      );
      await refreshCloudDataForUser(firebaseUser, isAdmin);
    },
    [authReady, firebaseUser, isAdmin, refreshCloudDataForUser]
  );

  const deleteTeacherClass = useCallback(
    async (classCode: string) => {
      const upper = classCode.toUpperCase();
      const latest = loadTeacherData();
      if (!latest) return;
      const deleted = Array.isArray(latest.deletedClassCodes)
        ? latest.deletedClassCodes.slice()
        : [];
      if (!deleted.includes(upper)) deleted.push(upper);
      const nextClasses = (Array.isArray(latest.classes) ? latest.classes : []).filter(
        (c) => (c.classCode || '').toUpperCase() !== upper
      );
      const nextActive = nextClasses[0];
      const updated: TeacherSchoolState = {
        ...latest,
        classes: nextClasses,
        deletedClassCodes: deleted,
        className:
          (latest.classCode || '').toUpperCase() === upper
            ? nextActive?.className || ''
            : latest.className,
        classCode:
          (latest.classCode || '').toUpperCase() === upper
            ? nextActive?.classCode || ''
            : latest.classCode,
      };
      updateTeacherSchool(updated);
      if (authReady && firebaseUser && firebaseUser.emailVerified) {
        await deleteClassFromFirestore(upper);
        await refreshCloudDataForUser(firebaseUser, isAdmin);
      }
    },
    [authReady, firebaseUser, isAdmin, refreshCloudDataForUser, updateTeacherSchool]
  );

  const setStudentSessionAndProgress = useCallback(
    (student: StudentSession | null, overrideProgress?: StudentProgress) => {
      saveActiveStudent(student);
      setActiveStudent(student);
      if (!student) {
        setActiveProgress(createEmptyProgress());
        setStorageTick((t) => t + 1);
        return;
      }
      const nextProg = overrideProgress || loadStudentProgressLocal(student);
      saveStudentProgressLocal(student, nextProg);
      setActiveProgress(nextProg);
      setStorageTick((t) => t + 1);

      if (authReady && firebaseUser && firebaseUser.emailVerified) {
        void syncProgressToFirestore(student, nextProg, firebaseUser.uid);
      }
    },
    [authReady, firebaseUser]
  );

  const logoutStudent = useCallback(() => {
    saveActiveStudent(null);
    setActiveStudent(null);
    setActiveProgress(createEmptyProgress());
    setStorageTick((t) => t + 1);
  }, []);

  const updateActiveProgress = useCallback(
    (updater: (prev: StudentProgress) => StudentProgress) => {
      setActiveProgress((prev) => {
        const next = updater(prev);
        if (activeStudent) {
          saveStudentProgressLocal(activeStudent, next);
          setStorageTick((t) => t + 1);
          if (authReady && firebaseUser && firebaseUser.emailVerified) {
            void syncProgressToFirestore(activeStudent, next, firebaseUser.uid);
          }
        }
        return next;
      });
    },
    [activeStudent, authReady, firebaseUser]
  );

  const allSchools = useMemo(() => {
    void storageTick;
    return collectAllSchools(cloudSchools, cloudProgress);
  }, [cloudSchools, cloudProgress, storageTick]);

  const classReports = useMemo(() => {
    return collectClassReports(allSchools, cloudProgress);
  }, [allSchools, cloudProgress]);

  const value: AppContextValue = {
    currentPage,
    selectedStoryId,
    selectedExamId,
    navigate,
    setSelectedStoryId,
    setSelectedExamId,
    authReady,
    firebaseUser,
    isAdmin,
    authBusy,
    authError,
    signInWithGoogle,
    signOutGoogle,
    teacherSchool,
    activeStudent,
    activeProgress,
    cloudSchools,
    cloudProgress,
    allSchools,
    classReports,
    updateTeacherSchool,
    logoutTeacher,
    syncTeacherSchoolToCloud,
    syncTeacherClassToCloud,
    deleteTeacherClass,
    setStudentSessionAndProgress,
    logoutStudent,
    updateActiveProgress,
    refreshCloudData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
