import { useOutletContext } from 'react-router-dom';
import type { useJobPolling } from './useJobPolling';

export function useSessionJob() {
  return useOutletContext<ReturnType<typeof useJobPolling>>();
}
