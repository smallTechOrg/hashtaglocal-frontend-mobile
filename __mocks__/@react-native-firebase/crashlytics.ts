// Jest stand-in for Firebase Crashlytics (a native module that doesn't exist under jest).
export const getCrashlytics = jest.fn(() => ({}));
export const log = jest.fn();
export const recordError = jest.fn();
