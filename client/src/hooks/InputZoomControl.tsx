import { useEffect } from 'react';

export const inputZoomControl = (): void => {
  useEffect(() => {
    let originalViewport = '';
    let isInputFocused = false;
    
    const metaViewport = document.querySelector<HTMLMetaElement>('meta[name=viewport]');
    
    // Store original content
    if (metaViewport) {
      originalViewport = metaViewport.getAttribute('content') || '';
    }
    
    const handleFocus = (e: FocusEvent): void => {
      const target = e.target as HTMLElement;
      if (!target || typeof target.matches !== 'function') return;
      
      if (target.matches('input, textarea, select') && !isInputFocused) {
        isInputFocused = true;
        
        if (metaViewport) {
          // Disable zoom temporarily
          metaViewport.setAttribute('content', 
            'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no'
          );
        }
      }
    };
    
    const handleBlur = (e: FocusEvent): void => {
      const target = e.target as HTMLElement;
      if (!target || typeof target.matches !== 'function') return;
      
      if (target.matches('input, textarea, select') && isInputFocused) {
        isInputFocused = false;
        
        if (metaViewport && originalViewport) {
          // Restore original zoom behavior
          metaViewport.setAttribute('content', originalViewport);
        } else if (metaViewport) {
          metaViewport.setAttribute('content', 
            'width=device-width, initial-scale=1.0, user-scalable=yes'
          );
        }
      }
    };
    
    document.addEventListener('focus', handleFocus, true);
    document.addEventListener('blur', handleBlur, true);
    
    return () => {
      document.removeEventListener('focus', handleFocus, true);
      document.removeEventListener('blur', handleBlur, true);
      
      // Restore original viewport on cleanup
      if (metaViewport && originalViewport) {
        metaViewport.setAttribute('content', originalViewport);
      }
    };
  }, []);
};