# **Project-Varna** 

A Fairness-Aware, Explainable Smartphone Application for Early Skin Cancer Risk Assessment 



#### **1. Problem Statement** 

Melanoma and other skin cancers have a high survival rate (>99%) when detected early, but survival drops sharply (<27%) when detected late. Access to timely dermatological screening remains limited due to geographic barriers, long specialist wait times (3–6 months in many regions), and high consultation costs — especially in low- and middle-income countries. 

Existing smartphone skin cancer screening apps attempt to address this gap but suffer from three critical, well-documented weaknesses: 

1. Biased performance across skin tones — accuracy drops by 15–20% on darker skin (Fitzpatrick IV–VI) due to training data that underrepresents these groups. 

2. Lack of transparency — predictions are delivered as black-box risk scores with no explanation, reducing user and clinician trust. 

3. Poor input quality control — most apps assume the user submits a clean, well-framed lesion photo, but in practice users often submit blurry, poorly lit, or entirely irrelevant images (e.g., the wrong body part, non-skin objects), leading to unreliable or misleading predictions. 

There is a clear need for a screening tool that is not just accurate, but fair across demographics, explainable to non-experts, and robust to real-world, user-submitted photo quality — while remaining fully offline and privacy-preserving so it can be deployed anywhere without cloud infrastructure. 



#### **2. Objectives** 

1. To design and train a lightweight, fairness-aware CNN (FairDermNet, based on MobileNetV3) that minimizes the performance gap in sensitivity/specificity across Fitzpatrick skin-tone groups. 

2. only genuine, well-framed lesion photos are passed to the diagnostic To implement explainable AI (GradCAM++) visual overlays so users and clinicians can see which regions of the image influenced the risk prediction. 

3. To deploy the complete pipeline as a fully offline, on-device mobile application using TensorFlow Lite for real-time inference on consumer smartphones. 

4. To provide longitudinal lesion tracking, allowing users to monitor changes in a lesion over time and receive alerts on suspicious growth or change. 

5. To evaluate the system's accuracy, fairness gap, false-positive rate, and inference latency against existing baseline 

#### **3. Methodology** 

##### **Phase 1 — Data Collection & Preprocessing** 

- Use public datasets: HAM10000, ISIC 2019, PAD-UFES-20 (smartphone images), supplemented with tone-balanced synthetic augmentation. 

- Preprocessing pipeline: hair removal (Black Top-Hat transform), lesion segmentation/cropping, Fitzpatrick tone estimation (ITA°), CLAHE-based adaptive color normalization. 

##### **Phase 2 — Image Validity Gatekeeper (novel addition)** 

- objects, blurry or poorly lit captures) before they reach the diagnostic model. 

##### **Phase 3 — Fairness-Aware Model Training** 

- Train FairDermNet (MobileNetV3-Large backbone) with a multi-task loss combining risk classification, an auxiliary Fitzpatrick-tone prediction head, and an explicit fairness loss term that penalizes accuracy gaps between skin-tone groups. 

- Apply distribution-aware reweighting to oversample underrepresented tones during training. 

##### **Phase 4 — Explainability Layer** 

- Integrate GradCAM++ to generate heatmap overlays showing model attention regions. 

- Extract interpretable ABCDE features (Asymmetry, Border, Color, Diameter, Evolving) for a "doctor mode" detailed view. 

##### **Phase 5 — Mobile Deployment** 

- Quantize the trained model to INT8 and convert to TensorFlow Lite for on-device inference. 

- Build the app in ReactNative (cross-platform Android/iOS), with encrypted MongoDB storage for scan history and lesion tracking. 

##### **Phase 6 — Evaluation** 

- set (PAD-UFES-20) for domain-shift robustness. 

- across skin tones, and on-device latency/model size. 



#### **4. Novelty** 

- Fairness-by-design training objective: most existing apps optimize only for overall accuracy; this project explicitly optimizes for a minimum performance gap across skin tones, directly targeting a documented and under-addressed bias problem in dermatological AI. 

- Image validity gatekeeping before diagnosis: unlike existing apps that assume a clean input photo, this project adds plus an OOD gatekeeper classifier — reducing unreliable predictions caused by bad or irrelevant input images, a failure mode largely unaddressed in prior work. 

- Explainability integrated at the consumer level, not just for developers — GradCAM++ heatmaps are shown directly in the app UI, not buried in a technical report. 

- Fully offline, privacy-preserving deployment: no cloud dependency, addressing both privacy concerns and accessibility in low-connectivity regions. 

- Longitudinal tracking with automated change detection, moving beyond single-point-in-time risk assessment toward continuous self-monitoring. 

#### **5. Feasibility** 

- **Data** : All required datasets (HAM10000, ISIC 2019, PAD-UFES-20) are public, free, and commonly used in prior research — no data collection burden. 

- **Compute** : Model training is feasible on free/low-cost resources (Kaggle P100, Google Colab), since the target model is intentionally lightweight (~5M parameters, <6MB quantized). 

- **Tools** : Mature, well-documented frameworks are used throughout — PyTorch/TensorFlow for training, TensorFlow Lite for deployment, ReactNative for the app, 

- **Timeline** : Achievable within a single academic term by scoping deliverables in phases (data pipeline → model training → gatekeeper → explainability → app integration → evaluation), allowing partial results at each milestone even if later phases run behind schedule. 

- **Skill requirements:** Computer vision, mobile development, and basic ML training — all standard final-year CS skills, with no need for specialized hardware or clinical partnerships to produce a working prototype. 



#### **6.Expected Outcomes** 

1. A trained FairDermNet model achieving competitive accuracy (~90%+) with a substantially reduced fairness gap across skin tones compared to standard baselines. 

2. A working OOD gatekeeper module that measurably reduces the rate of invalid/unreliable predictions caused by poor input images. 

3. A fully functional cross-platform mobile app demonstrating offline, real-time risk assessment with explainable heatmap outputs. 

4. A quantitative evaluation report comparing DermaLens against baseline models on accuracy, fairness metrics, and false-positive rate. 

5. A reusable, documented pipeline (preprocessing → gatekeeper → fairness-aware model → explainability) that can serve as a foundation for future research or extension to other skin conditions. 

6. Clear documentation of the tool's limitations as a decision-support (not diagnostic) system, framed appropriately for an academic and ethical context. 



Note on scope for submission: If time is limited, the core deliverable can be scoped to the fairness-aware model + gatekeeper + explainability pipeline, with the mobile app as a functional demo rather than a polished production release. This keeps the project defensible and complete even under a tight timeline. 

## **Before vs. After: Project-Varna** 

|**Aspect**|**Existing Apps (Before)**|**Project-Varna (After)**|
|---|---|---|
|**Fairness across skin**<br>**tones**|Accuracy drops 15–20%<br>on darker skin (Fitzpatrick<br>IV–VI) due to biased<br>training data|Fairness-aware training with<br>multi-task loss + fairness penalty<br>term to minimize<br>sensitivity/specifcity gap across<br>skin tones|
|**Transparency**|Black-box risk scores with<br>no explanation|GradCAM++ heatmap overlays<br>showing exactly which regions<br>infuenced the prediction|
|**Input quality control**|Assumes clean,<br>well-framed lesion photos;<br>no check for<br>blurry/irrelevant images|Image Validity Gatekeeper (OOD<br>classifer) rejects bad, irrelevant, or<br>poor-quality images before<br>diagnosis|
|**Explainability for users**|Even when present,<br>explanations are buried in<br>technical reports, not<br>shown to end users|Explainability built into the<br>consumer app UI, with an added<br>"Doctor Mode" showing ABCDE<br>features|
|**Deployment/connectivity**|Often cloud-dependent,<br>raising privacy concerns<br>and excluding<br>low-connectivity regions|Fully ofine, on-device inference<br>using quantized TensorFlow Lite<br>(~5M params, <6MB)|
|**Monitoring over time**|Single-point-in-time risk<br>assessment only|Longitudinal lesion tracking with<br>automated alerts for suspicious<br>changes|
|**Trust & clinical framing**|Predictions given without<br>context on limitations|Clearly documented as a<br>decision-support tool, not a<br>diagnostic one, with<br>fairness/accuracy metrics reported<br>transparently|
|**Data handling**|Varies; often cloud<br>storage|Encrypted MongoDB storage,<br>privacy-preserving by design|



## **Tech Stack — For Model Training (Essentials)** 

##### **Tech/Tool** 

##### **Why We're Using It** 

##### **PyTorch** 

**MobileNetV3-Large (backbone)** 

**FairDermNet (custom classification** 

**head)** 

**OOD Classifier (Gatekeeper)** 

Primary training framework — supports custom multi-task loss (risk + fairness + tone prediction) Lightweight CNN (~5M params) built for on-device inference without sacrificing much accuracy 

Multi-task classifier — lesion risk classification + fairness-loss term to reduce accuracy gaps across skin tones Rejects non-lesion, blurry, or poorly framed images before they reach FairDermNet 

**HAM10000 / ISIC 2019 / PAD-UFES-20** 

Public dermatology datasets — clinical + real smartphone images for domain robustness 

##### **OpenCV + CLAHE** 

**Grad-CAM++** 

Preprocessing — hair removal, lesion cropping, contrast normalization across skin tones Generates heatmap overlays showing which regions drove the prediction 

## **Tech Stack — For App Development** 

##### **Tech/Tool Why We're Using It** 

**React Native (Expo Dev Client)** 

**expo-sqlite (or MMKV)** 

Cross-platform mobile app — can't use Expo Go since the ML model needs native bindings for react-native-fast-tflite and react-native-fast-opencv 

Local-first storage — every scan is saved on-device immediately, synced: false flag marks pending records 

**NetInfo** 

Detects when connectivity returns — triggers the background sync queue 

**Node.js + Express** 

Backend API layer — receives synced records from the app, talks to MongoDB 

**MongoDB** 

Central database — stores synced scan history and lesion tracking once the record has left the device 

**Clerk** Authentication — sign-up/login/session, integrates simply with the Node/Mongo backend **react-native-fast-tflite** Loads and runs the quantized .tflite model natively on-device for offline inference 

**react-native-fast-opencv react-native-vision-camera** 

- **+** Replicates the Python preprocessing pipeline (hair removal, segmentation, CLAHE) directly on-device in JS/Worklets 

**EAS Build** 

Generates .aab (Play Store) or .apk (testing/presentation) builds 



<!-- Start of picture text -->
0<br>Image Quality Check<br>Valid Invalid<br>EO A<br>CNN Model Inference Retake Image<br>&<br>Confidence Evaluation il<br>= o<br>Grad-CAM++ Visualization Capture Lesion Image<br>—,,<br>c =<br>High Risk? Image Preprocessing<br>Yes No<br>a , es,<br>Q9 o<br>Recommend Medical Consultation Display Low-Risk Result<br>=<br>Store Result Locally<br>=<br>Internet Available?<br>Yes No Retry<br>i \_ ¥fJ<br>| ac tS)<br>Update Authenticate User Retry Synchronization<br>| Fy<br>Synchronize with MongoDB<br>Sync<br>\ }<br>. : ¥¥ : .<br>[ew<br>User History Dashboard<br><!-- End of picture text -->



<!-- Start of picture text -->
0<br>App Launch<br>¥<br>to<br>Logged in?<br>no<br>*)<br>yes Sign In / Sign Up<br>o£<br>Clerk Auth Session<br>session created<br>t<br>Home Dashboard<br>oa |<br>New Scan auth token<br>a =<br>Capture Image NetInfo Listener<br>il<br>EO] all<br>On-device ML Pipeline Connectivity available?<br>B | |<br>Result Screen yes view history<br>f ' {<br>| =_=_ \<br>save result view details no, retry later | Express API Request<br>| RA |<br>= o es<br>Write to Local DB Doctor Mode (ABCDE + heatmap) MongoDB Write<br>2= /<br>“ e Sync Queue (synced: false) Mark synced: true<br>++<br>w<br>Lesion History Screen<br>lesion changed<br>a<br>Change/Growth Alert<br><!-- End of picture text -->

### **Research papers Links** 

**<u>Triple Attention MobileNetV3: Harnessing Integrated Attention and Transfer Learning for Next-Generation Skin Lesion Detection</u>** 

**<u>FedCIAL: Federated Color-Invariant Adversarial Learning for Enhancing Fairness and Performance in Skin Lesion Classifcation</u>** 

