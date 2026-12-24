import { SEED_WORKSPACE } from '../data/seed';
import type { WorkspaceState } from '../types';

const STORAGE_KEY = 'tarteeb_workspace_v1';

export function loadWorkspaceState(): WorkspaceState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_WORKSPACE;
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    if (!parsed || !Array.isArray(parsed.payouts) || !parsed.rules || !parsed.fxRates) {
      return SEED_WORKSPACE;
    }
    return {
      ...SEED_WORKSPACE,
      ...parsed,
      profile: { ...SEED_WORKSPACE.profile, ...(parsed.profile ?? {}) },
      fxRates: { ...SEED_WORKSPACE.fxRates, ...(parsed.fxRates ?? {}) },
      rules: { ...SEED_WORKSPACE.rules, ...(parsed.rules ?? {}) },
    };
  } catch {
    return SEED_WORKSPACE;
  }
}

export function saveWorkspaceState(state: WorkspaceState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

export function clearWorkspaceState(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
