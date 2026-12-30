/** SMA-272: the bulletin must not block the bottom tabs, and must still close as before. */
import BulletinOverlay from "@/components/bulletin/BulletinOverlay";
import { render } from "@testing-library/react-native";
import { BackHandler, Modal } from "react-native";

let mockTabPress: () => void;
let mockFocused = true;

jest.mock("expo-router", () => {
  const { useEffect } = require("react");
  const navigation = {
    isFocused: () => mockFocused,
    addListener: (_: string, listener: () => void) => {
      mockTabPress = listener;
      return () => {};
    },
  };
  return {
    useNavigation: () => navigation,
    useFocusEffect: (effect: () => void) => useEffect(effect, [effect]),
  };
});
jest.mock("react-native-reanimated", () => ({
  __esModule: true,
  default: { View: require("react-native").View },
  Easing: { in: () => {}, out: () => {}, cubic: () => {} },
  runOnJS: (fn: unknown) => fn,
  useAnimatedStyle: () => ({}),
  useSharedValue: (value: number) => ({ value }),
  withSequence: () => 0,
  withTiming: () => 0,
}));
jest.mock("@/utils/KarmaContext", () => ({ useKarma: () => ({ addEarnedKarma: jest.fn() }) }));
jest.mock("@/components/bulletin/BulletinQuizSection", () => ({
  __esModule: true,
  default: () => null,
  isQuizActive: () => false,
}));
jest.mock("@expo/vector-icons", () => ({ MaterialIcons: () => null }));

const post = { id: 1, kind: "BULLETIN", text: "Today in town" } as any;
let pressBack: () => boolean | null | undefined;

beforeEach(() => {
  mockFocused = true;
  jest.spyOn(BackHandler, "addEventListener").mockImplementation((_, handler) => {
    pressBack = handler;
    return { remove: jest.fn() };
  });
});

it("is not drawn in a Modal, which would swallow taps on the tab bar", () => {
  const screen = render(<BulletinOverlay post={post} onClose={jest.fn()} />);
  expect(screen.getByText("Today in town")).toBeTruthy();
  expect(screen.UNSAFE_queryByType(Modal)).toBeNull();
});

it("closes on Android's back button", () => {
  const onClose = jest.fn();
  render(<BulletinOverlay post={post} onClose={onClose} />);
  expect(pressBack()).toBe(true);
  expect(onClose).toHaveBeenCalled();
});

it("closes when the Chat tab is tapped again, not when the user comes back to it", () => {
  const onClose = jest.fn();
  render(<BulletinOverlay post={post} onClose={onClose} />);

  mockFocused = false; // tapping Chat from another tab
  mockTabPress();
  expect(onClose).not.toHaveBeenCalled();

  mockFocused = true;
  mockTabPress();
  expect(onClose).toHaveBeenCalled();
});
