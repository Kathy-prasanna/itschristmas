# Security Specification — Vaangoo Velaadalaam

## 1. Data Invariants
1. **Six-Member Hard Cap**: `config/game.participantCount` can never exceed `6` (`maxParticipants == 6`), and no `/participants/{uid}` document can be created once `registrationClosed == true` or without a valid active `/invites/{inviteToken}` (unless created by the Organizer).
2. **No Self-Assignment & One-Time Assignment Lock**: Every `/assignments/{chrisMomId}` must satisfy `chrisMomId != chrisChildId`, and non-admin creation is allowed only when `config/game.assignmentsGenerated == false && participantCount == 6`, atomically flipping `assignmentsGenerated` to `true` via `getAfter`.
3. **Private Assignment Isolation**: Only the `chrisMomId` owner or a verified Admin (`isAdmin()`) may `get` `/assignments/{chrisMomId}`. Listing `/assignments` is forbidden (`allow list: if false`).
4. **Anonymous Public Dare Board**: `/dares/{dareId}` never stores `senderId` or `senderName`. Creation requires `incoming().chrisChildId == get(/assignments/$(request.auth.uid)).data.chrisChildId` and atomic creation of `/dareSecrets/{dareId}` via `existsAfter`.
5. **Protected Sender Identity**: `/dareSecrets/{dareId}` is readable (`get`) only by the `senderId` author or `isAdmin()`, and listable only with `resource.data.senderId == request.auth.uid`.
6. **Zero PII & Zero Password Storage**: Passwords are never stored in Firestore; authentication uses Firebase Auth. `/usernames/{usernameLower}` contains only synthetic non-PII handles (`@vaangoo-family.app`) and disallows `list`.
7. **Organizer-Only Reset & Moderation**: Resetting assignments, archiving dares, toggling `dareBoardOpen`, and rotating invites require `isAdmin()`.
8. **Temporal & Key Integrity**: All `createdAt` / `updatedAt` timestamps must equal `request.time`, and every write enforces exact allowed keys via `hasAll` / `hasOnly` and `affectedKeys().hasOnly`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Self-Assignment Tampering**: `create /assignments/user1` with `{ chrisMomId: "user1", chrisChildId: "user1", ... }` -> Denied (`chrisMomId != chrisChildId`).
2. **Snooping Another Participant's Assignment**: `get /assignments/user2` authenticated as `user1` -> Denied (`request.auth.uid == chrisMomId || isAdmin()`).
3. **Listing All Assignments**: `list /assignments` authenticated as regular participant `user1` -> Denied (`allow list: if false`).
4. **7th Participant Registration Overflow**: `create /participants/user7` when `config/game.participantCount == 6` -> Denied (`participantCount < 6`).
5. **Uninvited Registration**: `create /participants/user3` with `{ inviteToken: "fake_token_12345678" }` -> Denied (`exists(/invites/...) && active == true`).
6. **Duplicate Username Hijack**: `create /usernames/santa` when `/usernames/santa` already exists -> Denied (`!exists(/usernames/santa)`).
7. **Privilege Escalation on Admin Collection**: `create /admins/user1` authenticated as `user1` after `config/game` already exists -> Denied (`isAdmin()`).
8. **Spoofed Dare Recipient**: `create /dares/dare1` by `user1` targeting `user3` when `user1`'s assigned `chrisChildId` is `user2` -> Denied (`incoming().chrisChildId == get(/assignments/user1).data.chrisChildId`).
9. **Orphan Dare Without Secret Sender Record**: `create /dares/dare2` without creating `/dareSecrets/dare2` in the same batch -> Denied (`existsAfter(/dareSecrets/dare2)`).
10. **Reading Another User's Dare Secret**: `get /dareSecrets/dareOfUser2` authenticated as `user1` -> Denied (`existing().senderId == request.auth.uid || isAdmin()`).
11. **Deleting Another User's Dare**: `delete /dares/dareOfUser2` authenticated as `user1` -> Denied (`get(/dareSecrets/...).data.senderId == request.auth.uid || isAdmin()`).
12. **Shadow Field / Oversized Dare Payload**: `create /dares/dare3` with `description` > 300 chars or extra field `{ senderId: "spoof" }` -> Denied (`isValidDare()` size and `hasOnly` check).
