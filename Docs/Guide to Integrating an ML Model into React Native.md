# 1. App Development & Build Environment 

- Move away from Expo Go: We cannot use the standard "Expo Go" app because ML models require custom native C++ bindings. 

- Use Expo Dev Client: We will build a custom Expo Dev Client. This allows us to use standard React Native code while fully supporting native ML and camera libraries. 

- Production Export: We are not locked out of the Play Store. We will use EAS Build (eas build -p android --profile production) to generate an .aab file for the Google Play Store, or an .apk file for direct testing and presentations. 

# 2. Model Format & Execution 

- Target Model: We will use the INT8 Quantized .tflite file exported by the project. 

- Performance: It is highly optimized (under 6 MB) and will run 100% locally on the device (offline) with inference times under 25ms. 

- Execution Library: We will use a library like react-native-fast-tflite to load and run the .tflite file natively on the phone. 

- Bundling: Because the file is so small, we will bundle it directly inside our app's assets rather than setting up a cloud download. 

# 3. Preprocessing: The "Smart Way" 

To achieve the exact same clinical accuracy as the original model, we must replicate the Python preprocessing pipeline on the phone. 

- The Tool: We will use react-native-fast-opencv combined with react-native-vision-camera. This allows us to write OpenCV logic directly in JavaScript/Worklets, avoiding the nightmare of building custom C++ JNI modules. 

- The Translation: We can use AI coding agents to translate the provided Python scripts directly into JavaScript. 

## Required Steps to Replicate: 

- Hair Removal: Black top-hat morphological transform (17x17 kernel) + inpainting. 

- Segmentation: Otsu thresholding on the LAB L-channel. 

- Contrast Enhancement: CLAHE on the LAB L-channel. 

- Resizing & Normalization: Resize to 224x224x3 and apply standard ImageNet normalization. 

## WARNING 

Maintaining Accuracy (Critical) 

To ensure our JavaScript preprocessing yields the exact same accuracy as the Python backend: 

- Watch our Color Spaces: Mobile cameras usually output RGB (or YUV), but OpenCV's default in Python is BGR. We must handle the RGB2BGR or BGR2LAB conversions carefully so colors aren't flipped. 

- Match Parameters Exactly: We must ensure every OpenCV parameter (e.g., the 17x17 kernel size, CLAHE limits) in our JavaScript matches the Python source code identically. 

# 4. Inference & Post-Processing 

- Input: A clean, preprocessed 224x224x3 Float32 tensor. 

- Output: The model outputs a [1, 9] tensor containing raw logits (probabilities for the 9 skin conditions). 

## Post-Processing: 

- Apply a Softmax function to convert the raw logits into percentages (0 to 1). 

- Use the logic from the exported threshold_config.json. Sum the probabilities of the malignant classes (Classes 0–4). If the sum exceeds the clinical threshold, the app must flag the lesion as high-risk ("Consult a Doctor"). We will not just use a simple ArgMax (picking the highest single probability), as that may result in false negatives. 

# But Before that we'll need to follow this workflow: 

So, the standard workflow (if we were training the model ourselves from scratch) would be: 

   1. Run the **dermalens_train.ipynb** notebook completely. (This trains the model and spits out threshold_config.json and a .pth checkpoint). 

   2. Run **export/onnx_export.py** . (Converts the .pth checkpoint to .onnx). 

   3. Run **export/quantize_tflite.py.** (Converts the .onnx to our final .tflite). 

- Once those steps are done by whoever is handling the ML training side of our major project, we take the resulting .tflite and .json files and drop them into our React Native app! 

# And after that: 

For our React Native app, we actually need very little from that model repository! Because all of the Python code in this folder is strictly for training the model, we do not need to copy any of the Python scripts, notebooks, or PyTorch architecture files into our mobile app. 

We only need two specific files that are generated at the very end of the training process: 

- **model.tflite:** This is the actual neural network file containing all the trained intelligence. We will place this file in our React Native app's assets folder (e.g., assets/model.tflite) and load it using react-native-fast-tflite. 

- **threshold_config.json** : This is a small JSON file generated during export. It contains the exact clinical threshold number (e.g., 0.385). We will import this JSON file into our JavaScript code so our app knows exactly when to trigger a "Consult a Doctor" warning based on the model's raw probabilities. 

