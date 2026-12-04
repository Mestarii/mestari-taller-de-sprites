# Mestari’s Sprite Studio · Reference Workshop

[Open the workshop on GitHub Pages](https://mestarii.github.io/mestari-taller-de-sprites/).

1. Upload a full-body reference of one character. The crown and both soles should fit inside the frame. The artwork and walking examples beside the form illustrate the available styles.
2. Review the suggested landmarks on the character. Correct a misplaced hand or foot, mark obscured joints and place the crown manually. Left and right refer to the character’s anatomy. Automatic detection downloads MediaPipe in the browser. Manual placement also works offline.
3. Choose **Top-down token ¾ HD**, **Pixel · top-down token** or **Top-down token VTT · overhead**. The motion panel previews the selected walk. Choose the resting pose and select **Build prompt**. A partially reviewed reference produces a prompt requesting an anatomy and full-body check before drawing. Paste the prompt into the AI session and attach only the original character illustration. The prompt describes the selected camera, rendering style and pose choreography. The first motion batch is an eight-frame southward stride. The request includes the sheet layouts and manifest. The request JSON and manifest can also be downloaded separately.
4. Select **Español** or **English** to switch the interface, preview captions and prompt in place. Character names, IDs, equipment notes and reviewed landmarks are preserved.
5. Check the returned ZIP against the 0.7.0 sprite manifest and 32 WebP files, including the health animations. The validator also accepts complete 0.6.0 packages. Actual playback and timing are tested on a Foundry scene. Additional characters need registration in module version 0.7.0.

Open `index.html` for local use. For GitHub Pages, publish the root of the main branch. Uploaded character illustrations are processed in the browser. The model is [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js).
