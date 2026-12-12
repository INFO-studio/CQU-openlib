import { useCallback, useEffect, useState } from 'react';
import { loadCampusItems } from '../data';
import type { CampusDataStatus, CampusId, MapItem } from '../type';

export const useCampusItems = (campusId: CampusId) => {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{
    campusId: CampusId;
    attempt: number;
    status: CampusDataStatus;
    items: readonly MapItem[];
  } | null>(null);

  const retry = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  useEffect(() => {
    let active = true;
    setState({
      campusId,
      attempt,
      status: 'loading',
      items: [],
    });
    void loadCampusItems(campusId).then(
      (items) => {
        if (active) setState({ campusId, attempt, status: 'ready', items });
      },
      () => {
        if (active) {
          setState({
            campusId,
            attempt,
            status: 'error',
            items: [],
          });
        }
      },
    );
    return () => {
      active = false;
    };
  }, [campusId, attempt]);

  if (state?.campusId === campusId && state.attempt === attempt) {
    return { ...state, retry };
  }
  return {
    campusId,
    status: 'loading' as const,
    items: [],
    retry,
  };
};
