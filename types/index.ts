// types/index.ts

// User Document
export interface UserDocument {
  _key: string;
  _id: string;
  email: string;
  name: string;
  passwordHash: string;
  role: 'student' | 'teacher' | 'admin';
  age?: number;
  readingLevel: 'beginner' | 'intermediate' | 'advanced';
  createdAt: string;
  updatedAt: string;
}

// Story Document
export interface StoryDocument {
  _key: string;
  _id: string;
  userId: string;
  title: string;
  description: string;
  genre: string;
  ageRange: string;
  readingLevel: string;
  coverImageId: string;
  totalPages: number;
  isInteractive: boolean;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

// Page Document
export interface PageDocument {
  _key: string;
  _id: string;
  storyId: string;
  pageNumber: number;
  text: string;
  imageId: string;
  imagePrompt: string;
  choices?: string[];
  teacherNotes?: string;
  vocabulary?: string[];
}

// Image Document (stored in ArangoDB)
export interface ImageDocument {
  _key: string;
  _id: string;
  storyId: string;
  pageNumber: number;
  mimeType: string;
  base64Data: string;
  size: number;
  width: number;
  height: number;
  prompt: string;
  createdAt: string;
}

// Progress Document
export interface ProgressDocument {
  _key: string;
  _id: string;
  userId: string;
  storyId: string;
  currentPageNumber: number;
  completedPages: number[];
  choicesMade: ChoiceMadeDocument[];
  timeSpent: number;
  lastReadAt: string;
  isCompleted: boolean;
  completedAt?: string;
}

// Choice Document
export interface ChoiceDocument {
  _key: string;
  _id: string;
  pageId: string;
  text: string;
  nextPageNumber: number;
  order: number;
}

// Choice Made (embedded in Progress)
export interface ChoiceMadeDocument {
  pageId: string;
  choiceId: string;
  timestamp: string;
}
