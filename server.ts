import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';
import {
  BACKGROUNDS_CATALOG,
  CRYSTALS_PER_MILESTONE,
  GIFTS_CATALOG,
  SECONDS_PER_CRYSTAL_MILESTONE,
  TEXT_SKINS_CATALOG,
  WELCOME_BONUS_CRYSTALS,
} from './src/data/catalog.ts';

interface ReceivedGiftRecord {
  id: string;
  giftId: string;
  fromUid: string;
  fromName: string;
  message: string;
  createdAt: number;
}

interface LedgerEntry {
  id: string;
  type:
    | 'welcome_bonus'
    | 'activity_reward'
    | 'gift_sent'
    | 'gift_received'
    | 'background_purchase'
    | 'text_skin_purchase';
  amount: number;
  description: string;
  createdAt: number;
}

interface UserEconomyRecord {
  uid: string;
  crystals: number;
  receivedWelcomeBonus?: boolean;
  totalActiveSeconds: number;
  rewardedMilestones: number;
  ownedBackgrounds: string[];
  equippedBackground: string;
  ownedTextSkins: string[];
  equippedTextSkin: string;
  receivedGifts: ReceivedGiftRecord[];
  sentGiftsCount: number;
  ledger: LedgerEntry[];
  activeSessionId: string | null;
  lastHeartbeatAt: number;
}

interface EconomyDatabase {
  users: Record<string, UserEconomyRecord>;
}

interface AuthenticatedRequest extends Request {
  authUser?: DecodedIdToken;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const ECONOMY_FILE = path.join(DATA_DIR, 'economy.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const FIREBASE_CONFIG_FILE = path.resolve(process.cwd(), 'firebase-applet-config.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

let firebaseProjectId = '';
if (fs.existsSync(FIREBASE_CONFIG_FILE)) {
  try {
    const rawConfig = JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf8')) as {
      projectId?: string;
    };
    if (rawConfig.projectId && rawConfig.projectId !== 'remixed-project-id') {
      firebaseProjectId = rawConfig.projectId;
    }
  } catch (err) {
    console.error('Failed to read firebase-applet-config.json:', err);
  }
}

const adminApp = firebaseProjectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId: firebaseProjectId })
  : null;

function loadEconomyDb(): EconomyDatabase {
  if (!fs.existsSync(ECONOMY_FILE)) {
    return { users: {} };
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(ECONOMY_FILE, 'utf8')) as EconomyDatabase;
    if (!parsed || typeof parsed.users !== 'object') {
      return { users: {} };
    }
    return parsed;
  } catch {
    return { users: {} };
  }
}

const economyDb: EconomyDatabase = loadEconomyDb();
let persistQueue: Promise<void> = Promise.resolve();

function persistEconomyDb(): Promise<void> {
  const snapshot = JSON.stringify(economyDb, null, 2);
  persistQueue = persistQueue
    .then(async () => {
      const tempFile = `${ECONOMY_FILE}.tmp`;
      await fs.promises.writeFile(tempFile, snapshot, 'utf8');
      await fs.promises.rename(tempFile, ECONOMY_FILE);
    })
    .catch((err) => {
      console.error('Failed to persist economy DB:', err);
    });
  return persistQueue;
}

function getOrCreateUserEconomy(uid: string): { user: UserEconomyRecord; changed: boolean } {
  let changed = false;
  if (!economyDb.users[uid]) {
    const now = Date.now();
    economyDb.users[uid] = {
      uid,
      crystals: WELCOME_BONUS_CRYSTALS,
      receivedWelcomeBonus: true,
      totalActiveSeconds: 0,
      rewardedMilestones: 0,
      ownedBackgrounds: ['default'],
      equippedBackground: 'default',
      ownedTextSkins: ['default'],
      equippedTextSkin: 'default',
      receivedGifts: [],
      sentGiftsCount: 0,
      ledger: [
        {
          id: crypto.randomUUID(),
          type: 'welcome_bonus',
          amount: WELCOME_BONUS_CRYSTALS,
          description: 'Приветственный бонус за регистрацию в NOVA',
          createdAt: now,
        },
      ],
      activeSessionId: null,
      lastHeartbeatAt: 0,
    };
    changed = true;
  }

  const user = economyDb.users[uid];
  if (!Array.isArray(user.ownedTextSkins)) {
    user.ownedTextSkins = ['default'];
    changed = true;
  }
  if (!user.equippedTextSkin) {
    user.equippedTextSkin = 'default';
    changed = true;
  }
  if (!user.receivedWelcomeBonus && user.crystals === 0 && user.ledger.length === 0) {
    user.crystals = WELCOME_BONUS_CRYSTALS;
    user.receivedWelcomeBonus = true;
    user.ledger.unshift({
      id: crypto.randomUUID(),
      type: 'welcome_bonus',
      amount: WELCOME_BONUS_CRYSTALS,
      description: 'Приветственный бонус за регистрацию в NOVA',
      createdAt: Date.now(),
    });
    changed = true;
  }
  return { user, changed };
}

function sanitizeText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function isValidUid(uid: unknown): uid is string {
  return typeof uid === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(uid);
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  if (!adminApp) {
    res.status(503).json({ error: 'Firebase project is not configured on the server.' });
    return;
  }
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing Authorization Bearer token.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) {
    res.status(401).json({ error: 'Empty ID token.' });
    return;
  }
  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    if (!decoded.email_verified) {
      res.status(403).json({ error: 'Подтвердите электронную почту для доступа.' });
      return;
    }
    req.authUser = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired Firebase ID token.' });
  }
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '16mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true, service: 'nova-server' });
});

app.get('/api/economy/me', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const { user, changed } = getOrCreateUserEconomy(uid);
  if (changed) {
    await persistEconomyDb();
  }
  const secondsIntoMilestone = user.totalActiveSeconds % SECONDS_PER_CRYSTAL_MILESTONE;

  res.json({
    uid: user.uid,
    crystals: user.crystals,
    totalActiveSeconds: user.totalActiveSeconds,
    secondsPerMilestone: SECONDS_PER_CRYSTAL_MILESTONE,
    crystalsPerMilestone: CRYSTALS_PER_MILESTONE,
    secondsIntoMilestone,
    rewardedMilestones: user.rewardedMilestones,
    ownedBackgrounds: user.ownedBackgrounds,
    equippedBackground: user.equippedBackground,
    ownedTextSkins: user.ownedTextSkins,
    equippedTextSkin: user.equippedTextSkin,
    receivedGifts: user.receivedGifts,
    sentGiftsCount: user.sentGiftsCount,
    ledger: user.ledger.slice(0, 30),
  });
});

app.get('/api/economy/profile/:uid', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const targetUid = req.params.uid;
  if (!isValidUid(targetUid)) {
    res.status(400).json({ error: 'Некорректный ID пользователя.' });
    return;
  }
  const { user, changed } = getOrCreateUserEconomy(targetUid);
  if (changed) {
    await persistEconomyDb();
  }
  res.json({
    uid: user.uid,
    equippedBackground: user.equippedBackground,
    equippedTextSkin: user.equippedTextSkin,
    receivedGifts: user.receivedGifts,
    totalActiveHours: Math.floor(user.totalActiveSeconds / 3600),
  });
});

const MIN_HEARTBEAT_INTERVAL_MS = 20_000;
const MAX_HEARTBEAT_WINDOW_MS = 45_000;

app.post('/api/activity/heartbeat', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const body = req.body as {
    sessionId?: unknown;
    isVisible?: unknown;
    hasRecentInteraction?: unknown;
  };

  const sessionId = sanitizeText(body?.sessionId, 64);
  const isVisible = body?.isVisible === true;
  const hasRecentInteraction = body?.hasRecentInteraction === true;

  if (!sessionId || !/^[a-zA-Z0-9_-]{8,64}$/.test(sessionId)) {
    res.status(400).json({ error: 'Invalid sessionId' });
    return;
  }

  const { user } = getOrCreateUserEconomy(uid);
  const now = Date.now();

  if (!isVisible || !hasRecentInteraction) {
    user.activeSessionId = sessionId;
    user.lastHeartbeatAt = 0;
    await persistEconomyDb();
    res.json({
      creditedSeconds: 0,
      crystalsAwarded: 0,
      crystals: user.crystals,
      totalActiveSeconds: user.totalActiveSeconds,
      secondsIntoMilestone: user.totalActiveSeconds % SECONDS_PER_CRYSTAL_MILESTONE,
    });
    return;
  }

  if (user.activeSessionId !== sessionId) {
    user.activeSessionId = sessionId;
    user.lastHeartbeatAt = now;
    await persistEconomyDb();
    res.json({
      creditedSeconds: 0,
      crystalsAwarded: 0,
      crystals: user.crystals,
      totalActiveSeconds: user.totalActiveSeconds,
      secondsIntoMilestone: user.totalActiveSeconds % SECONDS_PER_CRYSTAL_MILESTONE,
    });
    return;
  }

  if (user.lastHeartbeatAt === 0) {
    user.lastHeartbeatAt = now;
    await persistEconomyDb();
    res.json({
      creditedSeconds: 0,
      crystalsAwarded: 0,
      crystals: user.crystals,
      totalActiveSeconds: user.totalActiveSeconds,
      secondsIntoMilestone: user.totalActiveSeconds % SECONDS_PER_CRYSTAL_MILESTONE,
    });
    return;
  }

  const elapsedMs = now - user.lastHeartbeatAt;

  if (elapsedMs < MIN_HEARTBEAT_INTERVAL_MS) {
    res.json({
      creditedSeconds: 0,
      crystalsAwarded: 0,
      crystals: user.crystals,
      totalActiveSeconds: user.totalActiveSeconds,
      secondsIntoMilestone: user.totalActiveSeconds % SECONDS_PER_CRYSTAL_MILESTONE,
      throttled: true,
    });
    return;
  }

  if (elapsedMs > MAX_HEARTBEAT_WINDOW_MS) {
    user.lastHeartbeatAt = now;
    await persistEconomyDb();
    res.json({
      creditedSeconds: 0,
      crystalsAwarded: 0,
      crystals: user.crystals,
      totalActiveSeconds: user.totalActiveSeconds,
      secondsIntoMilestone: user.totalActiveSeconds % SECONDS_PER_CRYSTAL_MILESTONE,
    });
    return;
  }

  const creditedSeconds = Math.floor(elapsedMs / 1000);
  user.lastHeartbeatAt = now;
  user.totalActiveSeconds += creditedSeconds;

  const earnedMilestones = Math.floor(user.totalActiveSeconds / SECONDS_PER_CRYSTAL_MILESTONE);
  let crystalsAwarded = 0;

  if (earnedMilestones > user.rewardedMilestones) {
    const newMilestones = earnedMilestones - user.rewardedMilestones;
    crystalsAwarded = newMilestones * CRYSTALS_PER_MILESTONE;
    user.rewardedMilestones = earnedMilestones;
    user.crystals += crystalsAwarded;
    user.ledger.unshift({
      id: crypto.randomUUID(),
      type: 'activity_reward',
      amount: crystalsAwarded,
      description: `Начислено за ${newMilestones * 10} ч реальной активности в NOVA`,
      createdAt: now,
    });
    user.ledger = user.ledger.slice(0, 100);
  }

  await persistEconomyDb();

  res.json({
    creditedSeconds,
    crystalsAwarded,
    crystals: user.crystals,
    totalActiveSeconds: user.totalActiveSeconds,
    secondsIntoMilestone: user.totalActiveSeconds % SECONDS_PER_CRYSTAL_MILESTONE,
  });
});

app.post('/api/economy/buy-background', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const body = req.body as { backgroundId?: unknown };
  const backgroundId = sanitizeText(body?.backgroundId, 64);

  const bg = BACKGROUNDS_CATALOG.find((item) => item.id === backgroundId);
  if (!bg) {
    res.status(404).json({ error: 'Фон не найден.' });
    return;
  }

  const { user } = getOrCreateUserEconomy(uid);
  if (user.ownedBackgrounds.includes(bg.id)) {
    user.equippedBackground = bg.id;
    await persistEconomyDb();
    res.json({
      crystals: user.crystals,
      ownedBackgrounds: user.ownedBackgrounds,
      equippedBackground: user.equippedBackground,
    });
    return;
  }

  if (user.crystals < bg.price) {
    res.status(400).json({
      error: `Недостаточно кристаллов. Нужно ${bg.price}, доступно ${user.crystals}.`,
    });
    return;
  }

  user.crystals -= bg.price;
  user.ownedBackgrounds.push(bg.id);
  user.equippedBackground = bg.id;
  user.ledger.unshift({
    id: crypto.randomUUID(),
    type: 'background_purchase',
    amount: -bg.price,
    description: `Открыт фон профиля «${bg.name}»`,
    createdAt: Date.now(),
  });
  user.ledger = user.ledger.slice(0, 100);

  await persistEconomyDb();

  res.json({
    crystals: user.crystals,
    ownedBackgrounds: user.ownedBackgrounds,
    equippedBackground: user.equippedBackground,
  });
});

app.post('/api/economy/equip-background', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const body = req.body as { backgroundId?: unknown };
  const backgroundId = sanitizeText(body?.backgroundId, 64);

  const { user } = getOrCreateUserEconomy(uid);
  if (!user.ownedBackgrounds.includes(backgroundId)) {
    res.status(403).json({ error: 'Этот фон ещё не открыт.' });
    return;
  }

  user.equippedBackground = backgroundId;
  await persistEconomyDb();

  res.json({
    equippedBackground: user.equippedBackground,
  });
});

app.post('/api/economy/buy-text-skin', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const body = req.body as { skinId?: unknown };
  const skinId = sanitizeText(body?.skinId, 64);

  const skin = TEXT_SKINS_CATALOG.find((item) => item.id === skinId);
  if (!skin) {
    res.status(404).json({ error: 'Скин текста не найден.' });
    return;
  }

  const { user } = getOrCreateUserEconomy(uid);
  if (user.ownedTextSkins.includes(skin.id)) {
    user.equippedTextSkin = skin.id;
    await persistEconomyDb();
    res.json({
      crystals: user.crystals,
      ownedTextSkins: user.ownedTextSkins,
      equippedTextSkin: user.equippedTextSkin,
    });
    return;
  }

  if (user.crystals < skin.price) {
    res.status(400).json({
      error: `Недостаточно кристаллов. Нужно ${skin.price}, доступно ${user.crystals}.`,
    });
    return;
  }

  user.crystals -= skin.price;
  user.ownedTextSkins.push(skin.id);
  user.equippedTextSkin = skin.id;
  user.ledger.unshift({
    id: crypto.randomUUID(),
    type: 'text_skin_purchase',
    amount: -skin.price,
    description: `Открыт скин текста «${skin.name}»`,
    createdAt: Date.now(),
  });
  user.ledger = user.ledger.slice(0, 100);

  await persistEconomyDb();

  res.json({
    crystals: user.crystals,
    ownedTextSkins: user.ownedTextSkins,
    equippedTextSkin: user.equippedTextSkin,
  });
});

app.post('/api/economy/equip-text-skin', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const uid = req.authUser!.uid;
  const body = req.body as { skinId?: unknown };
  const skinId = sanitizeText(body?.skinId, 64);

  const { user } = getOrCreateUserEconomy(uid);
  if (!user.ownedTextSkins.includes(skinId)) {
    res.status(403).json({ error: 'Этот скин текста ещё не открыт.' });
    return;
  }

  user.equippedTextSkin = skinId;
  await persistEconomyDb();

  res.json({
    equippedTextSkin: user.equippedTextSkin,
  });
});

app.post('/api/economy/send-gift', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const senderUid = req.authUser!.uid;
  const body = req.body as {
    recipientUid?: unknown;
    giftId?: unknown;
    senderName?: unknown;
    message?: unknown;
  };

  const recipientUid = body?.recipientUid;
  const giftId = sanitizeText(body?.giftId, 64);
  const senderName = sanitizeText(body?.senderName, 64) || 'Пользователь NOVA';
  const message = sanitizeText(body?.message, 200);

  if (!isValidUid(recipientUid)) {
    res.status(400).json({ error: 'Некорректный получатель подарка.' });
    return;
  }

  if (recipientUid === senderUid) {
    res.status(400).json({ error: 'Нельзя отправить подарок самому себе.' });
    return;
  }

  const gift = GIFTS_CATALOG.find((item) => item.id === giftId);
  if (!gift) {
    res.status(404).json({ error: 'Подарок не найден.' });
    return;
  }

  const { user: sender } = getOrCreateUserEconomy(senderUid);
  if (sender.crystals < gift.price) {
    res.status(400).json({
      error: `Недостаточно кристаллов для подарка «${gift.name}» (${gift.price} крист.).`,
    });
    return;
  }

  const { user: recipient } = getOrCreateUserEconomy(recipientUid);
  const now = Date.now();
  const giftRecord: ReceivedGiftRecord = {
    id: crypto.randomUUID(),
    giftId: gift.id,
    fromUid: senderUid,
    fromName: senderName,
    message,
    createdAt: now,
  };

  sender.crystals -= gift.price;
  sender.sentGiftsCount += 1;
  sender.ledger.unshift({
    id: crypto.randomUUID(),
    type: 'gift_sent',
    amount: -gift.price,
    description: `Подарок «${gift.name}» отправлен`,
    createdAt: now,
  });
  sender.ledger = sender.ledger.slice(0, 100);

  recipient.receivedGifts.unshift(giftRecord);
  recipient.receivedGifts = recipient.receivedGifts.slice(0, 200);
  recipient.ledger.unshift({
    id: crypto.randomUUID(),
    type: 'gift_received',
    amount: 0,
    description: `Получен подарок «${gift.name}» от ${senderName}`,
    createdAt: now,
  });
  recipient.ledger = recipient.ledger.slice(0, 100);

  await persistEconomyDb();

  res.json({
    crystals: sender.crystals,
    sentGiftsCount: sender.sentGiftsCount,
    giftRecord,
  });
});

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'audio/webm': '.webm',
  'audio/ogg': '.ogg',
  'audio/mpeg': '.mp3',
  'audio/mp4': '.m4a',
  'application/pdf': '.pdf',
  'text/plain': '.txt',
  'application/zip': '.zip',
  'application/octet-stream': '.bin',
};

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain',
  '.zip': 'application/zip',
  '.bin': 'application/octet-stream',
};

app.post('/api/media/upload', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  const body = req.body as {
    dataBase64?: unknown;
    mimeType?: unknown;
    fileName?: unknown;
  };

  if (typeof body?.dataBase64 !== 'string' || !body.dataBase64.length) {
    res.status(400).json({ error: 'Отсутствует содержимое файла.' });
    return;
  }

  const rawMime = sanitizeText(body.mimeType, 128).split(';')[0].toLowerCase();
  const ext = ALLOWED_MIME_EXTENSIONS[rawMime] || '.bin';
  const buffer = Buffer.from(body.dataBase64, 'base64');

  if (buffer.length === 0 || buffer.length > 12 * 1024 * 1024) {
    res.status(413).json({ error: 'Размер файла должен быть не более 12 МБ.' });
    return;
  }

  const fileId = `${crypto.randomUUID()}${ext}`;
  const targetPath = path.resolve(UPLOADS_DIR, fileId);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep)) {
    res.status(400).json({ error: 'Invalid upload path' });
    return;
  }

  await fs.promises.writeFile(targetPath, buffer);
  res.json({
    url: `/api/media/${fileId}`,
    fileName: sanitizeText(body.fileName, 255) || fileId,
    fileSize: buffer.length,
    mimeType: rawMime || 'application/octet-stream',
  });
});

app.get('/api/media/:fileId', (req: Request, res: Response) => {
  const rawFileId = req.params.fileId;
  if (typeof rawFileId !== 'string' || !/^[a-zA-Z0-9-]+\.[a-z0-9]+$/.test(rawFileId)) {
    res.status(400).json({ error: 'Invalid file ID' });
    return;
  }
  const targetPath = path.resolve(UPLOADS_DIR, rawFileId);
  if (!targetPath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(targetPath)) {
    res.status(404).json({ error: 'File not found' });
    return;
  }
  const ext = path.extname(rawFileId).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
  res.setHeader('Content-Type', contentType);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.sendFile(targetPath);
});

async function startServer() {
  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`NOVA server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
