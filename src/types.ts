export type ScreenMode = 'standby' | 'inbox' | 'message' | 'pin' | 'calling';

export type ActiveModal = 'note' | 'editor' | 'spotify' | null;

export type PhoneMotion = 'idle' | 'vibrate' | 'shake';

export interface SecretPhoto {
  id: string;
  src: string;
  alt: string;
  caption: string;
}

export interface SmsMessage {
  id: string;
  sender: string;
  title: string;
  time: string;
  locked: boolean;
  read: boolean;
  hasMelody: boolean;
  pages: string[];
  photos?: SecretPhoto[];
}

export interface GiftConfig {
  recipient: string;
  sender: string;
  secretPin: string;
  stickyNoteLabel: string;
  stickyNoteModalText: string;
  secretMessageBody: string;
  spotifyTrackUrl: string;
}
