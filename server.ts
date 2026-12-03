import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface FirebaseAppletConfig {
  projectId: string;
  firestoreDatabaseId?: string;
}

interface RosterMember {
  uid: string;
  fullName: string;
  username: string;
  isOrganizer: boolean;
}

interface FirestoreValue {
  stringValue?: string;
  integerValue?: string;
  booleanValue?: boolean;
  timestampValue?: string;
  arrayValue?: { values?: FirestoreValue[] };
  mapValue?: { fields?: Record<string, FirestoreValue> };
}

interface FirestoreDocument {
  name: string;
  fields?: Record<string, FirestoreValue>;
  createTime?: string;
  updateTime?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf-8');
  return JSON.parse(raw) as FirebaseAppletConfig;
}

const firebaseConfig = loadFirebaseConfig();
const databaseId = firebaseConfig.firestoreDatabaseId || '(default)';
const firestoreBaseUrl = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${databaseId}/documents`;
const firestoreCommitUrl = `${firestoreBaseUrl}:commit`;
const firestoreRunQueryUrl = `${firestoreBaseUrl}:runQuery`;

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const BOOTSTRAPPED_ADMIN_EMAIL = 'kathyprasannajere@gmail.com';

async function verifyCaller(req: Request): Promise<{
  uid: string;
  email?: string;
  emailVerified: boolean;
  idToken: string;
} | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;

  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    return {
      uid: decoded.uid,
      email: decoded.email,
      emailVerified: Boolean(decoded.email_verified),
      idToken,
    };
  } catch {
    return null;
  }
}

async function firestoreGetDoc(
  docPath: string,
  idToken: string
): Promise<FirestoreDocument | null> {
  const res = await fetch(`${firestoreBaseUrl}/${docPath}`, {
    headers: { Authorization: `Bearer ${idToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore GET ${docPath} failed (${res.status}): ${errText}`);
  }
  return (await res.json()) as FirestoreDocument;
}

async function firestoreListDares(idToken: string): Promise<FirestoreDocument[]> {
  const res = await fetch(firestoreRunQueryUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: 'dares' }],
        where: {
          fieldFilter: {
            field: { fieldPath: 'senderLabel' },
            op: 'EQUAL',
            value: { stringValue: 'Your Secret Chris Mom' },
          },
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore runQuery dares failed (${res.status}): ${errText}`);
  }

  const rows = (await res.json()) as Array<{ document?: FirestoreDocument }>;
  return rows.map((r) => r.document).filter((d): d is FirestoreDocument => Boolean(d));
}

async function firestoreCommit(writes: unknown[], idToken: string): Promise<void> {
  const res = await fetch(firestoreCommitUrl, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Firestore commit failed (${res.status}): ${errText}`);
  }
}

function parseRosterMembers(rosterDoc: FirestoreDocument | null): RosterMember[] {
  const values = rosterDoc?.fields?.members?.arrayValue?.values || [];
  return values
    .map((v) => {
      const f = v.mapValue?.fields;
      if (!f) return null;
      return {
        uid: f.uid?.stringValue || '',
        fullName: f.fullName?.stringValue || '',
        username: f.username?.stringValue || '',
        isOrganizer: Boolean(f.isOrganizer?.booleanValue),
      };
    })
    .filter((m): m is RosterMember => Boolean(m && m.uid && m.fullName && m.username));
}

function createSecureDerangement(participants: RosterMember[]): Array<{
  mom: RosterMember;
  child: RosterMember;
}> {
  if (participants.length !== 6) {
    throw new Error('Exactly 6 participants are required for assignment generation.');
  }

  const n = participants.length;
  for (let attempt = 0; attempt < 2000; attempt++) {
    const shuffled = [...participants];
    for (let i = n - 1; i > 0; i--) {
      const j = crypto.randomInt(0, i + 1);
      const tmp = shuffled[i];
      shuffled[i] = shuffled[j];
      shuffled[j] = tmp;
    }

    const isValidDerangement = participants.every(
      (mom, idx) => mom.uid !== shuffled[idx].uid
    );
    if (isValidDerangement) {
      return participants.map((mom, idx) => ({
        mom,
        child: shuffled[idx],
      }));
    }
  }

  // Fallback cyclic derangement with random shift 1..5
  const shift = crypto.randomInt(1, n);
  return participants.map((mom, idx) => ({
    mom,
    child: participants[(idx + shift) % n],
  }));
}

function docPathFromName(fullName: string): string {
  const marker = '/documents/';
  const idx = fullName.indexOf(marker);
  return idx >= 0 ? fullName.slice(idx + marker.length) : fullName;
}

async function isCallerAdmin(
  caller: { uid: string; email?: string; emailVerified: boolean; idToken: string }
): Promise<boolean> {
  if (caller.email === BOOTSTRAPPED_ADMIN_EMAIL && caller.emailVerified) {
    return true;
  }
  const adminDoc = await firestoreGetDoc(`admins/${caller.uid}`, caller.idToken);
  return Boolean(adminDoc);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok' });
  });

  // Automatically generates assignments exactly once after the 6th registration
  app.post('/api/game/generate-assignments', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    try {
      const [gameDoc, rosterDoc] = await Promise.all([
        firestoreGetDoc('config/game', caller.idToken),
        firestoreGetDoc('config/roster', caller.idToken),
      ]);

      if (!gameDoc || !gameDoc.fields) {
        res.status(404).json({ error: 'Game configuration has not been initialized yet.' });
        return;
      }

      const participantCount = Number(gameDoc.fields.participantCount?.integerValue || '0');
      const assignmentsGenerated = Boolean(gameDoc.fields.assignmentsGenerated?.booleanValue);

      if (assignmentsGenerated) {
        res.json({ success: true, alreadyGenerated: true });
        return;
      }

      if (participantCount !== 6) {
        res.status(409).json({
          error: `Waiting for all 6 participants (${participantCount}/6 registered).`,
        });
        return;
      }

      const members = parseRosterMembers(rosterDoc);
      if (members.length !== 6) {
        res.status(409).json({ error: 'All 6 participant records must be present.' });
        return;
      }

      // Verify caller is either one of the 6 participants or the organizer
      const callerIsMember = members.some((m) => m.uid === caller.uid);
      const callerIsAdmin = await isCallerAdmin(caller);
      if (!callerIsMember && !callerIsAdmin) {
        res.status(403).json({ error: 'Only registered family members or the organizer can trigger assignment generation.' });
        return;
      }

      const pairs = createSecureDerangement(members);
      const generationId = `gen_${crypto.randomBytes(6).toString('hex')}`;
      const docPrefix = `projects/${firebaseConfig.projectId}/databases/${databaseId}/documents`;

      const assignmentWrites = pairs.map(({ mom, child }) => ({
        update: {
          name: `${docPrefix}/assignments/${mom.uid}`,
          fields: {
            assignmentId: { stringValue: mom.uid },
            chrisMomId: { stringValue: mom.uid },
            chrisChildId: { stringValue: child.uid },
            chrisChildName: { stringValue: child.fullName },
            chrisChildUsername: { stringValue: child.username },
            generationId: { stringValue: generationId },
            revealed: { booleanValue: false },
          },
        },
        updateTransforms: [
          { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
          { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
        ],
        currentDocument: { exists: false },
      }));

      const gameUpdateWrite = {
        update: {
          name: `${docPrefix}/config/game`,
          fields: {
            participantCount: { integerValue: '6' },
            maxParticipants: { integerValue: '6' },
            registrationClosed: { booleanValue: true },
            assignmentsGenerated: { booleanValue: true },
            generationId: { stringValue: generationId },
            dareBoardOpen: {
              booleanValue: gameDoc.fields.dareBoardOpen?.booleanValue ?? true,
            },
            resetCount: {
              integerValue: gameDoc.fields.resetCount?.integerValue || '0',
            },
            resetNotificationMessage: {
              stringValue: gameDoc.fields.resetNotificationMessage?.stringValue || '',
            },
            createdAt: gameDoc.fields.createdAt,
          },
        },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { updateTime: gameDoc.updateTime },
      };

      await firestoreCommit([...assignmentWrites, gameUpdateWrite], caller.idToken);

      // Never return the full assignment mapping to the client
      res.json({ success: true, assignmentsGenerated: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to generate assignments.';
      if (message.includes('FAILED_PRECONDITION') || message.includes('ALREADY_EXISTS')) {
        res.json({ success: true, alreadyGenerated: true });
        return;
      }
      console.error('Assignment generation error:', message);
      res.status(500).json({ error: 'Unable to complete secret assignment generation.' });
    }
  });

  // Organizer-only atomic reset & reassignment
  app.post('/api/admin/reset-reassign', async (req: Request, res: Response) => {
    const caller = await verifyCaller(req);
    if (!caller) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }

    try {
      const adminOk = await isCallerAdmin(caller);
      if (!adminOk) {
        res.status(403).json({ error: 'Only the designated organizer can reset assignments.' });
        return;
      }

      const [gameDoc, rosterDoc, allDares] = await Promise.all([
        firestoreGetDoc('config/game', caller.idToken),
        firestoreGetDoc('config/roster', caller.idToken),
        firestoreListDares(caller.idToken),
      ]);

      if (!gameDoc || !gameDoc.fields) {
        res.status(404).json({ error: 'Game configuration not found.' });
        return;
      }

      const members = parseRosterMembers(rosterDoc);
      if (members.length !== 6) {
        res.status(409).json({
          error: `All 6 participants must be registered before reassigning (currently ${members.length}/6).`,
        });
        return;
      }

      // Check existing assignments so we preserve createdAt on update or create if missing
      const existingAssignments = await Promise.all(
        members.map((m) => firestoreGetDoc(`assignments/${m.uid}`, caller.idToken))
      );

      const pairs = createSecureDerangement(members);
      const newGenerationId = `gen_${crypto.randomBytes(6).toString('hex')}`;
      const docPrefix = `projects/${firebaseConfig.projectId}/databases/${databaseId}/documents`;

      const assignmentWrites = pairs.map(({ mom, child }, index) => {
        const existing = existingAssignments[index];
        if (existing && existing.fields?.createdAt) {
          return {
            update: {
              name: `${docPrefix}/assignments/${mom.uid}`,
              fields: {
                assignmentId: { stringValue: mom.uid },
                chrisMomId: { stringValue: mom.uid },
                chrisChildId: { stringValue: child.uid },
                chrisChildName: { stringValue: child.fullName },
                chrisChildUsername: { stringValue: child.username },
                generationId: { stringValue: newGenerationId },
                revealed: { booleanValue: false },
                createdAt: existing.fields.createdAt,
              },
            },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { updateTime: existing.updateTime },
          };
        }
        return {
          update: {
            name: `${docPrefix}/assignments/${mom.uid}`,
            fields: {
              assignmentId: { stringValue: mom.uid },
              chrisMomId: { stringValue: mom.uid },
              chrisChildId: { stringValue: child.uid },
              chrisChildName: { stringValue: child.fullName },
              chrisChildUsername: { stringValue: child.username },
              generationId: { stringValue: newGenerationId },
              revealed: { booleanValue: false },
            },
          },
          updateTransforms: [
            { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
            { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
          ],
          currentDocument: { exists: false },
        };
      });

      const archiveDareWrites = allDares
        .filter((dare) => dare.fields && !dare.fields.archived?.booleanValue)
        .map((dare) => {
          const f = dare.fields!;
          return {
            update: {
              name: `${docPrefix}/${docPathFromName(dare.name)}`,
              fields: {
                dareId: f.dareId,
                chrisChildId: f.chrisChildId,
                chrisChildName: f.chrisChildName,
                description: f.description,
                senderLabel: f.senderLabel,
                generationId: f.generationId,
                status: f.status,
                archived: { booleanValue: true },
                createdAt: f.createdAt,
              },
            },
            updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
            currentDocument: { updateTime: dare.updateTime },
          };
        });

      const currentResetCount = Number(gameDoc.fields.resetCount?.integerValue || '0');
      const notificationMessage =
        'Your Christmas assignments have been updated! Reveal your new Chris Child to discover your new Christmas mission.';

      const gameUpdateWrite = {
        update: {
          name: `${docPrefix}/config/game`,
          fields: {
            participantCount: { integerValue: '6' },
            maxParticipants: { integerValue: '6' },
            registrationClosed: { booleanValue: true },
            assignmentsGenerated: { booleanValue: true },
            generationId: { stringValue: newGenerationId },
            dareBoardOpen: {
              booleanValue: gameDoc.fields.dareBoardOpen?.booleanValue ?? true,
            },
            resetCount: { integerValue: String(currentResetCount + 1) },
            resetNotificationMessage: { stringValue: notificationMessage },
            createdAt: gameDoc.fields.createdAt,
          },
        },
        updateTransforms: [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }],
        currentDocument: { updateTime: gameDoc.updateTime },
      };

      await firestoreCommit(
        [...assignmentWrites, ...archiveDareWrites, gameUpdateWrite],
        caller.idToken
      );

      res.json({
        success: true,
        archivedDaresCount: archiveDareWrites.length,
        resetCount: currentResetCount + 1,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Reset failed.';
      console.error('Organizer reset error:', message);
      res.status(500).json({
        error: 'Reset failed; previous assignments remain completely intact.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vaangoo Velaadalaam server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
