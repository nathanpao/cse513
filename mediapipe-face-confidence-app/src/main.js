const imageUpload = document.getElementById('imageUpload');
const canvas = document.getElementById('imageCanvas');
const ctx = canvas.getContext('2d');
const scoresList = document.getElementById('scoresList');
const detectButton = document.getElementById('detectButton');

let currentImage = null;

imageUpload.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const img = new Image();
    img.src = URL.createObjectURL(file);
    img.onload = () => {
        currentImage = img;
        canvas.width = img.width;
        canvas.height = img.height;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        scoresList.innerHTML = '';
        detectButton.disabled = false;
    };
});

detectButton.addEventListener('click', async () => {
    if (!currentImage) return;
    detectButton.disabled = true;
    detectButton.textContent = 'Detecting...';

    const { loadFaceDetectionModel, processImage } = await import('./mediapipe-face.js');
    const model = await loadFaceDetectionModel();
    const detections = await processImage(model, currentImage);

    // redraw image and overlay markers
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(currentImage, 0, 0);
    displayScores(detections);
    drawMarkers(detections);

    detectButton.textContent = 'Detect Faces';
    detectButton.disabled = false;
});

function displayScores(detections) {
    scoresList.innerHTML = '';
    detections.forEach((d, i) => {
        const li = document.createElement('li');
        li.textContent = `Face ${i + 1}: Confidence Score - ${d.score.toFixed(3)}`;
        scoresList.appendChild(li);
    });
}

function drawMarkers(detections) {
    ctx.fillStyle = 'red';
    detections.forEach((d) => {
        // Draw a small circle at the first keypoint (if present)
        if (d.keypoints && d.keypoints.length) {
            const kp = d.keypoints[0];
            const x = kp.x * canvas.width;
            const y = kp.y * canvas.height;
            ctx.beginPath();
            ctx.arc(x, y, Math.max(4, Math.min(12, canvas.width * 0.01)), 0, Math.PI * 2);
            ctx.fill();
        }
    });
}