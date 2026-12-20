import { createContext, useContext, useMemo } from 'react';

export const FirebaseContext = createContext(undefined);

/**
 * Hook to access core Firebase services and user authentication state.
 * Throws error if core services are not available or used outside provider.
 */
export const useFirebase = () => {
  const context = useContext(FirebaseContext);

  if (context === undefined) {
    throw new Error('useFirebase must be used within a FirebaseProvider.');
  }

  if (!context.areServicesAvailable || !context.firebaseApp || !context.firestore || !context.auth) {
    throw new Error('Firebase core services not available. Check FirebaseProvider props.');
  }

  return {
    firebaseApp: context.firebaseApp,
    firestore: context.firestore,
    auth: context.auth,
    user: context.user,
    isUserLoading: context.isUserLoading,
    userError: context.userError,
  };
};

/** Hook to access Firebase Auth instance. */
export const useAuth = () => useFirebase().auth;

/** Hook to access Firestore instance. */
export const useFirestore = () => useFirebase().firestore;

/** Hook to access Firebase App instance. */
export const useFirebaseApp = () => useFirebase().firebaseApp;

export function useMemoFirebase(factory, deps) {
  // eslint-disable-next-line react-hooks/use-memo, react-hooks/exhaustive-deps
  const memoized = useMemo(() => factory(), deps);

  if (typeof memoized !== 'object' || memoized === null) return memoized;
  memoized.__memo = true;

  return memoized;
}

/**
 * Hook specifically for accessing the authenticated user's state.
 */
export const useUser = () => {
  const { user, isUserLoading, userError } = useFirebase();
  return { user, isUserLoading, userError };
};
