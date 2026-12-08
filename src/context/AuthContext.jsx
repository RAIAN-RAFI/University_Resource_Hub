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
import { isAdminRole, normalizeRole, ROLES } from '../utils/roles';
import {
  mergeFaculties,
  mergeGeneralTopics,
  mergeResearchFields,
} from '../data/academics';
import { DEFAULT_MAX_FILE_SIZE_MB } from '../utils/fileValidation';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [userProfile, setUserProfile] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [bookmarksMap, setBookmarksMap] = useState({});
  const [unreadNotifications, setUnreadNotifications] = useState(0);

  // Configurable catalog collections managed by Admin
  const [customFaculties, setCustomFaculties] = useState([]);
  const [customDepartments, setCustomDepartments] = useState([]);
  const [customTopics, setCustomTopics] = useState([]);
  const [customFields, setCustomFields] = useState([]);
  const [platformSettings, setPlatformSettings] = useState({
    maxFileSizeMb: DEFAULT_MAX_FILE_SIZE_MB,
    requireApproval: false,
    allowRegistrations: true,
  });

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

    const unsubFac = onSnapshot(collection(db, 'faculties'), (s) => {
      setCustomFaculties(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    const unsubDept = onSnapshot(collection(db, 'departments'), (s) => {
      setCustomDepartments(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    const unsubTopics = onSnapshot(collection(db, 'generalTopics'), (s) => {
      setCustomTopics(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    const unsubFields = onSnapshot(collection(db, 'researchFields'), (s) => {
      setCustomFields(s.docs.map((d) => ({ id: d.id, ...d.data() })));
    }, () => {});
    const unsubSettings = onSnapshot(doc(db, 'settings', 'platform'), (s) => {
      if (s.exists()) {
        setPlatformSettings((prev) => ({ ...prev, ...s.data() }));
      }
    }, () => {});

    return () => {
      unsubAuth();
      unsubFac();
      unsubDept();
      unsubTopics();
      unsubFields();
      unsubSettings();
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
  const isAdmin = isAdminRole(userProfile);

  const facultiesList = mergeFaculties(customFaculties, customDepartments);
  const generalTopicsList = mergeGeneralTopics(customTopics);
  const researchFieldsList = mergeResearchFields(customFields);

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        checkingAuth,
        role,
        isAdmin,
        isSuspended,
        bookmarksMap,
        unreadNotifications,
        facultiesList,
        generalTopicsList,
        researchFieldsList,
        platformSettings,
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
