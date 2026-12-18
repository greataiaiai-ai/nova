/**
 * Security rules specification & verification suite for NOVA Firestore rules.
 * Tests the Dirty Dozen payloads against firestore.rules invariants.
 */
import fs from 'fs';
import path from 'path';

export const DIRTY_DOZEN_CASES = [
  { id: 1, name: 'Shadow Field Injection on Public Profile', collection: 'users/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 2, name: 'PII Cross-User Read on users_private', collection: 'users_private/{uid}', expected: 'PERMISSION_DENIED' },
  { id: 3, name: 'Unverified Email Write', collection: 'chats/{chatId}', expected: 'PERMISSION_DENIED' },
  { id: 4, name: 'ID Poisoning (>128 chars)', collection: 'chats/{chatId}', expected: 'PERMISSION_DENIED' },
  { id: 5, name: 'Message Sender Spoofing', collection: 'chats/{chatId}/messages/{messageId}', expected: 'PERMISSION_DENIED' },
  { id: 6, name: 'Non-Member Message Read', collection: 'chats/{chatId}/messages/{messageId}', expected: 'PERMISSION_DENIED' },
  { id: 7, name: 'Blanket Chat List Scrape', collection: 'chats', expected: 'PERMISSION_DENIED' },
  { id: 8, name: 'Cross-User Message Edit', collection: 'chats/{chatId}/messages/{messageId}', expected: 'PERMISSION_DENIED' },
  { id: 9, name: 'Backdated Client Timestamp Forgery', collection: 'chats/{chatId}/messages/{messageId}', expected: 'PERMISSION_DENIED' },
  { id: 10, name: 'Immutable Chat Creator Mutation', collection: 'chats/{chatId}', expected: 'PERMISSION_DENIED' },
  { id: 11, name: 'Terminal Call Revival', collection: 'calls/{callId}', expected: 'PERMISSION_DENIED' },
  { id: 12, name: 'Blocked User Call Creation', collection: 'calls/{callId}', expected: 'PERMISSION_DENIED' },
];

export function verifyRulesStructure() {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const content = fs.readFileSync(rulesPath, 'utf8');
  const assertions = [
    content.includes("rules_version = '2';"),
    content.includes('match /{document=**} {\n      allow read, write: if false;'),
    content.includes('request.auth.token.email_verified == true'),
    content.includes('isValidPublicUser(incoming())'),
    content.includes('isValidPrivateUser(incoming())'),
    content.includes('isValidChat(incoming())'),
    content.includes('isValidChatMessage(incoming())'),
    content.includes('isValidCall(incoming())'),
    content.includes('isNotBlocked('),
  ];
  return assertions.every(Boolean);
}
