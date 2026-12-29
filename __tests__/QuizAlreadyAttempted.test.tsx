/** SMA-240: a quiz answered elsewhere must not be offered again, or end in a raw error. */
import { Bulletin, QuizAlreadyAttemptedError, submitQuizAttempt } from "@/api/bulletin";
import { fetchFeedPost } from "@/api/Feed";
import BulletinQuizSection from "@/components/bulletin/BulletinQuizSection";
import { loadLatestBulletin } from "@/utils/latestBulletin";
import { useQuizAttempts } from "@/utils/useQuizAttempts";
import { act, fireEvent, render, renderHook, waitFor } from "@testing-library/react-native";

jest.mock("@/api/bulletin", () => ({
  QuizAlreadyAttemptedError: class extends Error {},
  submitQuizAttempt: jest.fn(),
  fetchBulletinForLocality: jest.fn(),
}));
jest.mock("@/api/Feed", () => ({ fetchFeedPost: jest.fn() }));
jest.mock("@/utils/analytics", () => ({
  trackBulletinQuizAttempted: jest.fn(),
  trackBulletinQuizStarted: jest.fn(),
}));
jest.mock("@/utils/UserContext", () => ({ useUser: () => ({ user: { username: "asha" } }) }));
jest.mock("@expo/vector-icons", () => ({ MaterialIcons: () => null }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));

const attempt = {
  is_correct: true,
  selected_option_index: 1,
  answer_option_index: 1,
  explanation: "Because.",
};
const quiz = (id: number) => ({
  id,
  question: "Which lake?",
  options: ["A", "B", "C", "D"],
  attempt: null,
});

async function answer(screen: ReturnType<typeof render>) {
  fireEvent.press(screen.getByText("Start Quiz"));
  await act(async () => {
    fireEvent.press(screen.getByText("B"));
  });
}

beforeEach(() => {
  jest.mocked(submitQuizAttempt).mockRejectedValue(new QuizAlreadyAttemptedError());
});

it("shows the earlier result when the server says the quiz was already answered", async () => {
  const onAttempted = jest.fn();
  const screen = render(
    <BulletinQuizSection
      quiz={quiz(1)}
      onAttempted={onAttempted}
      loadPreviousAttempt={async () => attempt}
    />,
  );

  await answer(screen);

  await waitFor(() => expect(screen.getByText("Correct!")).toBeTruthy());
  expect(onAttempted).toHaveBeenCalledWith(attempt);
});

it("says so plainly when the earlier result can't be loaded", async () => {
  const screen = render(<BulletinQuizSection quiz={quiz(2)} />);

  await answer(screen);

  await waitFor(() =>
    expect(screen.getByText("You've already answered this quiz.")).toBeTruthy(),
  );
  expect(screen.queryByText("Start Quiz")).toBeNull();
});

describe("loadLatestBulletin", () => {
  const bulletin = { id: 7, locality_id: 3, quiz: quiz(1) } as unknown as Bulletin;
  const post = { id: 40, kind: "BULLETIN", bulletin } as any;

  it("asks for the post again, so an older day's bulletin works too", async () => {
    const latest = { ...bulletin, quiz: { ...quiz(1), attempt } };
    jest.mocked(fetchFeedPost).mockResolvedValue({ ...post, bulletin: latest });

    expect(await loadLatestBulletin(post)).toEqual(latest);
    expect(fetchFeedPost).toHaveBeenCalledWith(40);
  });

  it("returns null when the request fails", async () => {
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.mocked(fetchFeedPost).mockRejectedValue(new Error("offline"));

    expect(await loadLatestBulletin(post)).toBeNull();
  });
});

it("forgets remembered attempts when the account changes", () => {
  const { result, rerender } = renderHook((props: { name: string }) => useQuizAttempts(props.name), {
    initialProps: { name: "asha" },
  });
  act(() => result.current.remember(1, attempt));
  expect(result.current.attempts.get(1)).toEqual(attempt);

  rerender({ name: "ravi" });

  expect(result.current.attempts.size).toBe(0);
});

it("ignores a result for the previous account that arrives after the switch", () => {
  const { result, rerender } = renderHook((props: { name: string }) => useQuizAttempts(props.name), {
    initialProps: { name: "asha" },
  });
  const ashasRemember = result.current.remember;
  const ashasMarkAnswered = result.current.markAnswered;

  rerender({ name: "ravi" });
  act(() => {
    ashasRemember(1, attempt);
    ashasMarkAnswered(2);
  });

  expect(result.current.attempts.size).toBe(0);
  expect(result.current.answered.size).toBe(0);
});

it("remembers a quiz answered elsewhere, until the account changes", () => {
  const { result, rerender } = renderHook((props: { name: string }) => useQuizAttempts(props.name), {
    initialProps: { name: "asha" },
  });

  act(() => result.current.markAnswered(3));
  expect(result.current.answered.has(3)).toBe(true);

  rerender({ name: "ravi" });
  expect(result.current.answered.size).toBe(0);
});

it("tells the chat when the quiz was answered but the result can't be shown", async () => {
  const onAlreadyAnswered = jest.fn();
  const screen = render(<BulletinQuizSection quiz={quiz(4)} onAlreadyAnswered={onAlreadyAnswered} />);

  await answer(screen);

  await waitFor(() => expect(onAlreadyAnswered).toHaveBeenCalled());
});
