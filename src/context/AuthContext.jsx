import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import { normalizeRole, ROLES } from '../utils/roles';
import {
  mergeFaculties,
  mergeGeneralTopics,
  mergeResearchFields,
} from '../data/academics';
import { DEFAULT_MAX_FILE_SIZE_MB } from '../utils/fileValidation';

// Static catalogs of faculties, general topics and research fields
const FACULTIES_LIST = mergeFaculties([], []);
const GENERAL_TOPICS_LIST = mergeGeneralTopics([]);
const RESEARCH_FIELDS_LIST = mergeResearchFields([]);
const PLATFORM_SETTINGS = {
  maxFileSizeMb: DEFAULT_MAX_FILE_SIZE_MB,
  requireApproval: false,
  allowRegistrations: true,
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [bookmarksMap, setBookmarksMap] = useState({});
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setUserProfile(null);
        setBookmarksMap({});
        setUnreadNotifications(0);
        setCheckingAuth(false);
      }
    });

    return () => {
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!user) return;

    const userRef = doc(db, 'users', user.uid);
    const unsubProfile = onSnapshot(
      userRef,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          setUserProfile({
            uid: user.uid,
            ...data,
            role: normalizeRole(data.role),
            accountStatus: data.accountStatus || 'active',
          });
        } else {
          const fallback = {
            username: user.displayName || user.email?.split('@')[0] || 'Student',
            email: user.email || '',
            bio: '',
            linkedin: '',
            faculty: '',
            department: '',
            role: ROLES.STUDENT,
            accountStatus: 'active',
            createdAt: serverTimestamp(),
          };
          try {
            await setDoc(userRef, fallback, { merge: true });
          } catch (e) {
            console.warn('Could not initialize user doc:', e.message);
          }
          setUserProfile({ uid: user.uid, ...fallback });
        }
        setCheckingAuth(false);
      },
      () => {
        setUserProfile({
          uid: user.uid,
          username: user.displayName || user.email,
          email: user.email,
          role: ROLES.STUDENT,
          accountStatus: 'active',
        });
        setCheckingAuth(false);
      }
    );

    const unsubBookmarks = onSnapshot(
      collection(db, 'users', user.uid, 'bookmarks'),
      (snap) => {
        const map = {};
        snap.docs.forEach((d) => {
          map[d.id] = { id: d.id, ...d.data() };
        });
        setBookmarksMap(map);
      },
      () => setBookmarksMap({})
    );

    const unsubNotifs = onSnapshot(
      query(collection(db, 'notifications'), where('recipientId', '==', user.uid)),
      (snap) => {
        setUnreadNotifications(snap.docs.filter((d) => !d.data().isRead).length);
      },
      () => setUnreadNotifications(0)
    );

    return () => {
      unsubProfile();
      unsubBookmarks();
      unsubNotifs();
    };
  }, [user]);

  const role = normalizeRole(userProfile?.role);
  const isSuspended =
    userProfile?.accountStatus === 'suspended' ||
    userProfile?.accountStatus === 'banned';

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        checkingAuth,
        role,
        isSuspended,
        bookmarksMap,
        unreadNotifications,
        facultiesList: FACULTIES_LIST,
        generalTopicsList: GENERAL_TOPICS_LIST,
        researchFieldsList: RESEARCH_FIELDS_LIST,
        platformSettings: PLATFORM_SETTINGS,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
