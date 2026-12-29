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
    // Quizzes the server says were answered, but whose result we couldn't load.
    answered: new Set<number>(),
  }));
  if (state.username !== username) {
    setState({ username, attempts: new Map(), answered: new Set() });
  }

  // Bound to the account it was made for: a lookup that finishes after a switch is ignored.
  const remember = useCallback(
    (quizId: number, attempt: BulletinQuizAttempt) => {
      setState((prev) =>
        prev.username !== username || prev.attempts.has(quizId)
          ? prev
          : { ...prev, attempts: new Map(prev.attempts).set(quizId, attempt) },
      );
    },
    [username],
  );

  const markAnswered = useCallback(
    (quizId: number) => {
      setState((prev) =>
        prev.username !== username || prev.answered.has(quizId)
          ? prev
          : { ...prev, answered: new Set(prev.answered).add(quizId) },
      );
    },
    [username],
  );

  return { attempts: state.attempts, answered: state.answered, remember, markAnswered };
}
