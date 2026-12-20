'use client';

import { useState, useEffect } from 'react';
import { onSnapshot } from 'firebase/firestore';
import { errorEmitter } from '@/firebase/error-emitter';
import { FirestorePermissionError } from '@/firebase/errors';

/**
 * React hook to subscribe to a Firestore collection or query in real-time.
 * Handles nullable references/queries without cascading effect renders.
 */
export function useCollection(memoizedTargetRefOrQuery) {
  const [state, setState] = useState({
    target: null,
    data: null,
    error: null,
  });

  useEffect(() => {
    if (!memoizedTargetRefOrQuery) return undefined;

    const unsubscribe = onSnapshot(
      memoizedTargetRefOrQuery,
      (snapshot) => {
        const results = [];
        for (const doc of snapshot.docs) {
          results.push({ ...doc.data(), id: doc.id });
        }
        setState({ target: memoizedTargetRefOrQuery, data: results, error: null });
      },
      () => {
        const path =
          memoizedTargetRefOrQuery.type === 'collection'
            ? memoizedTargetRefOrQuery.path
            : memoizedTargetRefOrQuery._query.path.canonicalString();

        const contextualError = new FirestorePermissionError({
          operation: 'list',
          path,
        });

        setState({ target: memoizedTargetRefOrQuery, data: null, error: contextualError });
        errorEmitter.emit('permission-error', contextualError);
      }
    );

    return () => unsubscribe();
  }, [memoizedTargetRefOrQuery]);

  if (memoizedTargetRefOrQuery && !memoizedTargetRefOrQuery.__memo) {
    throw new Error(memoizedTargetRefOrQuery + ' was not properly memoized using useMemoFirebase');
  }

  if (!memoizedTargetRefOrQuery) {
    return { data: null, isLoading: false, error: null };
  }

  if (state.target !== memoizedTargetRefOrQuery) {
    return { data: null, isLoading: true, error: null };
  }

  return { data: state.data, isLoading: false, error: state.error };
}
