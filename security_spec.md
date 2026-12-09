# Security Specification: Royal Ludo Online Chat

## Data Invariants
1. **Owner-Only PII**: `/users/{userId}` contains `email` and is readable/writable strictly by `request.auth.uid == userId`. No `list` access is allowed on `/users`.
2. **Verified Sender Identity**: Every write to `/rooms`, `/rooms/{roomId}/members`, and `/rooms/{roomId}/messages` requires `request.auth != null && request.auth.token.email_verified == true` and enforces `senderUid == request.auth.uid` / `ownerId == request.auth.uid` / `uid == request.auth.uid`.
3. **Master Gate Room Isolation**: Access to `/rooms/{roomId}/messages` and `/rooms/{roomId}/members` requires the parent `/rooms/{roomId}` document to exist and either have `isPublic == true` or have a matching `/rooms/{roomId}/members/{request.auth.uid}` document.
4. **Strict Payload & Size Caps**: All documents enforce exact `keys().hasAll(...)` and `keys().hasOnly(...)`, regex-checked IDs (`^[a-zA-Z0-9_\-]+$`), bounded string lengths (names <= 40, titles <= 50, messages 1..240 chars), enum-checked `senderColor`, and server-enforced `request.time` timestamps.

## Dirty Dozen Adversarial Payloads
1. Unauthenticated read/write to `/rooms/lounge/messages` -> `PERMISSION_DENIED`
2. Unverified email (`email_verified: false`) attempting to post a message -> `PERMISSION_DENIED`
3. Spoofed `senderUid` (`senderUid: "other_user"`) in `/rooms/lounge/messages` -> `PERMISSION_DENIED`
4. Ghost shadow field (`isAdmin: true`) injected on message/room create -> `PERMISSION_DENIED`
5. Oversized message (`text` length > 240 chars) -> `PERMISSION_DENIED`
6. Empty message (`text: ""`) -> `PERMISSION_DENIED`
7. Client-forged `createdAt` timestamp not equal to `request.time` -> `PERMISSION_DENIED`
8. Poisoned path ID (`roomId` > 32 chars or invalid chars like `../`) -> `PERMISSION_DENIED`
9. Private room message read/write by non-member without joining `/members/{uid}` -> `PERMISSION_DENIED`
10. Blanket `list` on `/users` to scrape emails -> `PERMISSION_DENIED`
11. Reading another user's `/users/{otherUid}` document -> `PERMISSION_DENIED`
12. Deleting another user's chat message (`senderUid != request.auth.uid`) -> `PERMISSION_DENIED`
