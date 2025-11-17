# Mediapipe Face Confidence App

This project is a simple web application that utilizes MediaPipe to detect faces in uploaded images and returns the confidence scores for each detected face.

## Project Structure

```
mediapipe-face-confidence-app
├── public
│   └── index.html        # HTML structure of the application
├── src
│   ├── main.js           # Main JavaScript entry point
│   ├── mediapipe-face.js # MediaPipe face detection integration
│   ├── styles.css        # Styles for the application
│   └── utils
│       └── index.js      # Utility functions for image processing
├── package.json           # npm configuration file
└── README.md              # Project documentation
```

## Installation

1. Clone the repository:
   ```
   git clone <repository-url>
   cd mediapipe-face-confidence-app
   ```

2. Install the dependencies:
   ```
   npm install
   ```

## Usage

1. Open `public/index.html` in a web browser.
2. Upload an image using the provided input.
3. The application will process the image and display the confidence scores for detected faces.

## Dependencies

- MediaPipe
- Other libraries as specified in `package.json`

## License

This project is licensed under the MIT License.