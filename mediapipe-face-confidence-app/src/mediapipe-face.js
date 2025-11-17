const video = document.createElement('video');
const canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d');
let faceDetectionModel;
let faceDetectionInstance = null;

async function loadModel() {
    faceDetectionModel = await faceLandmarksDetection.load(
        faceLandmarksDetection.SupportedPackages.mediapipeFacemesh
    );
}

// create/load a MediaPipe FaceDetection instance
export async function loadFaceDetectionModel() {
    if (faceDetectionInstance) return faceDetectionInstance;

    // FaceDetection is exposed by the CDN script included in index.html
    faceDetectionInstance = new FaceDetection({
        locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/face_detection/${file}`
    });

    // adjust options as desired
    faceDetectionInstance.setOptions({
        model: 'short',                // 'short' or 'full' depending on perf/accuracy
        minDetectionConfidence: 0.5
    });

    // no-op default onResults; processImage will attach a one-shot listener
    faceDetectionInstance.onResults(() => {});

    return faceDetectionInstance;
}

// processImage sends the image to MediaPipe and resolves with detections
export function processImage(model, imageElement) {
    return new Promise((resolve, reject) => {
        // one-time onResults handler to capture detections for this call
        const handler = (results) => {
            try {
                const detections = (results.detections || []).map((det) => {
                    // detection.score is usually an array [value]
                    const rawScore = det.score ?? det.probability ?? null;
                    const score = Array.isArray(rawScore) ? rawScore[0] : (rawScore ?? 0);
                    // keypoints are normalized (x,y) relative to image
                    const keypoints = (det.keypoints || []).map(k => ({ x: k.x, y: k.y }));
                    return { score, keypoints };
                });
                resolve(detections);
            } catch (err) {
                reject(err);
            } finally {
                // restore a no-op to avoid duplicate listeners
                model.onResults(() => {});
            }
        };

        model.onResults(handler);

        try {
            model.send({ image: imageElement });
        } catch (err) {
            // cleanup and reject if send fails
            model.onResults(() => {});
            reject(err);
        }
    });
}

export { loadModel, detectFaces };