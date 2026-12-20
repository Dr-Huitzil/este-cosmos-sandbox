'use client';

import { useState, useEffect } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

/**
 * React hook to subscribe to a single Firestore document in real-time.
 * Handles nullable references without cascading effect renders.
 */
export function useDoc(memoizedDocRef) {
  const [state, setState] = useState({
    target: null,
    data: null,
    error: null,
  });

  useEffect(() => {
    if (!memoizedDocRef) return undefined;

    const unsubscribe = onSnapshot(
      memoizedDocRef,
      (snapshot) => {
        const nextData = snapshot.exists()
          ? { ...snapshot.data(), id: snapshot.id }
          : null;
        setState({ target: memoizedDocRef, data: nextData, error: null });
      },
      () => {
        const contextualError = new FirestorePermissionError({
          operation: 'get',
          path: memoizedDocRef.path,
        });

        setState({ target: memoizedDocRef, data: null, error: contextualError });
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [memoizedDocRef]);

  if (!memoizedDocRef) {
    return { data: null, isLoading: false, error: null };
  }

  if (state.target !== memoizedDocRef) {
    return { data: null, isLoading: true, error: null };
  }

  return { data: state.data, isLoading: false, error: state.error };
}
