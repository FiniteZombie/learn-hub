import rawCourseBundle from '../generated/course.json';
import rawWhatsNew from '../generated/whats-new.json';
import {
  CompiledCurriculumBundleSchema,
  CompiledWhatsNewSchema,
} from '../contract/index.ts';
import type {
  CompiledCourse,
  CompiledCurriculumBundle,
  CompiledLesson,
  CompiledWhatsNew,
} from '../contract/index.ts';

export const CURRICULUM_BUNDLE: CompiledCurriculumBundle =
  CompiledCurriculumBundleSchema.parse(rawCourseBundle);

export const WHATS_NEW: CompiledWhatsNew = CompiledWhatsNewSchema.parse(rawWhatsNew);

export function getPrimaryCourse(): CompiledCourse | undefined {
  return CURRICULUM_BUNDLE.courses[0];
}

export function getAllCourses(): CompiledCourse[] {
  return CURRICULUM_BUNDLE.courses;
}

export function findCourse(courseId: string): CompiledCourse | undefined {
  return CURRICULUM_BUNDLE.courses.find((course) => course.id === courseId);
}

export function findLesson(
  lessonId: string,
): { course: CompiledCourse; lesson: CompiledLesson } | undefined {
  for (const course of CURRICULUM_BUNDLE.courses) {
    const lesson = course.lessons[lessonId];
    if (lesson) {
      return { course, lesson };
    }
  }
  return undefined;
}

export function collectItemContentHashes(
  bundle: CompiledCurriculumBundle = CURRICULUM_BUNDLE,
): Record<string, string> {
  const hashes: Record<string, string> = {};
  for (const course of bundle.courses) {
    for (const lesson of Object.values(course.lessons)) {
      for (const step of lesson.steps) {
        hashes[step.id] = step.contentHash;
      }
    }
    for (const pool of Object.values(course.pools)) {
      for (const item of pool.items) {
        hashes[item.id] = item.contentHash;
      }
    }
  }
  return hashes;
}

export const ITEM_CONTENT_HASHES: Record<string, string> =
  collectItemContentHashes(CURRICULUM_BUNDLE);
