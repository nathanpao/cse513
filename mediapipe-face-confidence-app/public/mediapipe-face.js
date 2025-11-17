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
                    // MediaPipe Face Detection can return scores in different formats
                    // The minified library uses obfuscated property names like 'V' for score
                    let score = 0;


                    // Method 1: Obfuscated property 'V' (minified MediaPipe library)
                    // Structure: det.V[0].ga contains the confidence score
                    if (det.V !== undefined && Array.isArray(det.V) && det.V.length > 0) {
                        const firstCategory = det.V[0];

                        // The score is in the 'ga' property (obfuscated property name)
                        if (typeof firstCategory === 'object' && firstCategory !== null) {
                            if (typeof firstCategory.ga === 'number') {
                                score = firstCategory.ga;
                            }
                            // Fallback: try other possible score properties
                            else if (typeof firstCategory.score === 'number') {
                                score = firstCategory.score;
                            }
                            else if (typeof firstCategory.confidence === 'number') {
                                score = firstCategory.confidence;
                            }
                        }
                        // Fallback: if V[0] is directly a number
                        else if (typeof firstCategory === 'number') {
                            score = firstCategory;
                        }
                    }
                    // Method 2: Direct score field (array or number)
                    else if (det.score !== undefined && det.score !== null) {
                        score = Array.isArray(det.score) ? det.score[0] : det.score;
                    }
                    // Method 3: Categories array (newer API format)
                    else if (det.categories && Array.isArray(det.categories) && det.categories.length > 0) {
                        score = det.categories[0].score;
                    }
                    // Method 4: Label confidence (legacy format)
                    else if (det.label && Array.isArray(det.label) && det.label.length > 0) {
                        score = det.label[0];
                    }
                    // Method 5: Direct probability field
                    else if (det.probability !== undefined) {
                        score = det.probability;
                    }
                    // Method 6: labelConfidence field
                    else if (det.labelConfidence !== undefined) {
                        score = det.labelConfidence;
                    }

                    // Ensure score is a valid number
                    if (typeof score !== 'number' || isNaN(score)) {
                        console.warn(`Could not extract valid score from detection ${index}:`, det);
                        score = 0;
                    }

                    // keypoints are normalized (x,y) relative to image
                    // MediaPipe uses 'landmarks' for the keypoints in this version
                    let keypointData = det.landmarks ||
                                      det.keypoints ||
                                      (det.locationData && det.locationData.relativeKeypoints) ||
                                      [];

                    const keypoints = keypointData.map(k => ({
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