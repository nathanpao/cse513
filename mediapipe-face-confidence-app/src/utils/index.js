const loadImage = (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.src = reader.result;
            img.onload = () => resolve(img);
            img.onerror = reject;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
};

const drawImageOnCanvas = (canvas, image) => {
    const context = canvas.getContext('2d');
    canvas.width = image.width;
    canvas.height = image.height;
    context.drawImage(image, 0, 0);
};

const getImageData = (canvas) => {
    const context = canvas.getContext('2d');
    return context.getImageData(0, 0, canvas.width, canvas.height);
};

export { loadImage, drawImageOnCanvas, getImageData };