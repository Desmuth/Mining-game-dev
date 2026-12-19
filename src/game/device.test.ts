import test from 'node:test';
import assert from 'node:assert/strict';
import { isTouchMobileEnv } from './device';

test('detects iPhone and iPad user agents as touch mobile devices', () => {
  assert.equal(
    isTouchMobileEnv({
      userAgent:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
      maxTouchPoints: 5,
      hasCoarsePointer: true,
      hasFinePointer: false,
    }),
    true,
  );

  // iPadOS Safari reports Macintosh in UA with maxTouchPoints > 1
  assert.equal(
    isTouchMobileEnv({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
      maxTouchPoints: 5,
      hasCoarsePointer: true,
      hasFinePointer: false,
    }),
    true,
  );

  assert.equal(
    isTouchMobileEnv({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari/537.36',
      maxTouchPoints: 5,
      hasCoarsePointer: true,
      hasFinePointer: false,
    }),
    true,
  );
});

test('does not show joystick on Windows, macOS, or Linux desktop PCs', () => {
  assert.equal(
    isTouchMobileEnv({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      maxTouchPoints: 0,
      hasCoarsePointer: false,
      hasFinePointer: true,
    }),
    false,
  );

  assert.equal(
    isTouchMobileEnv({
      userAgent:
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      maxTouchPoints: 0,
      hasCoarsePointer: false,
      hasFinePointer: true,
    }),
    false,
  );

  // Touch-capable Windows laptop with mouse/trackpad stays in PC mode
  assert.equal(
    isTouchMobileEnv({
      userAgent:
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/126.0.0.0 Safari/537.36',
      maxTouchPoints: 10,
      hasCoarsePointer: true,
      hasFinePointer: true,
    }),
    false,
  );
});
