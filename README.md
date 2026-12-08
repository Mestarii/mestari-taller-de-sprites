# Mestari’s Sprite Studio · Reference Workshop

[Open the workshop on GitHub Pages](https://mestarii.github.io/mestari-taller-de-sprites/).

1. Upload a full-body reference of one character. The crown and both soles should fit inside the frame. The artwork and walking examples beside the form illustrate the available styles.
2. Review the suggested landmarks on the character. Correct a misplaced hand or foot, mark obscured joints and place the crown manually. Left and right refer to the character’s anatomy. Automatic detection downloads MediaPipe in the browser. Manual placement also works offline.
   Select **Guide me through all 20 landmarks** to follow the pink marker on the example. Click or adjust the corresponding point on your character and select **Confirm**. The guide proceeds from the crown to both soles.
3. Choose **Top-down token ¾ HD**, **Oblique Token HD**, **Pixel · top-down token** or **Top-down token VTT · overhead**. Review the motion preview.
4. Choose **ChatGPT (.txt)** or **Gemini (.txt)**. Send the downloaded prompt with the original illustration to the selected service. The same prompt is available to copy on the page. It specifies the ordered inventory, poses, anatomy, art direction, file dimensions and complete manifest for one downloadable Foundry ZIP.
5. Extract a completed character ZIP into `mestaris-sprite-studio/` so the resulting path is `assets/<id>/sprite-manifest.json`. In module 0.8.1 the GM opens the actor’s Sprite Studio selector to refresh the shared model list.

Open `index.html` for local use. Uploaded illustrations are processed in the browser. Manual landmarks work offline. Automatic detection uses [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js).
