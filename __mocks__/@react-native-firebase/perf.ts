// Jest stand-in for Firebase Performance (a native module that doesn't exist under jest).
// utils/imagePerf.ts traces image loads with it; here every trace is a no-op.
const noopTrace = {
  start: jest.fn(() => Promise.resolve()),
  stop: jest.fn(() => Promise.resolve()),
  putAttribute: jest.fn(),
  putMetric: jest.fn(),
};

export const getPerformance = jest.fn(() => ({}));
export const trace = jest.fn(() => noopTrace);
