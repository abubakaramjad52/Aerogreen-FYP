# Crop Doctor candidate 01

The default request still runs the JSON pilot. No migration, model replacement or
new mandatory package is needed. Keep the ZIP private and outside the repository.
The archive identifies PlantVillage colour images as CC BY-SA 3.0 and requests
licence review before sharing.

## Local testing only

1. Use a development or test backend. Set LEAF_CANDIDATE_ARCHIVE in that process
   to the absolute path of the original candidate_01_full_3d1f8d812165 (1).zip.
   Restart the backend to refresh cached settings. This only permits requests.
2. In a development app, choose a photo, switch on Experimental candidate 01,
   select the crop and run the check. The API uses POST /crop-doctor/analyze
   with multipart model=candidate_01, plant_type, affected_part=Leaf and image.
   A demo scenario cannot be combined with the candidate.
3. Review the selected crop and three global scores. To correct the selection,
   return to the preview, reselect the candidate and choose the actual crop.
   A rescan creates a separate report. Never choose the closest crop if yours is
   absent. The supplied crop does not filter or renormalize predictions.

To disable, unset LEAF_CANDIDATE_ARCHIVE and restart the backend. Existing
reports remain readable. No weights are extracted or cached. A disabled
candidate returns 403. An invalid selection returns 422. A runtime or archive
failure returns 503 and removes the new upload without switching models.

## Identity and runtime

The pinned SHA-256 values are in backend/app/services/leaf_candidate.py.
They identify the supplied bytes, not an independently authenticated publisher.
Only the pinned checkpoint is eligible for CPU weights-only loading. Never
disable weights_only or allowlist extra globals to bypass a loading failure.

The source for versions is environment.json inside the supplied ZIP. Training
used Python 3.13.18, torch 2.14.1+cu130, torchvision 0.29.1+cu130, Pillow 13.0.0
and NumPy 2.4.6 on a Tesla T4. For a Mac, obtain compatible official PyTorch
macOS wheels for Python 3.13 and the host architecture matching torch 2.14.1
and torchvision 0.29.1 from the PyTorch project's official distribution or
PyPI. Wheel availability and compatibility have not been checked. The CUDA
builds recorded in the ZIP are not macOS wheels. Do not silently substitute
a different preset or version.

README.txt specifies the Torchvision EfficientNet-B0 IMAGENET1K_V1 evaluation
preset. The input is the existing stored RGB photo after orientation correction,
possible resizing and encoding. The preset resizes the short edge to 256,
center crops 224, scales to [0,1] and normalizes using the config mean and
standard deviation. No pretrained weights are fetched. Verify actual tensor
and score parity against a trusted reference before relying on the runtime.

## Interpretation and tests

Reports use ml_model and version candidate_01_full_3d1f8d812165.
alternative_conditions stores the top three including rank one with raw label,
crop and score_percent. confidence_score mirrors rank one. The 60% review
threshold comes from config.json. All scores are uncalibrated. The archive
covers only supported classes. There is no field validation or reliable
rejection of non-leaves, multiple leaves or unsupported classes.

Candidate-only warnings in recommended_next_steps flag short edges below
256 px, mean luminance below 45 or above 215 on an 8-bit scale, or weak
edge detail (Pillow FIND_EDGES RMS below 10 excluding the border on a
thumbnail up to 512 px). These heuristics are unvalidated. Low texture
can look like blur. Warnings prompt review and do not change the scores.

From backend run .venv/bin/python -m pytest -q tests/test_leaf_candidate.py.
The identity test skips unless LEAF_CANDIDATE_ARCHIVE is set. The suite uses
an in-memory HTTP client, mocked persistence and simulated candidate outputs.
From the project root run node_modules/.bin/jest --runInBand --watchman=false.
Before broader testing, check real CPU inference, database save and reload,
and correction on a development device.
