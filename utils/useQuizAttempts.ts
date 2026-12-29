import { BulletinQuizAttempt } from "@/api/bulletin";
import { useCallback, useState } from "react";

/**
 * Quiz attempts the chat has learned about since the feed was loaded, by quiz id. They belong to
 * one account: another one starts with none.
 */
export function useQuizAttempts(username: string | undefined) {
  const [state, setState] = useState(() => ({
    username,
    attempts: new Map<number, BulletinQuizAttempt>(),
  }));
  if (state.username !== username) {
    setState({ username, attempts: new Map() });
  }

  const remember = useCallback((quizId: number, attempt: BulletinQuizAttempt) => {
    setState((prev) =>
      prev.attempts.has(quizId)
        ? prev
        : { ...prev, attempts: new Map(prev.attempts).set(quizId, attempt) },
    );
  }, []);

  return { attempts: state.attempts, remember };
}
