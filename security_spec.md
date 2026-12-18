# NOVA Security Specification

## 1. Data Invariants
1. **Identity & PII Isolation**: Public profiles (`/users/{userId}`) contain zero PII (`email`, `blockedUids`, or settings). Private data (`/users_private/{userId}`) is readable and writable strictly by the verified owner (`request.auth.uid == userId`).
2. **Handle Ownership**: Every `@novaId` in `/nova_handles/{handle}` maps 1:1 to a verified user `uid` and cannot be overwritten by another user.
3. **Chat Membership & Public Channel Gate**: No user can read, list, create, edit, or delete messages in `/chats/{chatId}` unless their `uid` is in `memberUids` (bounded `size <= 50`) OR the chat is a public channel (`type == 'channel' && isPublic == true`). Only the channel creator (`createdBy == request.auth.uid`) can post, edit, or delete posts in a channel; subscribers can only add/remove their own `uid` in `memberUids`.
4. **Message Authorship**: A user cannot create a message with `senderId != request.auth.uid`, nor edit or delete another user's message.
5. **Call Signaling Isolation & Blocking**: A WebRTC call in `/calls/{callId}` is visible only to `callerId` and `calleeId`. Calls cannot be created if a block record exists in `/blocks/{calleeId}_{callerId}` or if the callee's privacy setting `privacyAllowCallsFrom == 'nobody'`. Once a call reaches a terminal status (`ended`, `declined`, `missed`), it is locked against further updates.
6. **Server-Authoritative Economy**: Crystals, active-time heartbeats, gift inventories, and purchased backgrounds are persisted and validated exclusively on the Express backend (`/api/economy/*`, `/api/activity/*`) after Firebase ID token verification.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on Public Profile**: `{ uid: "u1", ..., isAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` rejects extra keys).
2. **PII Cross-User Read**: User B reads `/users_private/u1` -> `PERMISSION_DENIED`.
3. **Unverified Email Write**: User with `email_verified: false` attempts to create `/chats/c1` -> `PERMISSION_DENIED`.
4. **ID Poisoning**: Creating `/chats/` + 500-char ID or `../evil` -> `PERMISSION_DENIED` (`isValidId` fails).
5. **Message Spoofing**: User A sends message to `/chats/c1/messages/m1` with `senderId: "userB"` -> `PERMISSION_DENIED`.
6. **Non-Member Message Snooping**: User C (not in `memberUids`) queries `/chats/c1/messages` -> `PERMISSION_DENIED`.
7. **Blanket Chat List Scrape**: User C lists `/chats` without `array-contains` or `type == 'channel' && isPublic == true` -> `PERMISSION_DENIED`.
8. **Editing Another User's Message / Channel Subscriber Posting**: Subscriber posts in someone else's channel or edits User A's message -> `PERMISSION_DENIED`.
9. **Timestamp Forgery**: Creating a message with backdated client `createdAt` -> `PERMISSION_DENIED` (`createdAt == request.time`).
10. **Immutable Field Mutation**: Updating `/chats/c1` to change `createdBy` or `type` -> `PERMISSION_DENIED`.
11. **Terminal Call Revival**: Updating `/calls/call1` from `status: "ended"` back to `"active"` -> `PERMISSION_DENIED`.
12. **Calling a Blocked User**: Blocked User B creates `/calls/call2` targeting User A when `/blocks/uA_uB` exists -> `PERMISSION_DENIED`.
