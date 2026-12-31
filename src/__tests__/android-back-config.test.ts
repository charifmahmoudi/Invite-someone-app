type AppConfig = {
  expo?: {
    android?: {
      predictiveBackGestureEnabled?: boolean;
    };
  };
};

describe('US-13 Android back navigation', () => {
  it('keeps hardware Back on the regular Expo Router stack', () => {
    const appConfig = jest.requireActual<AppConfig>('../../app.json');

    expect(appConfig.expo?.android?.predictiveBackGestureEnabled).toBe(false);
  });
});
