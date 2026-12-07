# Mestari’s Sprite Studio · Reference Workshop

[Open the workshop on GitHub Pages](https://mestarii.github.io/mestari-taller-de-sprites/).

For one complete character ZIP, choose **Download production kit** after reviewing the reference. Extract the kit into its own folder and open **Start.cmd** on Windows. It runs your signed-in Codex CLI using ChatGPT image generation. It also needs Python 3.10+ with Pillow, included with supported Codex desktop runtimes. Each board uses the original illustration. Saved batches are reused when you run the kit again. The final ZIP is written beside Start.cmd after all 34 WebPs and the manifest pass archive checks. Image generation uses your session allowance. Review anatomy, facing, animation seams and playback on the board separately.

1. Upload a full-body reference of one character. The crown and both soles should fit inside the frame. The artwork and walking examples beside the form illustrate the available styles.
2. Review the suggested landmarks on the character. Correct a misplaced hand or foot, mark obscured joints and place the crown manually. Left and right refer to the character’s anatomy. Automatic detection downloads MediaPipe in the browser. Manual placement also works offline.
   Select **Guide me through all 20 landmarks** to follow the pink marker on the example. Click or adjust the corresponding point on your character and select **Confirm**. The guide proceeds from the crown to both soles.
3. Choose **Top-down token ¾ HD**, **Pixel · top-down token** or **Top-down token VTT · overhead**. Review the motion preview.
4. Choose **JSON · Full Foundry package** to request the 34 WebP sheets and the character manifest, or **JSON Sprites only** to request the artwork for visual testing. Attach one request and the original illustration to the AI session. Use **Copy message for AI** and send that message with the attachments. Both modes request the full inventory, beginning with the south movement sheet. If generation hits a limit, the request asks to keep completed artwork for resumption and release the ZIP after the inventory passes. Both requests include your reviewed landmarks, anatomical chains, occlusion instructions and a frame-by-frame check. The Spanish button translates the page and request.
5. Extract a completed character ZIP into `mestaris-sprite-studio/` so the resulting path is `assets/<id>/sprite-manifest.json`. In module 0.8.1 the GM opens the actor’s Sprite Studio selector to refresh the shared model list.

Open `index.html` for local use. Uploaded illustrations are processed in the browser. Manual landmarks work offline. Automatic detection uses [MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js).
