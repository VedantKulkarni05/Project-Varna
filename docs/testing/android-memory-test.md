# Phase 1 Android repeat-inference test

This procedure validates that repeated on-device inference does not cause
unbounded JavaScript or native memory growth. It must be run with the custom
development client because TensorFlow Lite and OpenCV are native modules.

## Procedure

1. Start Metro with the development client:

   ```bash
   npx expo start --dev-client
   ```

2. Open the Scan screen on a physical Android device.
3. Use the same accepted fixture or gallery image for at least 50 scans.
4. Record the device memory before the first scan and after scans 10, 25, and
   50 using Android Studio Profiler or:

   ```bash
   adb shell dumpsys meminfo com.vedantkulkarni.projectvarna
   ```

5. In a development-only diagnostic call, run:

   ```ts
   const result = await runInferenceStressTest(inputTensor, 50)
   console.log(result)
   ```

6. Repeat the test after leaving and returning to the Scan screen five times.

## Acceptance criteria

- No crash, ANR, or native allocation failure.
- Every iteration returns an eight-class result.
- JavaScript heap growth is stable when `heapUsedBefore` and `heapUsedAfter`
  are available.
- Android process memory does not grow continuously after the first warm-up
  iterations. Investigate any sustained increase greater than 20% from the
  post-warm-up baseline.

The repository cannot execute this test without an attached Android device.
The stress-test helper is included in `src/ml/inference.ts`; the actual
device result must be recorded after running the procedure.
