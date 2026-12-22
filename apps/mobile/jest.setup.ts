// Screens read the phone's safe areas (status bar, notch): the tests use the library's fake ones.
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
