import IssueImage from "@/components/IssueImage/IssueImage";
import { render as rtlRender } from "@testing-library/react-native";
import { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

// The full-screen viewer reads safe-area insets, as it does inside the app.
const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};
const render = (ui: ReactElement) =>
  rtlRender(<SafeAreaProvider initialMetrics={METRICS}>{ui}</SafeAreaProvider>);

describe("IssueImage", () => {
  it("shows a placeholder when the issue has no images", () => {
    const { getByText } = render(<IssueImage imageSources={[]} />);

    expect(getByText("No images available")).toBeTruthy();
  });

  it("shows the first media item's caption: who posted it, when, and what they said", () => {
    const { getByText, queryByText } = render(
      <IssueImage
        mediaItems={[
          {
            url: "https://example.com/resolve.jpg",
            username: "asha",
            description: "Fixed today",
            days_active: "2 days ago",
          },
          {
            url: "https://example.com/report.jpg",
            username: "ravi",
            description: "Big pothole",
            days_active: "10 days ago",
          },
        ]}
      />,
    );

    expect(getByText("asha")).toBeTruthy();
    expect(getByText("Fixed today")).toBeTruthy();
    expect(getByText("2 days ago")).toBeTruthy();
    expect(queryByText("No images available")).toBeNull();
    // Only the slide on screen has its caption shown.
    expect(queryByText("Big pothole")).toBeNull();
  });

  it("shows no caption for plain image URLs", () => {
    const { queryByText } = render(
      <IssueImage imageSources={["https://example.com/1.jpg", "https://example.com/2.jpg"]} />,
    );

    expect(queryByText("No images available")).toBeNull();
  });
});
