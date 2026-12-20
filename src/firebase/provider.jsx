import { useMemo, useState, useEffect } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { FirebaseContext } from './context';

/**
 * FirebaseProvider manages and provides Firebase services and user authentication state.
 */
export function FirebaseProvider({ children, firebaseApp, firestore, auth }) {
  const [userAuthState, setUserAuthState] = useState({
    authInstance: null,
    user: null,
    userError: null,
  });

  useEffect(() => {
    if (!auth) return undefined;

    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        setUserAuthState({ authInstance: auth, user: firebaseUser, userError: null });
      },
      (error) => {
        console.error('FirebaseProvider: onAuthStateChanged error:', error);
        setUserAuthState({ authInstance: auth, user: null, userError: error });
      }
    );
    return () => unsubscribe();
  }, [auth]);

  const contextValue = useMemo(() => {
    const servicesAvailable = !!(firebaseApp && firestore && auth);
    const isResolved = userAuthState.authInstance === auth;
    return {
      areServicesAvailable: servicesAvailable,
      firebaseApp: servicesAvailable ? firebaseApp : null,
      firestore: servicesAvailable ? firestore : null,
      auth: servicesAvailable ? auth : null,
      user: auth && isResolved ? userAuthState.user : null,
      isUserLoading: auth ? !isResolved : false,
      userError: auth
        ? isResolved
          ? userAuthState.userError
          : null
        : new Error('Auth service not provided.'),
    };
  }, [firebaseApp, firestore, auth, userAuthState]);

  return <FirebaseContext value={contextValue}>{children}</FirebaseContext>;
}
