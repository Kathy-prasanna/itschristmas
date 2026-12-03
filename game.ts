import type { Timestamp } from 'firebase/firestore';

export interface RosterMember {
  uid: string;
  fullName: string;
  username: string;
  isOrganizer: boolean;
}

export interface GameConfig {
  participantCount: number;
  maxParticipants: number;
  registrationClosed: boolean;
  assignmentsGenerated: boolean;
  generationId: string;
  dareBoardOpen: boolean;
  resetCount: number;
  resetNotificationMessage: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface GameRoster {
  members: RosterMember[];
  updatedAt?: Timestamp;
}

export interface ParticipantProfile {
  uid: string;
  fullName: string;
  username: string;
  inviteToken: string;
  isOrganizer: boolean;
  registeredAt?: Timestamp;
}

export interface PrivateAssignment {
  assignmentId: string;
  chrisMomId: string;
  chrisChildId: string;
  chrisChildName: string;
  chrisChildUsername: string;
  generationId: string;
  revealed: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PublicDare {
  dareId: string;
  chrisChildId: string;
  chrisChildName: string;
  description: string;
  senderLabel: 'Your Secret Chris Mom';
  generationId: string;
  status: 'active' | 'reported' | 'removed';
  archived: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DareSecret {
  dareId: string;
  senderId: string;
  senderName: string;
  chrisChildId: string;
  createdAt?: Timestamp;
}

export interface InviteLink {
  inviteToken: string;
  active: boolean;
  createdBy: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AppView = 'home' | 'register' | 'login' | 'reveal' | 'dares' | 'admin';
