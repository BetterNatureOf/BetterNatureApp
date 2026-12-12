import { create } from 'zustand';
import workspaces from '../../functions/lib/accountWorkspaces';

// Roles supported across the app:
//   member            — regular volunteer
//   restaurant        — restaurant partner submitting food donations
//   chapter_president — leads a single chapter
//   executive         — C-suite, full org-wide controls
export const ROLES = {
  MEMBER: 'member',
  RESTAURANT: 'restaurant',
  PRESIDENT: 'chapter_president',
  EXECUTIVE: 'executive',
};

function savedWorkspace(uid) {
  try { return typeof window !== 'undefined' ? window.localStorage?.getItem(`bn.workspace.${uid}`) : null; } catch { return null; }
}

const useAuthStore = create((set) => ({
  user: null,
  session: null,
  isLoading: true,
  isAuthenticated: false,
  role: null,
  workspace: null,

  setUser: (user) =>
    set((state) => ({
      user,
      isAuthenticated: !!user,
      role: user?.role || ROLES.MEMBER,
      workspace: user ? workspaces.workspaceFor(user, state.user?.id === user.id ? state.workspace : savedWorkspace(user.id)) : null,
    })),
  setWorkspace: (requested) => set(state => {
    const workspace = workspaces.workspaceFor(state.user, requested);
    try {
      if (typeof window !== 'undefined' && state.user?.id) {
        window.localStorage?.setItem(`bn.workspace.${state.user.id}`, workspace);
        // Re-mounted navigators must read a route belonging to this view.
        if (window.history?.replaceState && window.location) window.history.replaceState(null,'',`${window.location.pathname}${window.location.search}#/${workspace === 'partner' ? 'restaurant' : 'home'}`);
      }
    } catch {}
    return {workspace};
  }),
  setSession: (session) => set({ session }),
  setLoading: (isLoading) => set({ isLoading }),
  setRole: (role) =>
    set((state) => ({
      role,
      user: state.user ? { ...state.user, role } : state.user,
      workspace: workspaces.workspaceFor(state.user ? {...state.user,role} : null,state.workspace),
    })),
  signOut: () => {
    // Wipe the persisted navigation state too — otherwise a freshly signed-out
    // user would briefly try to restore a route that requires auth.
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('BN_NAV_STATE_v1');
      }
    } catch {}
    set({ user: null, session: null, isAuthenticated: false, role: null, workspace: null });
  },
}));

export default useAuthStore;
