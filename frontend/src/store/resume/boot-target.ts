import type { RouteLocationRaw, RouteRecordNameGeneric } from 'vue-router';
import { resumeTarget } from '@/store/resume/resume-target';
import type { RootState } from '@/store/types/root-state';

export function bootTarget(
  state: RootState,
  bootRoute: RouteRecordNameGeneric | null,
): RouteLocationRaw | null {
  return bootRoute === 'collection' ? resumeTarget(state) : null;
}
