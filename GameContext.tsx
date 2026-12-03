import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import {
  buildAuthHandle,
  extractInviteToken,
  validateDareText,
  validateFullName,
  validateUsername,
  VALIDATION_LIMITS,
} from '../lib/validation';
import type {
  DareSecret,
  GameConfig,
  GameRoster,
  InviteLink,
  ParticipantProfile,
  PrivateAssignment,
  PublicDare,
} from '../types/game';

interface GameContextValue {
  authReady: boolean;
  firebaseUser: User | null;
  gameConfig: GameConfig | null;
  gameConfigLoaded: boolean;
  roster: GameRoster | null;
  profile: ParticipantProfile | null;
  isAdmin: boolean;
  assignment: PrivateAssignment | null;
  dares: PublicDare[];
  myDareIds: Set<string>;
  invites: InviteLink[];
  activeInviteToken: string | null;
  emailPasswordNotEnabled: boolean;
  clearEmailPasswordWarning: () => void;
  validateInviteToken: (rawToken: string) => Promise<{ valid: boolean; token: string }>;
  initializeGameAsOrganizer: (params: {
    fullName: string;
    username: string;
    password?: string;
    useGoogle: boolean;
    alsoJoinAsParticipant: boolean;
  }) => Promise<{ inviteToken: string }>;
  registerParticipant: (params: {
    fullName: string;
    username: string;
    password?: string;
    inviteToken: string;
    useGoogle: boolean;
  }) => Promise<void>;
  loginWithUsername: (username: string, password: string) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  revealMyChrisChild: () => Promise<void>;
  postDare: (description: string) => Promise<void>;
  deleteOwnDare: (dareId: string) => Promise<void>;
  reportDare: (dareId: string, reason: string) => Promise<void>;
  fetchAllAssignmentsForAdmin: () => Promise<PrivateAssignment[]>;
  fetchDareSenderForAdmin: (dareId: string) => Promise<DareSecret | null>;
  adminRemoveDare: (dareId: string) => Promise<void>;
  adminToggleDareBoard: (open: boolean) => Promise<void>;
  adminArchiveOldDares: () => Promise<number>;
  adminRegenerateInvite: () => Promise<string>;
  adminResetAndReassign: () => Promise<{ archivedDaresCount: number }>;
}

const GameContext = createContext<GameContextValue | null>(null);

function generateRandomToken(length = 24): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789_-';
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => chars[b % chars.length]).join('');
}

function generateId(prefix: string): string {
  return `${prefix}_${generateRandomToken(16)}`;
}

function mapAuthError(err: unknown): { message: string; isOperationNotAllowed: boolean } {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return {
      message:
        'Email/Password sign-in is not enabled yet in Firebase Console. Enable it in Firebase Authentication Providers, or use Google Sign-In below.',
      isOperationNotAllowed: true,
    };
  }
  if (code === 'auth/email-already-in-use') {
    return {
      message: 'That username is already registered. Please log in instead.',
      isOperationNotAllowed: false,
    };
  }
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return {
      message: 'Incorrect username or password. Please try again.',
      isOperationNotAllowed: false,
    };
  }
  if (code === 'auth/weak-password') {
    return {
      message: 'Password must be at least 6 characters long.',
      isOperationNotAllowed: false,
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      message: 'Sign-in window was closed before completing.',
      isOperationNotAllowed: false,
    };
  }
  return {
    message: err instanceof Error ? err.message : 'Authentication failed.',
    isOperationNotAllowed: false,
  };
}

export function GameProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [gameConfig, setGameConfig] = useState<GameConfig | null>(null);
  const [gameConfigLoaded, setGameConfigLoaded] = useState(false);
  const [roster, setRoster] = useState<GameRoster | null>(null);
  const [profile, setProfile] = useState<ParticipantProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [assignment, setAssignment] = useState<PrivateAssignment | null>(null);
  const [dares, setDares] = useState<PublicDare[]>([]);
  const [myDareIds, setMyDareIds] = useState<Set<string>>(new Set());
  const [invites, setInvites] = useState<InviteLink[]>([]);
  const [emailPasswordNotEnabled, setEmailPasswordNotEnabled] = useState(false);
  const assignmentTriggerRef = useRef(false);

  const clearEmailPasswordWarning = useCallback(() => {
    setEmailPasswordNotEnabled(false);
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setIsAdmin(false);
        setAssignment(null);
        setDares([]);
        setMyDareIds(new Set());
        setInvites([]);
        setRoster(null);
      }
    });
    return () => unsub();
  }, []);

  // Public singleton /config/game listener for homepage counter
  useEffect(() => {
    const configRef = doc(db, 'config', 'game');
    const unsub = onSnapshot(
      configRef,
      (snap) => {
        if (snap.exists()) {
          setGameConfig(snap.data() as GameConfig);
        } else {
          setGameConfig(null);
        }
        setGameConfigLoaded(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'config/game');
      }
    );
    return () => unsub();
  }, []);

  // Trigger server-side assignment generation if 6/6 registered and not yet assigned
  useEffect(() => {
    if (
      authReady &&
      firebaseUser &&
      gameConfig &&
      gameConfig.participantCount === 6 &&
      !gameConfig.assignmentsGenerated &&
      !assignmentTriggerRef.current
    ) {
      assignmentTriggerRef.current = true;
      firebaseUser
        .getIdToken()
        .then((idToken) =>
          fetch('/api/game/generate-assignments', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${idToken}`,
              'Content-Type': 'application/json',
            },
          })
        )
        .catch(() => {
          assignmentTriggerRef.current = false;
        });
    }
    if (gameConfig && !gameConfig.assignmentsGenerated && gameConfig.participantCount < 6) {
      assignmentTriggerRef.current = false;
    }
  }, [authReady, firebaseUser, gameConfig]);

  // Authenticated user subscriptions
  useEffect(() => {
    if (!authReady || !firebaseUser) return;

    const uid = firebaseUser.uid;
    let cancelled = false;

    // Check admin status via /admins/{uid} or verified organizer email
    const checkAdmin = async () => {
      try {
        if (
          firebaseUser.email === 'kathyprasannajere@gmail.com' &&
          firebaseUser.emailVerified
        ) {
          if (!cancelled) setIsAdmin(true);
          return;
        }
        const adminSnap = await getDoc(doc(db, 'admins', uid));
        if (!cancelled) {
          setIsAdmin(adminSnap.exists());
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `admins/${uid}`);
      }
    };
    void checkAdmin();

    const unsubAdmin = onSnapshot(
      doc(db, 'admins', uid),
      (snap) => {
        if (snap.exists()) {
          setIsAdmin(true);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `admins/${uid}`);
      }
    );

    const unsubProfile = onSnapshot(
      doc(db, 'participants', uid),
      (snap) => {
        setProfile(snap.exists() ? (snap.data() as ParticipantProfile) : null);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `participants/${uid}`);
      }
    );

    const unsubRoster = onSnapshot(
      doc(db, 'config', 'roster'),
      (snap) => {
        setRoster(snap.exists() ? (snap.data() as GameRoster) : null);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, 'config/roster');
      }
    );

    const unsubAssignment = onSnapshot(
      doc(db, 'assignments', uid),
      (snap) => {
        setAssignment(snap.exists() ? (snap.data() as PrivateAssignment) : null);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `assignments/${uid}`);
      }
    );

    const daresQuery = query(
      collection(db, 'dares'),
      where('senderLabel', '==', 'Your Secret Chris Mom')
    );
    const unsubDares = onSnapshot(
      daresQuery,
      (snap) => {
        const items = snap.docs
          .map((d) => d.data() as PublicDare)
          .filter((d) => d.status !== 'removed');
        items.sort((a, b) => {
          const tA = a.createdAt?.toMillis?.() ?? 0;
          const tB = b.createdAt?.toMillis?.() ?? 0;
          return tB - tA;
        });
        setDares(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'dares');
      }
    );

    const mySecretsQuery = query(
      collection(db, 'dareSecrets'),
      where('senderId', '==', uid)
    );
    const unsubSecrets = onSnapshot(
      mySecretsQuery,
      (snap) => {
        setMyDareIds(new Set(snap.docs.map((d) => d.id)));
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'dareSecrets');
      }
    );

    return () => {
      cancelled = true;
      unsubAdmin();
      unsubProfile();
      unsubRoster();
      unsubAssignment();
      unsubDares();
      unsubSecrets();
    };
  }, [authReady, firebaseUser]);

  // Admin invites subscription
  useEffect(() => {
    if (!authReady || !firebaseUser || !isAdmin) {
      setInvites([]);
      return;
    }
    const invitesQuery = query(
      collection(db, 'invites'),
      where('createdBy', '==', firebaseUser.uid)
    );
    const unsub = onSnapshot(
      invitesQuery,
      (snap) => {
        const list = snap.docs.map((d) => d.data() as InviteLink);
        list.sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setInvites(list);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'invites');
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser, isAdmin]);

  const activeInviteToken = useMemo(() => {
    const active = invites.find((i) => i.active);
    return active?.inviteToken ?? null;
  }, [invites]);

  const validateInviteToken = useCallback(async (rawToken: string) => {
    const token = extractInviteToken(rawToken);
    if (
      token.length < VALIDATION_LIMITS.INVITE_TOKEN_MIN ||
      token.length > VALIDATION_LIMITS.INVITE_TOKEN_MAX ||
      !VALIDATION_LIMITS.ID_PATTERN.test(token)
    ) {
      return { valid: false, token };
    }
    try {
      const snap = await getDoc(doc(db, 'invites', token));
      return {
        valid: snap.exists() && Boolean((snap.data() as InviteLink).active),
        token,
      };
    } catch {
      return { valid: false, token };
    }
  }, []);

  const initializeGameAsOrganizer = useCallback(
    async ({
      fullName,
      username,
      password,
      useGoogle,
      alsoJoinAsParticipant,
    }: {
      fullName: string;
      username: string;
      password?: string;
      useGoogle: boolean;
      alsoJoinAsParticipant: boolean;
    }) => {
      if (alsoJoinAsParticipant) {
        const nameErr = validateFullName(fullName);
        if (nameErr) throw new Error(nameErr);
        const userErr = validateUsername(username);
        if (userErr) throw new Error(userErr);
      }

      const usernameLower = username.trim().toLowerCase();
      let activeUser = auth.currentUser;
      let createdFreshAuthUser = false;

      try {
        if (useGoogle) {
          if (!activeUser || activeUser.isAnonymous) {
            const cred = await signInWithPopup(auth, googleProvider);
            activeUser = cred.user;
          }
        } else {
          if (!password || password.length < VALIDATION_LIMITS.PASSWORD_MIN) {
            throw new Error(`Password must be at least ${VALIDATION_LIMITS.PASSWORD_MIN} characters.`);
          }
          const authHandle = buildAuthHandle(usernameLower);
          const cred = await createUserWithEmailAndPassword(auth, authHandle, password);
          activeUser = cred.user;
          createdFreshAuthUser = true;
        }
      } catch (err) {
        const mapped = mapAuthError(err);
        if (mapped.isOperationNotAllowed) setEmailPasswordNotEnabled(true);
        throw new Error(mapped.message);
      }

      if (!activeUser) {
        throw new Error('Could not complete sign-in.');
      }

      const uid = activeUser.uid;
      const inviteToken = generateRandomToken(24);

      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'admins', uid), {
          uid,
          assignedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'config', 'game'), {
          participantCount: 0,
          maxParticipants: 6,
          registrationClosed: false,
          assignmentsGenerated: false,
          generationId: '',
          dareBoardOpen: true,
          resetCount: 0,
          resetNotificationMessage: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'config', 'roster'), {
          members: [],
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'invites', inviteToken), {
          inviteToken,
          active: true,
          createdBy: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
        setIsAdmin(true);

        if (alsoJoinAsParticipant) {
          const cleanName = fullName.trim();
          const cleanUsername = username.trim();
          await runTransaction(db, async (tx) => {
            const gameRef = doc(db, 'config', 'game');
            const rosterRef = doc(db, 'config', 'roster');
            const unameRef = doc(db, 'usernames', usernameLower);
            const partRef = doc(db, 'participants', uid);

            const [gSnap, rSnap, uSnap] = await Promise.all([
              tx.get(gameRef),
              tx.get(rosterRef),
              tx.get(unameRef),
            ]);
            if (uSnap.exists()) {
              throw new Error('That username is already taken.');
            }
            const gData = gSnap.data() as GameConfig;
            const members = (rSnap.data() as GameRoster).members || [];

            tx.set(unameRef, {
              usernameLower,
              uid,
              authHandle: buildAuthHandle(usernameLower),
              createdAt: serverTimestamp(),
            });
            tx.set(partRef, {
              uid,
              fullName: cleanName,
              username: cleanUsername,
              inviteToken,
              isOrganizer: true,
              registeredAt: serverTimestamp(),
            });
            tx.update(rosterRef, {
              members: [
                ...members,
                {
                  uid,
                  fullName: cleanName,
                  username: cleanUsername,
                  isOrganizer: true,
                },
              ],
              updatedAt: serverTimestamp(),
            });
            tx.update(gameRef, {
              participantCount: gData.participantCount + 1,
              registrationClosed: gData.participantCount + 1 >= 6,
              updatedAt: serverTimestamp(),
            });
          });
        }

        return { inviteToken };
      } catch (error) {
        if (createdFreshAuthUser && auth.currentUser) {
          await auth.currentUser.delete().catch(() => {});
        }
        handleFirestoreError(error, OperationType.WRITE, 'config/game');
      }
    },
    []
  );

  const registerParticipant = useCallback(
    async ({
      fullName,
      username,
      password,
      inviteToken,
      useGoogle,
    }: {
      fullName: string;
      username: string;
      password?: string;
      inviteToken: string;
      useGoogle: boolean;
    }) => {
      const nameErr = validateFullName(fullName);
      if (nameErr) throw new Error(nameErr);
      const userErr = validateUsername(username);
      if (userErr) throw new Error(userErr);

      const cleanName = fullName.trim();
      const cleanUsername = username.trim();
      const usernameLower = cleanUsername.toLowerCase();
      const cleanToken = extractInviteToken(inviteToken);

      // Check game capacity & invite before creating auth account
      const gameSnap = await getDoc(doc(db, 'config', 'game'));
      if (!gameSnap.exists()) {
        throw new Error('The organizer has not opened the Christmas family room yet.');
      }
      const gData = gameSnap.data() as GameConfig;
      if (gData.registrationClosed || gData.participantCount >= 6) {
        throw new Error('Our Christmas family is complete! All 6 members have arrived!');
      }

      const inviteCheck = await validateInviteToken(cleanToken);
      if (!inviteCheck.valid && !isAdmin) {
        throw new Error('This registration link is invalid or has expired. Ask the organizer for the latest invite link.');
      }

      const usernameSnap = await getDoc(doc(db, 'usernames', usernameLower));
      if (usernameSnap.exists()) {
        throw new Error('That username is already taken! Please choose a unique username.');
      }

      let activeUser = auth.currentUser;
      let createdFreshAuthUser = false;

      try {
        if (useGoogle) {
          if (!activeUser || activeUser.isAnonymous) {
            const cred = await signInWithPopup(auth, googleProvider);
            activeUser = cred.user;
          }
        } else {
          if (!password || password.length < VALIDATION_LIMITS.PASSWORD_MIN) {
            throw new Error(`Password must be at least ${VALIDATION_LIMITS.PASSWORD_MIN} characters.`);
          }
          const authHandle = buildAuthHandle(usernameLower);
          const cred = await createUserWithEmailAndPassword(auth, authHandle, password);
          activeUser = cred.user;
          createdFreshAuthUser = true;
        }
      } catch (err) {
        const mapped = mapAuthError(err);
        if (mapped.isOperationNotAllowed) setEmailPasswordNotEnabled(true);
        throw new Error(mapped.message);
      }

      if (!activeUser) {
        throw new Error('Could not complete authentication.');
      }

      const uid = activeUser.uid;
      let newCount = 0;

      try {
        await runTransaction(db, async (tx) => {
          const gameRef = doc(db, 'config', 'game');
          const rosterRef = doc(db, 'config', 'roster');
          const unameRef = doc(db, 'usernames', usernameLower);
          const partRef = doc(db, 'participants', uid);

          const [txGame, txRoster, txUname, txPart] = await Promise.all([
            tx.get(gameRef),
            tx.get(rosterRef),
            tx.get(unameRef),
            tx.get(partRef),
          ]);

          if (txPart.exists()) {
            throw new Error('You are already registered in this Christmas family!');
          }
          if (txUname.exists()) {
            throw new Error('That username was just claimed. Please choose another username.');
          }
          const currentGame = txGame.data() as GameConfig;
          if (currentGame.registrationClosed || currentGame.participantCount >= 6) {
            throw new Error('Our Christmas family is complete! All 6 members have arrived!');
          }

          const currentMembers = (txRoster.data() as GameRoster).members || [];
          newCount = currentGame.participantCount + 1;
          const organizerFlag =
            (activeUser.email === 'kathyprasannajere@gmail.com' && activeUser.emailVerified) ||
            isAdmin;

          tx.set(unameRef, {
            usernameLower,
            uid,
            authHandle: buildAuthHandle(usernameLower),
            createdAt: serverTimestamp(),
          });
          tx.set(partRef, {
            uid,
            fullName: cleanName,
            username: cleanUsername,
            inviteToken: cleanToken,
            isOrganizer: Boolean(organizerFlag),
            registeredAt: serverTimestamp(),
          });
          tx.update(rosterRef, {
            members: [
              ...currentMembers,
              {
                uid,
                fullName: cleanName,
                username: cleanUsername,
                isOrganizer: Boolean(organizerFlag),
              },
            ],
            updatedAt: serverTimestamp(),
          });
          tx.update(gameRef, {
            participantCount: newCount,
            registrationClosed: newCount >= 6,
            updatedAt: serverTimestamp(),
          });
        });
      } catch (err) {
        if (createdFreshAuthUser && auth.currentUser) {
          await auth.currentUser.delete().catch(() => {});
        }
        if (err instanceof Error && (
          err.message.includes('already') ||
          err.message.includes('complete')
        )) {
          throw err;
        }
        handleFirestoreError(err, OperationType.WRITE, `participants/${uid}`);
      }

      // Trigger server-side assignment generation immediately when 6th member registers
      if (newCount === 6) {
        const idToken = await activeUser.getIdToken(true);
        const resp = await fetch('/api/game/generate-assignments', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${idToken}`,
            'Content-Type': 'application/json',
          },
        });
        if (!resp.ok) {
          const data = (await resp.json().catch(() => ({}))) as { error?: string };
          throw new Error(data.error || 'Registered, but assignment generation is retrying...');
        }
      }
    },
    [isAdmin, validateInviteToken]
  );

  const loginWithUsername = useCallback(async (username: string, password: string) => {
    const clean = username.trim().toLowerCase();
    if (!VALIDATION_LIMITS.USERNAME_LOWER_PATTERN.test(clean)) {
      throw new Error('Please enter a valid username.');
    }
    if (!password) {
      throw new Error('Please enter your password.');
    }

    const snap = await getDoc(doc(db, 'usernames', clean));
    if (!snap.exists()) {
      throw new Error('Invalid username or password.');
    }
    const { authHandle } = snap.data() as { authHandle: string };

    try {
      await signInWithEmailAndPassword(auth, authHandle, password);
    } catch (err) {
      const mapped = mapAuthError(err);
      if (mapped.isOperationNotAllowed) setEmailPasswordNotEnabled(true);
      throw new Error(mapped.message);
    }
  }, []);

  const loginWithGoogle = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const mapped = mapAuthError(err);
      throw new Error(mapped.message);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const revealMyChrisChild = useCallback(async () => {
    if (!firebaseUser || !assignment) return;
    if (assignment.revealed) return;
    try {
      await updateDoc(doc(db, 'assignments', firebaseUser.uid), {
        revealed: true,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `assignments/${firebaseUser.uid}`);
    }
  }, [firebaseUser, assignment]);

  const postDare = useCallback(
    async (description: string) => {
      if (!firebaseUser || !profile || !assignment || !gameConfig) {
        throw new Error('Wait until assignments are ready before posting a dare.');
      }
      if (!gameConfig.dareBoardOpen) {
        throw new Error('The organizer has temporarily closed the dare board.');
      }
      const errMsg = validateDareText(description);
      if (errMsg) throw new Error(errMsg);

      const dareId = generateId('dare');
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'dares', dareId), {
          dareId,
          chrisChildId: assignment.chrisChildId,
          chrisChildName: assignment.chrisChildName,
          description: description.trim(),
          senderLabel: 'Your Secret Chris Mom',
          generationId: gameConfig.generationId,
          status: 'active',
          archived: false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'dareSecrets', dareId), {
          dareId,
          senderId: firebaseUser.uid,
          senderName: profile.fullName,
          chrisChildId: assignment.chrisChildId,
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `dares/${dareId}`);
      }
    },
    [firebaseUser, profile, assignment, gameConfig]
  );

  const deleteOwnDare = useCallback(
    async (dareId: string) => {
      if (!firebaseUser) return;
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'dares', dareId));
        batch.delete(doc(db, 'dareSecrets', dareId));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `dares/${dareId}`);
      }
    },
    [firebaseUser]
  );

  const reportDare = useCallback(
    async (dareId: string, reason: string) => {
      if (!firebaseUser) return;
      const cleanReason = reason.trim() || 'Inappropriate dare';
      if (
        cleanReason.length < VALIDATION_LIMITS.REPORT_REASON_MIN ||
        cleanReason.length > VALIDATION_LIMITS.REPORT_REASON_MAX
      ) {
        throw new Error('Please provide a brief reason (3–200 characters).');
      }
      try {
        const batch = writeBatch(db);
        batch.set(doc(db, 'dares', dareId, 'reports', firebaseUser.uid), {
          dareId,
          reporterUid: firebaseUser.uid,
          reason: cleanReason,
          createdAt: serverTimestamp(),
        });
        batch.update(doc(db, 'dares', dareId), {
          status: 'reported',
          updatedAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `dares/${dareId}`);
      }
    },
    [firebaseUser]
  );

  const fetchAllAssignmentsForAdmin = useCallback(async () => {
    if (!isAdmin || !roster) return [];
    try {
      const snaps = await Promise.all(
        roster.members.map((m) => getDoc(doc(db, 'assignments', m.uid)))
      );
      return snaps
        .filter((s) => s.exists())
        .map((s) => s.data() as PrivateAssignment);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'assignments');
    }
  }, [isAdmin, roster]);

  const fetchDareSenderForAdmin = useCallback(
    async (dareId: string) => {
      if (!isAdmin) return null;
      try {
        const snap = await getDoc(doc(db, 'dareSecrets', dareId));
        return snap.exists() ? (snap.data() as DareSecret) : null;
      } catch (error) {
        handleFirestoreError(error, OperationType.GET, `dareSecrets/${dareId}`);
      }
    },
    [isAdmin]
  );

  const adminRemoveDare = useCallback(
    async (dareId: string) => {
      if (!isAdmin) throw new Error('Organizer permission required.');
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'dares', dareId));
        batch.delete(doc(db, 'dareSecrets', dareId));
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, `dares/${dareId}`);
      }
    },
    [isAdmin]
  );

  const adminToggleDareBoard = useCallback(
    async (open: boolean) => {
      if (!isAdmin) throw new Error('Organizer permission required.');
      try {
        await updateDoc(doc(db, 'config', 'game'), {
          dareBoardOpen: open,
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, 'config/game');
      }
    },
    [isAdmin]
  );

  const adminArchiveOldDares = useCallback(async () => {
    if (!isAdmin) throw new Error('Organizer permission required.');
    const unarchived = dares.filter((d) => !d.archived);
    if (unarchived.length === 0) return 0;
    try {
      const batch = writeBatch(db);
      for (const d of unarchived) {
        batch.update(doc(db, 'dares', d.dareId), {
          archived: true,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      return unarchived.length;
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'dares');
    }
  }, [isAdmin, dares]);

  const adminRegenerateInvite = useCallback(async () => {
    if (!isAdmin || !firebaseUser) throw new Error('Organizer permission required.');
    const newToken = generateRandomToken(24);
    try {
      const batch = writeBatch(db);
      for (const inv of invites) {
        if (inv.active) {
          batch.update(doc(db, 'invites', inv.inviteToken), {
            active: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
      batch.set(doc(db, 'invites', newToken), {
        inviteToken: newToken,
        active: true,
        createdBy: firebaseUser.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      return newToken;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'invites');
    }
  }, [isAdmin, firebaseUser, invites]);

  const adminResetAndReassign = useCallback(async () => {
    if (!isAdmin || !firebaseUser) throw new Error('Organizer permission required.');
    const idToken = await firebaseUser.getIdToken(true);
    const resp = await fetch('/api/admin/reset-reassign', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    });
    const data = (await resp.json().catch(() => ({}))) as {
      error?: string;
      archivedDaresCount?: number;
    };
    if (!resp.ok) {
      throw new Error(data.error || 'Failed to reset assignments.');
    }
    return { archivedDaresCount: data.archivedDaresCount ?? 0 };
  }, [isAdmin, firebaseUser]);

  const value: GameContextValue = {
    authReady,
    firebaseUser,
    gameConfig,
    gameConfigLoaded,
    roster,
    profile,
    isAdmin,
    assignment,
    dares,
    myDareIds,
    invites,
    activeInviteToken,
    emailPasswordNotEnabled,
    clearEmailPasswordWarning,
    validateInviteToken,
    initializeGameAsOrganizer,
    registerParticipant,
    loginWithUsername,
    loginWithGoogle,
    logout,
    revealMyChrisChild,
    postDare,
    deleteOwnDare,
    reportDare,
    fetchAllAssignmentsForAdmin,
    fetchDareSenderForAdmin,
    adminRemoveDare,
    adminToggleDareBoard,
    adminArchiveOldDares,
    adminRegenerateInvite,
    adminResetAndReassign,
  };

  return <GameContext.Provider value={value}>{children}</GameContext.Provider>;
}

export function useGame(): GameContextValue {
  const ctx = useContext(GameContext);
  if (!ctx) {
    throw new Error('useGame must be used inside GameProvider');
  }
  return ctx;
}
