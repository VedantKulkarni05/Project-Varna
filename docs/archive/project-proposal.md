> Archived context. Findings, plans, paths, and verification claims below belong to the original review. Use [current status](../current-status.md) and [architecture](../architecture/README.md) for the implemented app. Original dates and historical claims are retained.

  
**Project \-Varna**  
**A Privacy-Preserving Edge Computing Mobile Application for Early-Stage Skin Cancer Assessment and Lesion Risk Screening**
---

**Project status reviewed:** November 14, 2026. The current semester focuses on improving, polishing, debugging, and verifying the existing mobile app. Model fine-tuning, gatekeeper improvement, and inference changes are planned for the next stage/semester, except for fixes to proven app integration regressions. The deployed mobile app uses a `0.575` threshold from its model manifest; training/Kaggle materials describe their own calibration separately and must not be used as the mobile runtime value.

**Phase 1 status:** Complete. The offline camera/gallery scan, gatekeeper, preprocessing, TensorFlow Lite inference, and risk-assessment flow are implemented. Repository-level hardening now includes deterministic synthetic fixtures, model artifact/output-contract validation, preprocessing-contract tests, and an Android repeat-inference memory-test procedure; physical-device memory verification remains pending.

1. **Problem Statement:**

Melanoma and other skin cancers have a high survival rate (\>99%) when detected early, but survival drops sharply (\<27%) when detected late. Access to timely dermatological screening remains limited due to geographic barriers, long specialist wait times (3–6 months in many regions), and high consultation costs — especially in low- and middle-income countries.  
Existing smartphone skin cancer screening apps attempt to address this gap but suffer from three critical, well-documented weaknesses:

1. Biased performance across skin tones — accuracy drops by 15–20% on darker skin (Fitzpatrick IV–VI) due to training data that underrepresents these groups.  
   2. Lack of transparency — predictions are delivered as black-box risk scores with no explanation, reducing user and clinician trust.  
   3. Poor input quality control — most apps assume the user submits a clean, well-framed lesion photo, but in practice users often submit blurry, poorly lit, or entirely irrelevant images (e.g., the wrong body part, non-skin objects), leading to unreliable or misleading predictions.

There is a clear need for a screening tool that is not just accurate, but fair across demographics, explainable to non-experts, and robust to real-world, user-submitted photo quality — while remaining fully offline and privacy-preserving so it can be deployed anywhere without cloud infrastructure.  
---

**2\. Objectives:**

1. To design and train a lightweight, fairness-aware CNN (**ProjectVarnaNet**, based on MobileNetV3) that minimizes the performance gap in sensitivity/specificity across Fitzpatrick skin-tone groups.  
2. To build a lightweight image-validity gatekeeping layer — combining skin-tone color analysis, structural image complexity checks, and model confidence/uncertainty estimation — to reject non-lesion or low-quality images before diagnostic assessment, reducing unreliable predictions on invalid inputs.  
3. To deploy the trained model as a fully offline, on-device mobile application using TensorFlow Lite for real-time inference on consumer smartphones.  
4. *(Future scope)* To provide longitudinal lesion tracking, allowing users to monitor changes in a lesion over time and receive alerts on suspicious growth or change.  
5. To evaluate the system's accuracy, sensitivity, specificity, and fairness gap across skin-tone groups using both a held-out test set and an independent, skin-tone-balanced benchmark dataset (DDI).

**Note:** **GradCAM++** will be used only within the model development notebook for visualization and analysis. Due to compatibility limitations with the final **ProjectVarnaNet** architecture, it will not be integrated into the deployed application.

**3\. Methodology:**

### **Phase 1 — Data Collection and Preprocessing**

* Public dermatology datasets (HAM10000, ISIC 2019, and PAD-UFES-20) will be collected and combined into a unified training dataset of approximately 37,000 images across eight lesion categories.  
* Images will be resized to 224 × 224 pixels and normalized using ImageNet mean and standard deviation values.  
* Data augmentation (random flips, rotations, crops, and color variations) will be applied using Albumentations.  
* The DDI (Diverse Dermatology Images) dataset from Stanford AIMI will be reserved exclusively for fairness evaluation and will not be used during training.

### **Phase 2 — Multi-Layer Gatekeeper Pipeline**

* A lightweight, multi-layer image validity and prediction gatekeeper is implemented using OpenCV (`react-native-fast-opencv`) and TypeScript math:
  * **Layer 1 (Dual-Space Chrominance):** Evaluates skin-tone pixel coverage across YCrCb and HSV color spaces. Calibrated to `≥15%` agreed coverage or `≥22%` single-detector coverage to accept dark, ulcerated melanomas and circular dermoscopic apertures while rejecting non-skin artifacts.
  * **Layer 2 (Structural & Focal Contrast):** Validates image sharpness and lesion boundaries using contrast variance (`≥120`), Canny edge density (`0.0003` to `0.25`), and focal contrast (`≥3.5`) / center variance (`≥60.0`) to differentiate genuine lesions from clear unmarked skin or cluttered artificial objects.
  * **Layer 3 (Post-Inference Uncertainty):** Evaluates output softmax probabilities, rejecting ambiguous predictions with top confidence `<35%` or normalized Shannon entropy `>0.94`.
* Invalid or ambiguous captures (non-skin objects, blurry photos, unmarked clear skin, or out-of-distribution inputs) are rejected before clinical risk display with actionable retake guidance.

### **Phase 3 — Fairness-Aware Model Training**

* ProjectVarnaNet will be developed by extending MobileNetV3-Large with a Fairness Attention Module and GeM (Generalized Mean) pooling.  
* The model will be trained using a multi-task learning framework combining lesion classification and Fitzpatrick skin-tone prediction.  
* A fairness-aware loss function and distribution-aware reweighting strategy will be applied to reduce performance disparities across skin-tone groups.

### **Phase 4 — Model Export and Mobile Deployment**

* The trained model will be exported from PyTorch to ONNX.  
* The ONNX model will be converted to TensorFlow Lite using the ONNX-to-TensorFlow conversion pipeline.  
* Float32 and Float16 TensorFlow Lite models will be generated for deployment.  
* The final model will be integrated into a React Native mobile application for fully offline, on-device inference.

### **Phase 5 — Performance and Fairness Evaluation**

* The system will be evaluated using a held-out stratified test set preserving lesion class and skin-tone distributions.  
* Fairness will be evaluated using the independent DDI benchmark dataset.  
* Evaluation metrics will include accuracy, balanced accuracy, sensitivity, specificity, false negative rate, and equalized odds gap across Fitzpatrick skin-tone groups.  
* Training/evaluation materials may report a `0.2550` decision threshold. The deployed mobile app uses `0.575` from `assets/models/model_manifest.json`; these values belong to different contexts and are not interchangeable.

### **Phase 6 — Experimental Explainability Analysis**

* GradCAM++ will be implemented in the model development environment for visualization and experimental analysis.  
* Due to compatibility limitations with the final ProjectVarnaNet architecture, GradCAM++ will not be integrated into the deployed TensorFlow Lite mobile application.

---

**4\. Novelty:**

> * **Fairness-by-design training objective:** most existing apps optimize only for overall accuracy; this project explicitly optimizes for a minimum performance gap across skin tones, directly targeting a documented and under-addressed bias problem in dermatological AI.

>

> * **Input validity gatekeeping before diagnosis:** A lightweight rule-based gatekeeper performs skin-tone analysis, structural image complexity checks, and basic quality assessment to reject invalid or non-skin images before diagnostic inference, improving reliability on real-world user-submitted photos.

>

> * **Independent fairness evaluation using the DDI benchmark:** The trained model is evaluated on the Stanford AIMI DDI dataset, which provides a more balanced skin-tone distribution than standard dermatology datasets, enabling a more meaningful assessment of demographic fairness.

>

> * **Mobile-first deployment architecture:** The system is designed specifically for lightweight, real-time execution on consumer smartphones through a React Native application, making the solution practical for low-resource and low-connectivity environments.  

  ---

**6\. Feasibility:**

> * **Data**: All required datasets (HAM10000, ISIC 2019, PAD-UFES-20) are public, free, and commonly used in prior research — no data collection burden.  
> * **Compute**: Model training is feasible on free/low-cost resources (Kaggle P100, Google Colab), since the target model is intentionally lightweight (\~5M parameters, \<6MB quantized).  
> * **Tools**: Mature, well-documented frameworks are used throughout — PyTorch/TensorFlow for training, TensorFlow Lite for deployment, ReactNative for the app,
> * **Timeline**: Achievable within a single academic term by scoping deliverables in phases (data pipeline → model training → gatekeeper → explainability → app integration → evaluation), allowing partial results at each milestone even if later phases run behind schedule.  
>
  ---

**7\. Expected Outcomes:**

* Develop ProjectVarnaNet, a fairness-aware model for multi-class classification of eight skin lesion categories.  
* Reduce performance disparities across Fitzpatrick skin-tone groups compared to conventional models.  
* Implement an input validation gatekeeper to reject invalid or non-skin images before assessment.  
* Build an offline React Native mobile application using an on-device TensorFlow Lite model for real-time risk assessment.  
* Establish a complete deployment pipeline, including preprocessing, fairness-aware training, evaluation, model conversion, and mobile integration.  
* Evaluate the system using performance and fairness metrics, while documenting limitations and presenting it as a decision-support tool, not a clinical diagnostic system.

## **Tech Stack — For Model Training (Essentials)**

**PyTorch**  
Will be used as the core deep learning framework to build and train ProjectVarnaNet. It will be selected for its flexibility in defining custom multi-task architectures and its strong ecosystem support for model export.

**MobileNetV3-Large (via timm)**  
Will serve as the lightweight pretrained CNN backbone forming the foundation of ProjectVarnaNet. It will be selected for its optimization for mobile and on-device inference, supporting the project's offline-first objective.

**Custom Fairness-Aware Architecture**  
Will extend MobileNetV3 with a Fairness Attention Module, GeM Pooling layer, and a multi-task loss function. These components will be designed to reduce performance gaps across skin-tone groups during training, forming the core novelty of the project.

**HAM10000, ISIC 2019, PAD-UFES-20, DDI**  
Will be used as public dermatology datasets for model training and fairness evaluation. The first three datasets will support training across eight lesion categories, while DDI will be used as a held-out benchmark for fairness testing across diverse skin tones.

**OpenCV & Albumentations**  
Will be used for image preprocessing and training-time data augmentation to improve model generalization across variations in lighting, angles, and image quality.

**ONNX & TensorFlow Lite (onnx2tf)**  
Will be used as the model export pipeline to convert the trained PyTorch model into a lightweight, mobile-ready `.tflite` format that will run offline within the React Native application.

**Kaggle Notebooks (Tesla T4 GPU)**  
Will be used as the cloud-based training environment for executing the complete model training pipeline, providing GPU resources required for deep learning experiments without local hardware limitations.

**Custom Input Validity Gatekeeper**  
Will be implemented as a lightweight rule-based pre-filter using OpenCV and NumPy. It will verify whether an uploaded image contains a valid skin region before passing it to ProjectVarnaNet, helping prevent unreliable predictions from invalid inputs such as objects or unclear images.

| ML Pipeline Summary | |
| ----- | :---- |
| **Technology** | **Purpose / Why It's Used** |
| **PyTorch** | Core framework for building and training ProjectVarnaNet |
| **MobileNetV3-Large (timm)** | Lightweight pretrained backbone optimized for on-device inference |
| **Custom Fairness Architecture** | Fairness Attention Module and fairness-aware loss to reduce skin-tone bias |
| **HAM10000 / ISIC 2019 / PAD-UFES-20** | Public datasets used to train the 8-class lesion classifier |
| **DDI (Stanford AIMI)** | Skin-tone-balanced dataset used as a held-out fairness benchmark |
| **OpenCV & Albumentations** | Image preprocessing and data augmentation during training |
| **ONNX & TensorFlow Lite** | Model export pipeline to convert the trained model into a mobile-ready format |
| **Kaggle Notebooks (Tesla T4 GPU)** | Cloud environment used for model training |
| **Input Validity Gatekeeper** | Rule-based pre-filter to reject invalid or non-skin images before prediction |

| Tech Stack — For App Development | |
| ----- | :---- |
| **Technology** | **Purpose / Why It's Used** |
| **React Native (Expo)** | Cross-platform mobile application development for Android and iOS |
| **TypeScript** | Type-safe development and improved code maintainability |
| **Expo Router** | File-based navigation and routing within the application |
| **NativeWind** | Utility-first styling framework for React Native UI development |
| **React Native Vision Camera** | Capturing high-quality images for skin lesion assessment |
| **TensorFlow Lite** | Bundled on-device model runtime for offline inference |
| **react-native-fast-tflite** | High-performance TensorFlow Lite inference in React Native |
| **OpenCV (via react-native-fast-opencv)** | Image preprocessing and input validity checks before inference |
| **SQLite** | Local offline source of truth for scan history and application data; MMKV is not used for scan records |
| **Clerk and MongoDB** | Clerk authentication and planned optional metadata-only cloud synchronization |

**Flow Diagram for ML pipeline**

**Flow Diagram for App Developement**

**Research papers Links**

[Triple Attention MobileNetV3: Harnessing Integrated Attention and Transfer Learning for](https://www.researchgate.net/publication/387239901_Triple_Attention_MobileNetV3_Harnessing_Integrated_Attention_and_Transfer_Learning_for_Next-Generation_Skin_Lesion_Detection)  
[Next-Generation Skin Lesion Detection](https://www.researchgate.net/publication/387239901_Triple_Attention_MobileNetV3_Harnessing_Integrated_Attention_and_Transfer_Learning_for_Next-Generation_Skin_Lesion_Detection)

# [FedCIAL: Federated Color-Invariant Adversarial Learning for Enhancing Fairness and Performance in Skin Lesion Classification](https://openaccess.thecvf.com/content/CVPR2025W/FedVision/papers/Heroza_FedCIAL_Federated_Color-Invariant_Adversarial_Learning_for_Enhancing_Fairness_and_Performance_CVPRW_2025_paper.pdf)

### **Literature Review**

| Sr. No. | Paper Title | Authors & Year | Methodology / Technique Used | Dataset | Key Findings | Limitations |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| 1 | FedCIAL: Federated Color-Invariant Adversarial Learning for Enhancing Fairness and Performance in Skin Lesion Classification | Heroza et al., 2025 | Federated learning with color-invariant adversarial training to reduce skin-tone bias in skin lesion classification. | HAM10000 and additional distributed dermatology datasets | Improved fairness across different skin tones while maintaining competitive classification performance and preserving data privacy. | Required a federated infrastructure and multiple participating institutions, making deployment more complex for standalone mobile applications. |
| 2 | Federated Learning for Privacy-Preserving Skin Lesion Classification (IEEE Paper) | IEEE Authors, 2024 | Federated deep learning with distributed model training and secure aggregation techniques. | ISIC and other dermatology image datasets | Demonstrated that privacy-preserving collaborative learning could achieve high classification accuracy without sharing patient images. | Increased communication overhead and depended on continuous network connectivity between participating devices or institutions. |
| 3 | Skin Cancer Detection Across Diverse Skin Tones (Journal of Investigative Dermatology) | Journal of Investigative Dermatology, 2024 | Evaluation of dermatology AI systems across Fitzpatrick skin-tone groups with fairness analysis. | Diverse clinical dermatology datasets | Highlighted significant performance disparities across darker skin tones and emphasized the need for equitable model evaluation. | Primarily focused on fairness analysis and did not propose a complete deployable mobile screening system. |
| 4 | Achieving Flexible Fairness Metrics in Federated Medical Imaging | Nature Communications, 2025 | Flexible fairness optimization strategies integrated with federated medical imaging frameworks. | Multiple medical imaging datasets | Demonstrated that fairness metrics could be optimized while preserving diagnostic performance in distributed learning environments. | Computationally intensive and designed mainly for federated medical systems rather than lightweight edge devices. |
| 5 | Privacy Preserving Skin Cancer Diagnosis through Federated Deep Learning and Explainable AI | Scientific Reports, 2025 | Federated deep learning combined with Explainable AI (XAI) techniques for interpretable diagnosis. | Public skin lesion datasets | Improved diagnostic transparency and privacy preservation through explainable model predictions. | Explainability methods increased computational complexity and may be difficult to integrate efficiently in offline mobile applications. |
