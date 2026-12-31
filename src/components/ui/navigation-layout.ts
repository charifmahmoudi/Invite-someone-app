// Grow the bar and its padding together. Increasing padding alone would
// shrink the buttons on devices using Android's three-button navigation.
export function tabBarMetrics(bottomInset: number) {
  return {
    height: 70 + bottomInset,
    paddingTop: 8,
    paddingBottom: 9 + bottomInset,
  };
}
