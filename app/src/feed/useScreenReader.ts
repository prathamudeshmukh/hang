import { useEffect, useRef } from 'react';
import { AccessibilityInfo } from 'react-native';

const warn = (message: string) => console.warn(message);

/** Whether TalkBack is on, kept current; a ref, so the handlers built once read it live. */
export function useScreenReader() {
  const on = useRef(false);
  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled()
      .then((enabled) => {
        on.current = enabled;
      })
      .catch((error: unknown) => warn(`Could not read TalkBack: ${String(error)}`));
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', (enabled) => {
      on.current = enabled;
    });
    return () => subscription.remove();
  }, []);
  return on;
}
