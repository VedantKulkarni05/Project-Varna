# How your teammate can put this ML project on GitHub

## Before starting

The Varna repository already exists, but its ML files have not been published yet. Use that existing repository. There is no need to upload all older experiments first or create a second repository.

The teammate uses their own GitHub account and needs write access to the target repository. The repository owner can invite them as a collaborator if needed. Do not share passwords, access tokens or one-time codes. The laptop used to push does not determine the model version or who did the ML work. Attribute the ML work accurately in the project documentation.

The ZIP is a transfer package. It includes both code and large trained model files. Do not upload the entire ZIP as the GitHub source code.

## Step 1 — Extract the ZIP

Extract it outside the repository first. You will get one folder called `ml-training`. Open its `README.md` to understand the contents.

Keep a copy of the ZIP locally. Do not run the training notebook just to publish the files.

## Step 2 — Get the existing repository

Open a terminal. Replace the placeholder URL with the real existing Varna repository URL:

```sh
git clone https://github.com/OWNER/REPOSITORY.git
cd REPOSITORY
git remote -v
git status
```

`OWNER` and `REPOSITORY` are placeholders, not text to paste unchanged. Confirm that `origin` points to the intended project.

If your teammate already has a clone, open it instead. Run `git status` first. Preserve any existing work; do not reset or delete it to make room for this package. If the clone is clean, update its current base branch with `git pull --ff-only`. If that reports a conflict or divergence, resolve that situation before continuing.

Do not run `git init` inside this existing repository or inside `ml-training`.

## Step 3 — Create a branch

```sh
git switch -c add-ml-run3-handoff
```

This gives the ML addition its own branch for review. If the name already exists, choose another unused name.

## Step 4 — Copy the extracted files

Use your file manager to copy the extracted `ml-training` folder into the repository root, beside the app's `package.json`.

Make sure the hidden `ml-training/.gitignore` file is copied too. On macOS/Linux, enable hidden files in the file manager if needed.

Expected layout:

```text
REPOSITORY/
  package.json
  app/
  src/
  ml-training/
    README.md
    HOW_TO_PUSH_TO_GITHUB.md
    AGENT_HANDOFF.md
    .gitignore
    run3/
    future-work/
    gatekeeper-docs/
    run3-artifacts/
    experiments/
      run3-retrain-v1/
```

Avoid `ml-training/ml-training/`. If this clone already contains ML files, compare and merge carefully; do not blindly replace existing versions. Keep the original and retrained checkpoints in their own folders.

## Step 5 — Understand what will be committed

The package's `.gitignore` keeps the following out of a normal commit:

- Checkpoints (`.pth`, `.pt`), ONNX/TFLite models and ZIP files.
- Retraining dataset CSVs, including patient/lesion identifiers and diagnosis metadata.
- Historical/retraining figure directories, which can contain dataset image examples.
- Credentials, local environments, caches and notebook checkpoint folders.

The code, setup guides, planning documents, JSON reports and model metadata can be staged normally. JSON reports contain aggregate results. Review the executed retraining notebook before publication because saved outputs can contain image examples, paths and other dataset-derived information. If outputs are unsuitable for public sharing, clear outputs only in the copied notebook intended for GitHub, preserving the executed original in the transfer ZIP.

An ignored file still exists on the laptop and in the ZIP; it simply is not added by normal Git commands. Do not use `git add -f` to override these exclusions by default. Ignore rules do not untrack files that were already committed.

## Step 6 — Check the files Git sees

From the repository root:

```sh
git status --short --untracked-files=all -- ml-training
git check-ignore -v ml-training/run3-artifacts/best.pth
git check-ignore -v ml-training/experiments/run3-retrain-v1/checkpoints/best.pth
git check-ignore -v ml-training/experiments/run3-retrain-v1/export/project_varn_net.onnx
git check-ignore -v ml-training/experiments/run3-retrain-v1/datasets/split_train.csv
```

The `check-ignore` commands should identify an ignore rule. If a parent `.gitignore` hides all of `ml-training`, inspect and adjust that specific rule so source/docs can be committed while model binaries remain ignored. In the original local project we inspected, the blanket `ml-training/` ignore was commented out, while the original checkpoint was ignored.

## Step 7 — Stage and inspect the change

```sh
git add ml-training/
git diff --cached --stat
git diff --cached --name-only
git diff --cached --check
git diff --cached -- ml-training/README.md ml-training/.gitignore
```

Check the full staged file list. It should include the Python source, both notebooks, setup files, reports and docs. It should exclude model binaries, ZIPs, dataset CSVs and figures. Review any notebook outputs still included. Also check that no unrelated app changes or secrets are staged.

If an unwanted file is staged, remove it from the staged change without deleting it from the laptop:

```sh
git restore --staged -- PATH_TO_FILE
```

If it was already tracked before this change, `.gitignore` alone will not remove it. Review that case explicitly before changing tracking.

## Step 8 — Commit and push the branch

If Git asks for a name/email, configure your teammate's own commit identity for this repository. Do not impersonate another contributor.

```sh
git commit -m "Add Run 3 ML source and retraining experiment reports"
git push -u origin add-ml-run3-handoff
```

Use the branch name you actually created. If authentication or permission fails, sign in through the team's normal GitHub/Git credential flow and confirm collaborator access. Do not paste tokens into source files or remote URLs.

## Step 9 — Open a pull request

Open the repository on GitHub and create a pull request from the pushed branch to the project's normal base branch. Use this description as a starting point:

```text
Adds the maintained Run 3 ML source, setup instructions and future-work/gatekeeper plans, plus the Run 3 Retrain v1 notebook and aggregate reports.

Original and retrained checkpoints remain separate and are excluded from normal Git commits. Dataset records and image figures remain local by default. The exact Kaggle source attachment has not been independently matched to the local source modules.

This change does not replace the app model or change its 0.575 threshold. The retraining research threshold is 0.535. No retraining or inference was run for this handoff.
```

Have the team review and merge it using their usual workflow. Publishing source does not require running the GPU training job.

## Step 10 — Share trained files as GitHub Release assets

Do this after the source has been merged, or deliberately select the reviewed source commit for the release. A release links downloadable binaries to a particular repository version. In the repository's Releases area, create the appropriate release/tag. Use clear labels so the two checkpoints cannot be confused.

For the retrained experiment, use a tag such as `run3-retrain-v1` if it does not already exist. Upload these files from your local extracted copy:

| Local file | Name to give a temporary upload copy |
|---|---|
| `ml-training/experiments/run3-retrain-v1/checkpoints/best.pth` | `projectvarna-run3-retrain-v1-best.pth` |
| `ml-training/experiments/run3-retrain-v1/export/project_varn_net.onnx` | `projectvarna-run3-retrain-v1.onnx` |
| `ml-training/experiments/run3-retrain-v1/export/project_varn_net_float32.tflite` | `projectvarna-run3-retrain-v1-float32.tflite` |

Make temporary copies outside the Git source tree and rename the copies using your file manager. Renaming a copy leaves its bytes/checksum unchanged. Keep the original packaged names and paths intact.

If the team also wants to publish the historical checkpoint, create a separate historical release such as `run3-original-artifacts`, and upload `ml-training/run3-artifacts/best.pth` using the name `projectvarna-run3-original-best.pth`. Clearly state that its strict loading/inference and historical held-out evaluation have not been independently verified. If a proposed tag already exists, inspect it rather than overwriting it.

For the retrained release notes, identify the exact files, source commit, research threshold 0.535 and evaluation limitations from the README. State that the app still uses its existing model and threshold 0.575. The release does not establish clinical readiness or exact source reproducibility.

Add the published download links to the ML README in a follow-up commit. Never upload dataset CSVs or image examples as release assets without reviewing their publication permissions. The complete transfer ZIP includes those local research records, so keep it off the public release by default. Git LFS is an alternative if the team deliberately chooses it; these instructions use Release assets and require no LFS setup.

## Final checklist

- The GitHub repository shows readable ML source files, not only a ZIP.
- Both notebooks have distinct paths and their purpose is documented.
- Original and retrained model files are clearly distinguished.
- Code is published from the correct teammate account to the intended repository.
- Model downloads, if published, have clear release names and links.
- Dataset records, images and secrets are excluded unless separately reviewed.
- The app model and threshold are unchanged.
- No claim is made that simply copying files reran training or proved deployment readiness.
