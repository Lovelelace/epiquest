import { useEffect, useState } from "react";
import { AccessibilityInfo } from "react-native";

/** Has the user asked Android to remove animations (A11Y-15)? Follows a change made meanwhile. */
export function useReducedMotion(): boolean {
  const [isReduced, setIsReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setIsReduced);
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", setIsReduced);
    return () => subscription.remove();
  }, []);
  return isReduced;
}
