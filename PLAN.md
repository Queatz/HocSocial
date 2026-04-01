I'll update the entire platform design with your specific technology stack. Let me create comprehensive documentation with Next.js, Qwen AI, ArangoDB, and custom image storage.


# AI Interactive Story Platform - Technical Specification

Based on your technology choices, here's the complete architecture and implementation guide.

---

## **Technology Stack**

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 14 (App Router) |
| AI | Qwen (Alibaba Cloud) |
| Database | ArangoDB |
| Image Storage | ArangoDB (base64/binary) |
| Image Serving | Custom API endpoint |
| Styling | Tailwind CSS |
| State Management | React Context + Zustand |
| Authentication | NextAuth.js |

---

## **Project Structure**

```
ai-story-platform/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   └── register/
│   ├── (dashboard)/
│   │   ├── layout.tsx
│   │   └── page.tsx              # Main screen
│   ├── story/
│   │   └── [id]/
│   │       └── page.tsx          # Story reader screen
│   ├── writer/
│   │   └── page.tsx              # Story writer screen
│   ├── teacher/
│   │   └── page.tsx              # Teacher dashboard
│   ├── api/
│   │   ├── stories/
│   │   ├── progress/
│   │   ├── images/
│   │   │   └── [id]/
│   │   │       └── route.ts      # Image serving endpoint
│   │   └── ai/
│   │       └── generate/
│   │           └── route.ts      # Qwen AI integration
│   └── layout.tsx
├── components/
│   ├── dashboard/
│   ├── story-reader/
│   ├── story-writer/
│   └── ui/
├── lib/
│   ├── arango.ts                 # ArangoDB client
│   ├── qwen.ts                   # Qwen AI client
│   ├── image-service.ts          # Image handling
│   └── utils.ts
├── types/
│   └── index.ts
├── .env.local
└── package.json
```

---

## **ArangoDB Schema Design**

### **Collections**

```typescript
// lib/arango.ts
import { Database } from 'arangojs';

export const db = new Database({
  url: process.env.ARANGODB_URL,
  databaseName: process.env.ARANGODB_DATABASE,
  auth: {
    username: process.env.ARANGODB_USERNAME,
    password: process.env.ARANGODB_PASSWORD,
  },
});

// Collection names
export const COLLECTIONS = {
  USERS: 'users',
  STORIES: 'stories',
  PAGES: 'pages',
  PROGRESS: 'progress',
  IMAGES: 'images',
  CHOICES: 'choices',
};

// Initialize collections
export async function initializeCollections() {
  const collections = Object.values(COLLECTIONS);
  
  for (const name of collections) {
    try {
      await db.collection(name);
    } catch {
      await db.createCollection(name);
    }
  }

  // Create indexes for better query performance
  const stories = db.collection(COLLECTIONS.STORIES);
  await stories.createIndex({ type: 'persistent', fields: ['userId', 'createdAt'] });
  
  const progress = db.collection(COLLECTIONS.PROGRESS);
  await progress.createIndex({ type: 'persistent', fields: ['userId', 'storyId'] });
  
  const images = db.collection(COLLECTIONS.IMAGES);
  await images.createIndex({ type: 'persistent', fields: ['storyId', 'pageNumber'] });
}
```

### **Document Structures**

```typescript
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
  coverImageId: string;  // Reference to images collection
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
  imageId: string;  // Reference to images collection
  imagePrompt: string;
  choices?: string[];  // References to choices collection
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
  base64Data: string;  // Base64 encoded image
  size: number;  // Size in bytes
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
  timeSpent: number;  // Total seconds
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
```

---

## **Qwen AI Integration**

```typescript
// lib/qwen.ts
import axios from 'axios';

const QWEN_API_KEY = process.env.QWEN_API_KEY;
const QWEN_BASE_URL = 'https://dashscope.aliyuncs.com/api/v1';

export interface StoryGenerationParams {
  title: string;
  genre: string;
  ageRange: string;
  readingLevel: string;
  characters: string;
  theme: string;
  moral: string;
  interactive: boolean;
}

export interface GenerationProgress {
  stage: 'outline' | 'text' | 'images' | 'complete';
  progress: number;
  currentPage?: number;
  totalPages?: number;
}

export async function generateStory(
  params: StoryGenerationParams,
  onProgress?: (progress: GenerationProgress) => void
) {
  const { title, genre, ageRange, readingLevel, characters, theme, moral, interactive } = params;

  // Stage 1: Generate story outline with 12 pages
  onProgress?.({ stage: 'outline', progress: 10 });

  const outlinePrompt = `
You are a children's story writer. Create an engaging ${genre} story with exactly 12 pages.

Story Details:
- Title: ${title || 'Untitled Adventure'}
- Genre: ${genre}
- Age Range: ${ageRange} years old
- Reading Level: ${readingLevel}
- Main Characters: ${characters}
- Theme/Setting: ${theme}
- Moral/Lesson: ${moral}
- Interactive: ${interactive ? 'Yes, include 2-3 decision points' : 'No'}

Requirements:
1. Each page should have 80-120 words of story text
2. Language should be appropriate for ${ageRange} year olds
3. Include vivid descriptions for image generation
4. ${interactive ? 'Add choices at pages 4, 8, and 11 where readers decide what happens' : ''}

Return ONLY valid JSON in this format:
{
  "title": "Story Title",
  "pages": [
    {
      "pageNumber": 1,
      "text": "Full story text for this page...",
      "imagePrompt": "Detailed visual description for image generation...",
      "teacherNotes": "Educational notes for teachers...",
      "vocabulary": ["word1", "word2"],
      ${interactive ? '"choices": [{"text": "Choice A", "nextPageNumber": 5}, {"text": "Choice B", "nextPageNumber": 6}]' : '"choices": []'}
    }
  ]
}
`;

  const outlineResponse = await axios.post(
    `${QWEN_BASE_URL}/services/aigc/text-generation/generation`,
    {
      model: 'qwen-max',
      input: {
        messages: [
          {
            role: 'system',
            content: 'You are a professional children\'s book author. Always respond with valid JSON only.'
          },
          {
            role: 'user',
            content: outlinePrompt
          }
        ]
      },
      parameters: {
        result_format: 'message',
        temperature: 0.7,
        max_tokens: 4000
      }
    },
    {
      headers: {
        'Authorization': `Bearer ${QWEN_API_KEY}`,
        'Content-Type': 'application/json'
      }
    }
  );

  const storyData = JSON.parse(outlineResponse.data.output.choices[0].message.content);
  onProgress?.({ stage: 'outline', progress: 30 });

  return storyData;
}

export async function generateImagePrompt(
  sceneDescription: string,
  ageRange: string,
  style: string = 'children\'s book illustration'
) {
  const prompt = `
Create a detailed image generation prompt for a children's book illustration.

Scene: ${sceneDescription}
Target Age: ${ageRange} years old
Style: ${style}

Requirements:
- Colorful and engaging
- Age-appropriate content
- Clear main subjects
- Whimsical and friendly tone
- High quality illustration style

Return only the image prompt text, no additional explanation.
`;

  const response = await axios.post(
    `${QWEN_BASE_URL}/services/aigc/text-generation/generation`,
    {
      model: 'qwen-turbo',
      input: {
        messages: [
          { role: 'user', content: prompt }
        ]
      },
      parameters: {
        result_format: 'message',
        temperature: 0.8,
        max_tokens: 500
      }
    },
    {
      headers: {
        'Authorization': `Bearer ${QWEN_API_KEY}`,
        'Content-Type': 'application/json'
      }
    }
  );

  return response.data.output.choices[0].message.content.trim();
}

export async function generateImageWithQwenVL(
  prompt: string
): Promise<{ base64: string; mimeType: string }> {
  // Qwen VL for image generation
  const response = await axios.post(
    `${QWEN_BASE_URL}/services/aigc/image-generation/generation`,
    {
      model: 'wanx-v1',
      input: {
        prompt: `Children's book illustration, ${prompt}, colorful, whimsical, high quality, digital art`
      },
      parameters: {
        style: '<cartoon>',
        size: '1024x1024',
        n: 1
      }
    },
    {
      headers: {
        'Authorization': `Bearer ${QWEN_API_KEY}`,
        'Content-Type': 'application/json'
      }
    }
  );

  // Download and convert to base64
  const imageUrl = response.data.output.results[0].url;
  const imageResponse = await axios.get(imageUrl, { responseType: 'arraybuffer' });
  
  const base64 = Buffer.from(imageResponse.data).toString('base64');
  const mimeType = imageResponse.headers['content-type'] || 'image/png';

  return { base64, mimeType };
}
```

---

## **Image Storage & Serving API**

```typescript
// lib/image-service.ts
import { db, COLLECTIONS } from './arango';
import { ImageDocument } from '@/types';

export async function storeImage(
  storyId: string,
  pageNumber: number,
  base64Data: string,
  mimeType: string,
  prompt: string
): Promise<string> {
  const images = db.collection(COLLECTIONS.IMAGES);
  
  // Calculate image dimensions (you may want to use a library like 'probe-image-size')
  const size = Buffer.from(base64Data, 'base64').length;
  
  const imageDoc: Omit<ImageDocument, '_key' | '_id'> = {
    storyId,
    pageNumber,
    mimeType,
    base64Data,
    size,
    width: 1024,
    height: 1024,
    prompt,
    createdAt: new Date().toISOString()
  };

  const result = await images.save(imageDoc);
  return result._key;
}

export async function getImage(imageKey: string): Promise<ImageDocument | null> {
  const images = db.collection(COLLECTIONS.IMAGES);
  try {
    const image = await images.document(imageKey) as ImageDocument;
    return image;
  } catch {
    return null;
  }
}

export async function getStoryImages(storyId: string): Promise<ImageDocument[]> {
  const { aql } = require('arangojs');
  const images = db.collection(COLLECTIONS.IMAGES);
  
  const cursor = await db.query(aql`
    FOR image IN ${images}
    FILTER image.storyId == ${storyId}
    SORT image.pageNumber ASC
    RETURN image
  `);
  
  return cursor.all() as Promise<ImageDocument[]>;
}

export async function deleteImage(imageKey: string): Promise<void> {
  const images = db.collection(COLLECTIONS.IMAGES);
  await images.remove(imageKey);
}
```

```typescript
// app/api/images/[id]/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { getImage } from '@/lib/image-service';

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const image = await getImage(params.id);
    
    if (!image) {
      return NextResponse.json({ error: 'Image not found' }, { status: 404 });
    }

    // Decode base64 to buffer
    const buffer = Buffer.from(image.base64Data, 'base64');

    // Return image with proper headers
    return new NextResponse(buffer, {
      headers: {
        'Content-Type': image.mimeType,
        'Content-Length': buffer.length.toString(),
        'Cache-Control': 'public, max-age=31536000, immutable'
      }
    });
  } catch (error) {
    console.error('Image fetch error:', error);
    return NextResponse.json({ error: 'Failed to fetch image' }, { status: 500 });
  }
}
```

---

## **API Routes**

### **Stories API**

```typescript
// app/api/stories/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db, COLLECTIONS } from '@/lib/arango';
import { auth } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { aql } = require('arangojs');
    const stories = db.collection(COLLECTIONS.STORIES);
    
    const cursor = await db.query(aql`
      FOR story IN ${stories}
      FILTER story.userId == ${session.user.id}
      SORT story.updatedAt DESC
      RETURN story
    `);

    const storyList = await cursor.all();
    return NextResponse.json(storyList);
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch stories' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const stories = db.collection(COLLECTIONS.STORIES);

    const storyDoc = {
      ...body,
      userId: session.user.id,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isPublished: false
    };

    const result = await stories.save(storyDoc);
    
    return NextResponse.json({
      ...storyDoc,
      _key: result._key,
      _id: result._id
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: 'Failed to create story' }, { status: 500 });
  }
}
```

### **Progress API**

```typescript
// app/api/progress/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { db, COLLECTIONS } from '@/lib/arango';
import { auth } from '@/lib/auth';

export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const storyId = searchParams.get('storyId');

    const { aql } = require('arangojs');
    const progress = db.collection(COLLECTIONS.PROGRESS);

    if (storyId) {
      const cursor = await db.query(aql`
        FOR p IN ${progress}
        FILTER p.userId == ${session.user.id} && p.storyId == ${storyId}
        RETURN p
      `);
      const result = await cursor.all();
      return NextResponse.json(result[0] || null);
    } else {
      const cursor = await db.query(aql`
        FOR p IN ${progress}
        FILTER p.userId == ${session.user.id}
        RETURN p
      `);
      const result = await cursor.all();
      return NextResponse.json(result);
    }
  } catch (error) {
    return NextResponse.json({ error: 'Failed to fetch progress' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const progress = db.collection(COLLECTIONS.PROGRESS);

    // Check if progress exists
    const { aql } = require('arangojs');
    const cursor = await db.query(aql`
      FOR p IN ${progress}
      FILTER p.userId == ${session.user.id} && p.storyId == ${body.storyId}
      RETURN p
    `);
    const existing = await cursor.all();

    if (existing.length > 0) {
      // Update existing
      await progress.update(existing[0]._key, {
        ...body,
        updatedAt: new Date().toISOString()
      });
      return NextResponse.json(existing[0]);
    } else {
      // Create new
      const doc = {
        ...body,
        userId: session.user.id,
        createdAt: new Date().toISOString(),
        lastReadAt: new Date().toISOString()
      };
      const result = await progress.save(doc);
      return NextResponse.json({ ...doc, _key: result._key }, { status: 201 });
    }
  } catch (error) {
    return NextResponse.json({ error: 'Failed to save progress' }, { status: 500 });
  }
}
```

### **AI Generation API**

```typescript
// app/api/ai/generate/route.ts
import { NextRequest, NextResponse } from 'next/server';
import { generateStory, generateImageWithQwenVL } from '@/lib/qwen';
import { db, COLLECTIONS } from '@/lib/arango';
import { storeImage } from '@/lib/image-service';
import { auth } from '@/lib/auth';

export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    
    // Create story document first
    const stories = db.collection(COLLECTIONS.STORIES);
    const storyDoc = {
      userId: session.user.id,
      title: body.title || 'Untitled Story',
      description: body.theme,
      genre: body.genre,
      ageRange: body.ageRange,
      readingLevel: body.readingLevel,
      totalPages: 12,
      isInteractive: body.interactive,
      isPublished: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    const storyResult = await stories.save(storyDoc);
    const storyId = storyResult._key;

    // Generate story content with Qwen
    const storyData = await generateStory(body, (progress) => {
      // Could emit via WebSocket for real-time updates
      console.log('Generation progress:', progress);
    });

    // Generate and store images for each page
    const pages = db.collection(COLLECTIONS.PAGES);
    const choices = db.collection(COLLECTIONS.CHOICES);

    for (const pageData of storyData.pages) {
      // Generate image
      const { base64, mimeType } = await generateImageWithQwenVL(pageData.imagePrompt);
      
      // Store image in ArangoDB
      const imageKey = await storeImage(
        storyId,
        pageData.pageNumber,
        base64,
        mimeType,
        pageData.imagePrompt
      );

      // Create page document
      const pageDoc = {
        storyId,
        pageNumber: pageData.pageNumber,
        text: pageData.text,
        imageId: imageKey,
        imagePrompt: pageData.imagePrompt,
        teacherNotes: pageData.teacherNotes,
        vocabulary: pageData.vocabulary,
        choices: [] as string[]
      };

      const pageResult = await pages.save(pageDoc);
      const pageId = pageResult._key;

      // Create choices if interactive
      if (pageData.choices && pageData.choices.length > 0) {
        const choiceKeys: string[] = [];
        
        for (const choiceData of pageData.choices) {
          const choiceDoc = {
            pageId,
            text: choiceData.text,
            nextPageNumber: choiceData.nextPageNumber,
            order: choiceKeys.length
          };
          
          const choiceResult = await choices.save(choiceDoc);
          choiceKeys.push(choiceResult._key);
        }

        // Update page with choice references
        await pages.update(pageId, { choices: choiceKeys });
      }
    }

    // Generate cover image
    const coverPrompt = `Book cover for "${storyData.title}", ${body.genre} story for ${body.ageRange} year olds, colorful, attractive`;
    const { base64: coverBase64, mimeType: coverMimeType } = await generateImageWithQwenVL(coverPrompt);
    const coverImageKey = await storeImage(storyId, 0, coverBase64, coverMimeType, coverPrompt);

    // Update story with cover image
    await stories.update(storyId, { coverImageId: coverImageKey, isPublished: true });

    return NextResponse.json({
      storyId,
      title: storyData.title,
      totalPages: 12,
      message: 'Story generated successfully'
    });

  } catch (error) {
    console.error('Generation error:', error);
    return NextResponse.json({ 
      error: 'Failed to generate story',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
```

---

## **Frontend Components**

### **Main Dashboard**

```typescript
// app/(dashboard)/page.tsx
'use client';

import { useEffect, useState } from 'react';
import StoryCard from '@/components/dashboard/StoryCard';
import StatsCard from '@/components/dashboard/StatsCard';
import { BookOpen, Plus, Clock, Trophy } from 'lucide-react';

interface Story {
  _key: string;
  title: string;
  genre: string;
  coverImageId: string;
  totalPages: number;
  isCompleted: boolean;
}

interface Progress {
  storyId: string;
  currentPageNumber: number;
  completedPages: number[];
  isCompleted: boolean;
  lastReadAt: string;
}

export default function Dashboard() {
  const [stories, setStories] = useState<Story[]>([]);
  const [progress, setProgress] = useState<Progress[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  async function loadDashboardData() {
    try {
      const [storiesRes, progressRes] = await Promise.all([
        fetch('/api/stories'),
        fetch('/api/progress')
      ]);

      const storiesData = await storiesRes.json();
      const progressData = await progressRes.json();

      setStories(storiesData);
      setProgress(progressData);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setLoading(false);
    }
  }

  const getProgressForStory = (storyId: string) => {
    return progress.find(p => p.storyId === storyId);
  };

  const stats = {
    storiesRead: progress.filter(p => p.isCompleted).length,
    inProgress: progress.filter(p => !p.isCompleted).length,
    totalPagesRead: progress.reduce((acc, p) => acc + p.completedPages.length, 0),
    timeSpent: 0 // Calculate from progress data
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Welcome Back!</h1>
              <p className="text-gray-600 mt-1">Continue your reading journey</p>
            </div>
            <button
              onClick={() => window.location.href = '/writer'}
              className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-xl font-semibold hover:opacity-90 transition shadow-lg"
            >
              <Plus className="w-5 h-5" />
              Create Story
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          <StatsCard
            icon={BookOpen}
            label="Stories Read"
            value={stats.storiesRead}
            color="purple"
          />
          <StatsCard
            icon={Clock}
            label="In Progress"
            value={stats.inProgress}
            color="blue"
          />
          <StatsCard
            icon={Trophy}
            label="Pages Completed"
            value={stats.totalPagesRead}
            color="green"
          />
          <StatsCard
            icon={Trophy}
            label="Total Stories"
            value={stories.length}
            color="orange"
          />
        </div>

        {/* Continue Reading */}
        {progress.filter(p => !p.isCompleted).length > 0 && (
          <section className="mb-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Continue Reading</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {progress
                .filter(p => !p.isCompleted)
                .slice(0, 3)
                .map(prog => {
                  const story = stories.find(s => s._key === prog.storyId);
                  if (!story) return null;
                  return (
                    <StoryCard
                      key={story._key}
                      story={story}
                      progress={prog}
                      onClick={() => window.location.href = `/story/${story._key}`}
                    />
                  );
                })}
            </div>
          </section>
        )}

        {/* All Stories */}
        <section>
          <h2 className="text-2xl font-bold text-gray-900 mb-4">My Stories</h2>
          {stories.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-2xl shadow-sm">
              <BookOpen className="w-16 h-16 text-gray-300 mx-auto mb-4" />
              <p className="text-gray-500 text-lg">No stories yet</p>
              <button
                onClick={() => window.location.href = '/writer'}
                className="mt-4 text-purple-600 font-semibold hover:underline"
              >
                Create your first story →
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {stories.map(story => (
                <StoryCard
                  key={story._key}
                  story={story}
                  progress={getProgressForStory(story._key)}
                  onClick={() => window.location.href = `/story/${story._key}`}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
```

### **Story Reader Component**

```typescript
// app/story/[id]/page.tsx
'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Volume2, ChevronLeft, ChevronRight, BookOpen } from 'lucide-react';

interface Page {
  _key: string;
  pageNumber: number;
  text: string;
  imageId: string;
  choices?: string[];
  teacherNotes?: string;
  vocabulary?: string[];
}

interface Choice {
  _key: string;
  text: string;
  nextPageNumber: number;
}

export default function StoryReader({ params }: { params: { id: string } }) {
  const [pages, setPages] = useState<Page[]>([]);
  const [currentPage, setCurrentPage] = useState(0);
  const [choices, setChoices] = useState<Choice[]>([]);
  const [teacherMode, setTeacherMode] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadStory(params.id);
  }, [params.id]);

  async function loadStory(storyId: string) {
    try {
      const [pagesRes, progressRes] = await Promise.all([
        fetch(`/api/stories/${storyId}/pages`),
        fetch(`/api/progress?storyId=${storyId}`)
      ]);

      const pagesData = await pagesRes.json();
      const progressData = await progressRes.json();

      setPages(pagesData);
      
      if (progressData) {
        setCurrentPage(progressData.currentPageNumber - 1);
      }
    } catch (error) {
      console.error('Failed to load story:', error);
    } finally {
      setLoading(false);
    }
  }

  async function loadChoices(pageId: string) {
    const res = await fetch(`/api/choices?pageId=${pageId}`);
    const data = await res.json();
    setChoices(data);
  }

  useEffect(() => {
    if (pages[currentPage]?.choices) {
      loadChoices(pages[currentPage]._key);
    } else {
      setChoices([]);
    }
  }, [currentPage, pages]);

  async function handleChoice(choice: Choice) {
    // Save choice to progress
    await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: params.id,
        currentPageNumber: choice.nextPageNumber,
        choicesMade: [...(progress?.choicesMade || []), {
          pageId: pages[currentPage]._key,
          choiceId: choice._key,
          timestamp: new Date().toISOString()
        }]
      })
    });

    // Navigate to chosen page
    const nextPageIndex = pages.findIndex(p => p.pageNumber === choice.nextPageNumber);
    setCurrentPage(nextPageIndex);
  }

  async function saveProgress() {
    await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        storyId: params.id,
        currentPageNumber: pages[currentPage].pageNumber,
        completedPages: [...new Set([
          ...(progress?.completedPages || []),
          pages[currentPage].pageNumber
        ])]
      })
    });
  }

  function readAloud(text: string) {
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.9;
      utterance.pitch = 1;
      speechSynthesis.speak(utterance);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  const page = pages[currentPage];
  const progress = ((currentPage + 1) / pages.length) * 100;

  return (
    <div className="min-h-screen bg-white">
      {/* Progress Bar */}
      <div className="fixed top-0 left-0 right-0 h-1 bg-gray-200 z-50">
        <motion.div
          className="h-full bg-gradient-to-r from-purple-600 to-blue-600"
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
        />
      </div>

      {/* Header Controls */}
      <div className="fixed top-4 right-4 flex gap-2 z-40">
        <button
          onClick={() => setTeacherMode(!teacherMode)}
          className={`px-4 py-2 rounded-lg font-medium transition ${
            teacherMode
              ? 'bg-purple-600 text-white'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          📚 Teacher Mode
        </button>
        <button
          onClick={() => readAloud(page.text)}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition"
        >
          <Volume2 className="w-5 h-5" />
          Read Aloud
        </button>
      </div>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto pt-8 pb-32 px-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={page._key}
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -50 }}
            transition={{ duration: 0.3 }}
          >
            {/* Page Image */}
            <div className="mb-8 rounded-2xl overflow-hidden shadow-xl">
              <img
                src={`/api/images/${page.imageId}`}
                alt={`Page ${page.pageNumber}`}
                className="w-full h-96 object-cover"
              />
            </div>

            {/* Story Text */}
            <div className="prose prose-lg max-w-none mb-8">
              <p className="text-2xl leading-relaxed text-gray-800 font-serif">
                {page.text}
              </p>
            </div>

            {/* Teacher Notes */}
            {teacherMode && page.teacherNotes && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="bg-yellow-50 border-l-4 border-yellow-400 p-6 mb-8 rounded-r-lg"
              >
                <h4 className="font-bold text-yellow-800 mb-3 flex items-center gap-2">
                  📖 Teaching Points
                </h4>
                <p className="text-yellow-700">{page.teacherNotes}</p>
                
                {page.vocabulary && page.vocabulary.length > 0 && (
                  <div className="mt-4">
                    <h5 className="font-semibold text-yellow-800 mb-2">Vocabulary:</h5>
                    <div className="flex flex-wrap gap-2">
                      {page.vocabulary.map((word, i) => (
                        <span
                          key={i}
                          className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-full text-sm"
                        >
                          {word}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {/* Interactive Choices */}
            {choices.length > 0 && (
              <div className="mt-8 space-y-3">
                <p className="text-lg font-semibold text-gray-700 mb-4">
                  What happens next?
                </p>
                {choices.map(choice => (
                  <button
                    key={choice._key}
                    onClick={() => handleChoice(choice)}
                    className="w-full text-left p-5 bg-purple-50 hover:bg-purple-100 rounded-xl transition border-2 border-purple-200 hover:border-purple-400 font-medium"
                  >
                    {choice.text}
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Navigation */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t p-4 flex justify-between items-center">
        <button
          onClick={() => {
            setCurrentPage(Math.max(0, currentPage - 1));
            saveProgress();
          }}
          disabled={currentPage === 0}
          className="flex items-center gap-2 px-6 py-3 bg-gray-100 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-200 transition"
        >
          <ChevronLeft className="w-5 h-5" />
          Previous
        </button>

        <span className="text-gray-600 font-medium">
          Page {currentPage + 1} of {pages.length}
        </span>

        {currentPage < pages.length - 1 ? (
          <button
            onClick={() => {
              if (choices.length === 0) {
                setCurrentPage(currentPage + 1);
                saveProgress();
              }
            }}
            disabled={choices.length > 0}
            className="flex items-center gap-2 px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition disabled:opacity-50"
          >
            Next
            <ChevronRight className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={() => {
              saveProgress();
              // Show completion modal
            }}
            className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
          >
            <BookOpen className="w-5 h-5" />
            Finish Story 🎉
          </button>
        )}
      </div>
    </div>
  );
}
```

---

## **Environment Configuration**

```bash
# .env.local

# ArangoDB
ARANGODB_URL=http://localhost:8529
ARANGODB_DATABASE=story_platform
ARANGODB_USERNAME=root
ARANGODB_PASSWORD=your_password

# Qwen AI (Alibaba Cloud)
QWEN_API_KEY=your_qwen_api_key

# NextAuth
NEXTAUTH_SECRET=your_secret
NEXTAUTH_URL=http://localhost:3000

# App
NEXT_PUBLIC_APP_NAME=AI Story Platform
```

---

## **Package Dependencies**

```json
{
  "dependencies": {
    "next": "14.x",
    "react": "18.x",
    "react-dom": "18.x",
    "arangojs": "8.x",
    "axios": "1.x",
    "framer-motion": "10.x",
    "lucide-react": "latest",
    "next-auth": "4.x",
    "tailwindcss": "3.x",
    "zustand": "4.x"
  },
  "devDependencies": {
    "typescript": "5.x",
    "@types/node": "20.x",
    "@types/react": "18.x",
    "autoprefixer": "10.x",
    "postcss": "8.x"
  }
}
```

---

## **Deployment Checklist**

- [ ] Set up ArangoDB cluster (ArangoDB Oasis or self-hosted)
- [ ] Configure Qwen API access (Alibaba Cloud DashScope)
- [ ] Set up Next.js on Vercel or your preferred host
- [ ] Configure environment variables
- [ ] Initialize ArangoDB collections on first deploy
- [ ] Set up authentication provider
- [ ] Configure CORS for image API
- [ ] Enable caching for image endpoints
- [ ] Set up monitoring and logging

---

This architecture gives you a complete AI interactive story platform with Qwen for content generation, ArangoDB for all data storage including images, and Next.js for a fast, modern frontend. The images are stored directly in ArangoDB and served through your API, giving you full control over access and caching.
