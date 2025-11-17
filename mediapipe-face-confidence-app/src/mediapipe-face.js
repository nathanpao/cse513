let faceDetectionInstance = null;
let modelInitializationPromise = null;

// create/load a MediaPipe FaceDetection instance with proper async handling
export async function loadFaceDetectionModel() {
    // Return existing instance if already loaded
    if (faceDetectionInstance) return faceDetectionInstance;

    // If initialization is in progress, wait for it
    if (modelInitializationPromise) return modelInitializationPromise;

    // Start initialization
    modelInitializationPromise = (async () => {
        try {
            // FaceDetection is exposed by the CDN script included in index.html
            if (typeof FaceDetection === 'undefined') {
                throw new Error('MediaPipe FaceDetection library not loaded. Ensure the CDN script is included.');
            }

            const instance = new FaceDetection({
                locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
            });

            // Configure detection options
            instance.setOptions({
                model: 'short',                // 'short' or 'full' depending on perf/accuracy
                minDetectionConfidence: 0.5
            });

            // Initialize with no-op handler; processImage will attach one-shot listeners
            instance.onResults(() => {});

            // MediaPipe FaceDetection doesn't have an initialize() method
            // The instance is ready to use after construction and setOptions

            faceDetectionInstance = instance;
            return faceDetectionInstance;
        } catch (error) {
            // Reset state on failure so retry is possible
            modelInitializationPromise = null;
            throw new Error(`Failed to load face detection model: ${error.message}`);
        }
    })();

    return modelInitializationPromise;
}

// processImage sends the image to MediaPipe and resolves with detections
export function processImage(model, imageElement) {
    return new Promise((resolve, reject) => {
        // Timeout to prevent hanging if MediaPipe never responds
        const timeout = setTimeout(() => {
            model.onResults(() => {});
            reject(new Error('Face detection timed out after 30 seconds'));
        }, 30000);

        // one-time onResults handler to capture detections for this call
        const handler = (results) => {
            clearTimeout(timeout);

            try {
                if (!results || !results.detections) {
                    resolve([]);
                    return;
                }

                const detections = results.detections.map((det, index) => {
                    // detection.score is usually an array [value]
                    const rawScore = det.score ?? det.probability ?? null;
                    let score = Array.isArray(rawScore) ? rawScore[0] : rawScore;

                    // Ensure score is a valid number
                    if (typeof score !== 'number' || isNaN(score)) {
                        score = 0;
                    }

                    // keypoints are normalized (x,y) relative to image
                    const keypoints = (det.keypoints || []).map(k => ({
                        x: typeof k.x === 'number' ? k.x : 0,
                        y: typeof k.y === 'number' ? k.y : 0
                    }));

                    return { score, keypoints, index: index + 1 };
                });

                resolve(detections);
            } catch (err) {
                reject(new Error(`Error processing detection results: ${err.message}`));
            } finally {
                // restore a no-op to avoid duplicate listeners
                model.onResults(() => {});
            }
        };

        model.onResults(handler);

        try {
            model.send({ image: imageElement });
        } catch (err) {
            clearTimeout(timeout);
            // cleanup and reject if send fails
            model.onResults(() => {});
            reject(new Error(`Failed to send image to model: ${err.message}`));
        }
    });
}