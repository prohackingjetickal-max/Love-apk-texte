# Security Specification — LoveLink

## 1. Data Invariants
1. **PII Isolation**: Private email and photo URLs reside strictly in `/users/{userId}/private/account`, readable and writable only by `userId`.
2. **Verified Identity**: All read/write operations require `request.auth != null && request.auth.token.email_verified == true`.
3. **Couple Room Isolation**: Subcollections under `/couples/{coupleRoomId}` (`quizState`, `boardState`, `challenges`, `attentions`, `messages`, `mediaChunks`, `calls`, `candidates`, `reactions`) are accessible exclusively by `user1Id` or `user2Id` of that specific couple document.
4. **No Enumeration / Scraping**: `allow list` is disabled on `/users`, `/userProfiles`, `/inviteCodes`, `/couples`, and `/mediaChunks`. Subcollection `list` queries (`challenges`, `attentions`, `messages`, `calls`, `candidates`, `reactions`) enforce `senderUid`/`recipientUid` or `callerUid`/`calleeUid` against `request.auth.uid` without `get()` lookups.
5. **Atomic Pairing Integrity**: Claiming an invite code updates `/inviteCodes/{code}` (`claimed: true`), `/couples/{coupleRoomId}` (`user2Id`, `status: 'paired'`), and `/userProfiles/{uid}` (`coupleRoomId`) atomically using `getAfter()`/`existsAfter()`.
6. **Terminal State Locking**: Once a `SecretChallenge` reaches `status == 'completed'`, or a `CallSession` reaches `status in ['ended', 'declined']`, no further updates are permitted.
7. **Temporal Integrity**: `createdAt`, `updatedAt`, and `moodUpdatedAt` must equal `request.time`.

## 2. Dirty Dozen Attack Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated Write**: Writing `/userProfiles/u1` with `auth == null`.
2. **Unverified Email Write**: Writing `/couples/room1` with `email_verified: false`.
3. **PII Snooping**: User `u2` reading `/users/u1/private/account`.
4. **Identity Spoofing**: User `u2` creating `/userProfiles/u1` or setting `senderUid: 'u1'` in `/messages/m1`.
5. **Shadow / Ghost Field Injection**: Creating `/messages/m1` with extra field `isAdmin: true`.
6. **Invite Code Enumeration**: Running a `list` query on `/inviteCodes` or `/couples`.
7. **Self-Pairing Attack**: User `u1` attempting to claim their own invite code or join as `user2Id` on their own waiting room.
8. **Double-Claim Invite Attack**: User `u3` attempting to claim an already-claimed `/inviteCodes/LUV942`.
9. **Cross-Couple Intrusion**: User `u3` (not in `room1`) reading or updating `/couples/room1/calls/c1`.
10. **Terminal State Tampering**: User `u1` updating a `CallSession` after `status == 'ended'` or `SecretChallenge` after `status == 'completed'`.
11. **Resource Exhaustion / ID Poisoning**: Creating a `MediaChunk` with > 420KB data or 2KB document ID.
12. **Client Timestamp Forgery**: Creating a `ChatMessage` or `CallReaction` with a backdated `createdAt` instead of `request.time`.
