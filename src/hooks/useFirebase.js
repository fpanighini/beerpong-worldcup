import { useState, useEffect } from 'react';
import { onValue } from 'firebase/database';
import { beerpongRef } from '../config/firebase';

export function useFirebaseValue(path) {
  const [value, setValue] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const dbRef = beerpongRef(path);
    const unsubscribe = onValue(dbRef, (snapshot) => {
      setValue(snapshot.val());
      setLoading(false);
    });
    return () => unsubscribe();
  }, [path]);

  return { value, loading };
}
