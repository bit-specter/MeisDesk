import { useEffect } from 'react';

export function usePageTitle(pageTitle) {
  useEffect(() => {
    document.title = pageTitle ? `${pageTitle} | MEIS Desk` : 'MEIS Desk';
  }, [pageTitle]);
}
