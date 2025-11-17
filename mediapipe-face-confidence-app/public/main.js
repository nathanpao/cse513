const imageUpload = document.getElementById('imageUpload');
const canvas = document.getElementById('imageCanvas');
const ctx = canvas.getContext('2d');
const scoresList = document.getElementById('scoresList');
const detectButton = document.getElementById('detectButton');

let currentImage = null;
let currentBlobUrl = null;

// Constants for validation
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
const MAX_DIMENSION = 4096;

function showError(message) {
    scoresList.innerHTML = `<li style="color: red;">Error: ${message}</li>`;
}

function clearError() {
    scoresList.innerHTML = '';
}

imageUpload.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
        showError(`Invalid file type. Please upload: ${ALLOWED_TYPES.join(', ')}`);
        detectButton.disabled = true;
        return;
    }

    // Validate file size
    if (file.size > MAX_FILE_SIZE) {
        showError(`File too large. Maximum size is ${MAX_FILE_SIZE / (1024 * 1024)}MB`);
        detectButton.disabled = true;
        return;
    }

    // Revoke previous blob URL to prevent memory leak
    if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl);
        currentBlobUrl = null;
    }

    const img = new Image();
    currentBlobUrl = URL.createObjectURL(file);
    img.src = currentBlobUrl;

    img.onload = () => {
        // Validate image dimensions
        if (img.width > MAX_DIMENSION || img.height > MAX_DIMENSION) {
            showError(`Image too large. Maximum dimension is ${MAX_DIMENSION}px`);
            URL.revokeObjectURL(currentBlobUrl);
            currentBlobUrl = null;
            detectButton.disabled = true;
            return;
        }

        currentImage = img;
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        clearError();
        detectButton.disabled = false;
    };

    img.onerror = () => {
        showError('Failed to load image. The file may be corrupted.');
        URL.revokeObjectURL(currentBlobUrl);
        currentBlobUrl = null;
        detectButton.disabled = true;
    };
});

detectButton.addEventListener('click', async () => {
    if (!currentImage) return;

    detectButton.disabled = true;
    detectButton.textContent = 'Detecting...';
    clearError();

    try {
        // Load the MediaPipe face detection module
        const { loadFaceDetectionModel, processImage } = await import('./mediapipe-face.js');

        // Initialize the model
        const model = await loadFaceDetectionModel();

        // Process the image and get detections
        const detections = await processImage(model, currentImage);

        // Redraw image and overlay markers
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(currentImage, 0, 0);

        // Display results
        if (detections.length === 0) {
            scoresList.innerHTML = '<li style="color: #666;">No faces detected in this image.</li>';
        } else {
            displayScores(detections);
            drawMarkers(detections);
        }

    } catch (error) {
        console.error('Face detection error:', error);
        showError(error.message || 'An error occurred during face detection. Please try again.');

        // Redraw the original image without markers
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(currentImage, 0, 0);

    } finally {
        // Always restore button state
        detectButton.textContent = 'Detect Faces';
        detectButton.disabled = false;
    }
});

function displayScores(detections) {
    scoresList.innerHTML = '';
    detections.forEach((d, i) => {
        const li = document.createElement('li');
        const percentage = (d.score * 100).toFixed(1);
        const keypointCount = d.keypoints ? d.keypoints.length : 0;
        li.textContent = `Face ${i + 1}: ${percentage}% confidence (${keypointCount} keypoints)`;
        scoresList.appendChild(li);
    });
}

function drawMarkers(detections) {
    const markerRadius = Math.max(3, Math.min(8, canvas.width * 0.008));

    detections.forEach((d, detectionIndex) => {
        if (!d.keypoints || d.keypoints.length === 0) return;

        // Draw all keypoints for this face
        d.keypoints.forEach((kp, keypointIndex) => {
            const x = kp.x * canvas.width;
            const y = kp.y * canvas.height;

            // Use different colors for different keypoints
            // MediaPipe face detection typically provides 6 keypoints:
            // 0: right eye, 1: left eye, 2: nose tip, 3: mouth center, 4: right ear, 5: left ear
            const colors = ['#FF0000', '#00FF00', '#0000FF', '#FFFF00', '#FF00FF', '#00FFFF'];
            ctx.fillStyle = colors[keypointIndex % colors.length];

            ctx.beginPath();
            ctx.arc(x, y, markerRadius, 0, Math.PI * 2);
            ctx.fill();

            // Add a white border for better visibility
            ctx.strokeStyle = 'white';
            ctx.lineWidth = 1;
            ctx.stroke();
        });

        // Draw a bounding box around all keypoints for this face
        if (d.keypoints.length > 1) {
            const xs = d.keypoints.map(kp => kp.x * canvas.width);
            const ys = d.keypoints.map(kp => kp.y * canvas.height);
            const minX = Math.min(...xs);
            const maxX = Math.max(...xs);
            const minY = Math.min(...ys);
            const maxY = Math.max(...ys);

            // Add padding to bounding box
            const padding = 20;
            const boxMinX = Math.max(0, minX - padding);
            const boxMinY = Math.max(0, minY - padding);
            const boxWidth = Math.min(canvas.width - boxMinX, maxX - minX + 2 * padding);
            const boxHeight = Math.min(canvas.height - boxMinY, maxY - minY + 2 * padding);

            ctx.strokeStyle = '#00FF00';
            ctx.lineWidth = 2;
            ctx.strokeRect(boxMinX, boxMinY, boxWidth, boxHeight);

            // Add face number label
            ctx.fillStyle = '#00FF00';
            ctx.font = `${Math.max(12, canvas.width * 0.02)}px Arial`;
            ctx.fillText(`Face ${detectionIndex + 1}`, boxMinX, boxMinY - 5);
        }
    });
}