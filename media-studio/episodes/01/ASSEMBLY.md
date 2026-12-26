# EP01 private assembly and QC

The source release remains a draft. No approved recordings, human academic sign-off or release authorization are included. Use on a private local machine. Never commit input manifests, review evidence, media, plans, captions derived from recordings, temporary clips or exports. The plan contains absolute paths. No network service, model, account, GPU or publishing step is needed.

## Reproduce

Keep assemble.py, test_assembly.py and boards.py beside the original EP01.md, README.md and cues.json in media-studio/episodes/01 or the patched episode01 directory. Use Python 3.10+, FFmpeg and FFprobe (tested 7.1.6 with libx264, AAC and drawtext). Use the verified production ZIP extracted into a private boards directory, or rebuild with verify_boards.py per BOARDS.md. The bare SVG-only export lacks PNGs. Do not edit those manifests. Work under a private root outside the repository.

    umask 077
    python test_assembly.py /private/boards
    python assemble.py --template > /private/input.json
    python assemble.py /private/input.json /private/boards /private/plan-01
    python assemble.py /private/input.json /private/boards /private/review-01 --render

The blank template intentionally fails. Supply all 66 ordered rows with their existing turnId and speakerId. Each row must carry explicit rights and review set to approved by the owner/reviewer for this private use. No automatic approval or identity inference. Use actual lowercase SHA-256 digests for videoSHA256 and separate audioSHA256, and optional leadSHA256. Paths are relative to the input JSON directory and may not resolve outside it.

- Provide a local MOV or MP4 per turn in video, with a single audio track, or add audio as a separate synchronized WAV. Use zero-origin, speech-trimmed, matching-length sources. Remux or trim beforehand if a track lacks duration metadata. Duration difference limit 50 ms, start offset limit 20 ms, video at least 20 fps. No leading edit holds or trailing writing pauses in speech files.
- A complete source scene can occur in multiple rows with integer inMs and outMs covering each exact speech interval. These bounds apply to both files, with the end exclusive. Both are required together. Supply actual editorial boundaries from the recording. FFprobe measures tracks and checks cuts, it cannot identify spoken turns. Shared intervals must be ordered and disjoint. Each row must still identify its speaker. Example for two speakers in one 12 s file: first row 0–5200 ms and next row 5400–12000 ms. Source gaps are omitted. The cue holds are rebuilt.
- panel layout places a presenter shot to the left of the instructional board without cropping. For approved finished two-shots use layout program and screenReview approved only for a 16:9 composite already containing the correct staged screen. It covers the full board during speech. The EDL is the reference for checking in-shot reveals. In either mode the board fills the frame between turns. Optional silent staging footage uses leadVideo, leadSHA256, leadRights and leadReview. Both approvals are required. Duration must match the hold within 20 ms. T007 requires a genuine eight-second walk-to-display shot for rendering. No fabricated walk or mouth motion.
- Plan-only requires approved media. Rendering also requires academicReview approved and reviewRecord identifying a real independent sign-off. These fields are attestations, not authentication. The current scope still needs a human check of public-sector service potential and depreciation evidence. Nothing in this tool changes the studio publication gate. All plans carry publicationAllowed false.

## Timing and output

FFprobe measures the source audio and video independently. Speech ends at the audio duration or the supplied scene out-point. The 50 fps grid uses 20 ms frames. Staging rounds to the closest frame while carrying the residual into the next hold. At most 19 ms silent tail is added after speech to align the next cut. T028 scales the fractional payment reveal. Boards 09, 11 and 14 reveal at the designated speaker onset. Board 19 uses ten seconds of silence exactly once after T057, before T058 staging. Existing screen anchors and source hashes are retained. No automatic speech stretching.

A fresh directory receives plan.json with ordered cut points, camera and board state changes, measured durations, caption segments with speaker IDs and FFmpeg argument arrays. review.srt preserves Arabic words and review.vtt adds voice spans. Caption boundaries are proportional within a measured turn, not forced alignment. Listen and correct individual phrases, especially specialist names and numerical reveals. Do not publish without checking against the actual sound.

Render creates per-turn H.264/PCM MOV intermediates and concatenates them into H.264/AAC MP4 at 1920×1080, 50 fps, 48 kHz stereo. Allow disk space for intermediates and the private master. The incomplete MP4 is renamed private-review.mp4 only after stream/frame counts, duration checks, decode and non-silent signal in each turn pass. Read qc.json. A failure leaves diagnostics and intermediates in place. Start a new output directory after resolving it. No test verifies the substance of speech, lip motion, rights ownership or sign-off authenticity.

## Synthetic evidence

The test uses temporary generated colors and tones. It runs all 66 timing calculations under changed durations, tests a complete 66-row CLI plan with FFprobe on a synthetic scene, and encodes the T028 reveal. Only T056–T059 are joined in the four-turn test. The temporary fixture includes separate WAV, integrated audio, one shared scene, a staging shot and the writing hold. It checks the decoded colors and tone frequencies, onset differences, silence, manifest order, approval and range failures. Nothing in the test is an actual host or a completed programme.

EP01 v1.1 requires fresh board and caption exports. Run python test_audit.py before assembly. The pinned claims.json currently blocks real --render even with manifest attestations. Resolve the outstanding source checks and record independent academic approval in a reviewed ledger revision before updating its digest. Private planning and labelled synthetic tests remain available. Publication stays disabled.

## Private recorded motion • WanGP

This independent workflow uses [WanGP](https://github.com/deepbeepmeep/WanGP/tree/339dd1d7e6927d17ec4f2ef5838bf043996b3b58) locally. No engine or weights are redistributed. README announces 24.00, while wgp.py identifies this exact snapshot as 24.01. [Community License 2.0](https://github.com/deepbeepmeep/WanGP/blob/339dd1d7e6927d17ec4f2ef5838bf043996b3b58/LICENSE.txt) sections 7.1–7.4 permit private free headless use. Preserve notices, credit direct output sales/licensing and check terms before commercial integration. Paid hosted access is restricted. This is not an unrestricted service license. Check each checkpoint and dependency separately.

The general WanGP floor of 4 GB VRAM and 8 GB RAM applies to selected models. No verified exact minimum for the original [Wan2.2 Animate 14B](https://huggingface.co/Wan-AI/Wan2.2-Animate-14B) Apache-2.0 checkpoint in this offload profile was found. 14 billion parameters alone imply roughly 14 GB at INT8 or 28 GB BF16 before overhead, auxiliary models or activations. These are not VRAM guarantees. For a private trial aim for NVIDIA 24 GB VRAM, 64 GB RAM and 100 GB free SSD as planning margins. Confirm host permission, zero extra cost, GPU and drive availability first. [LTX-2](https://huggingface.co/Lightricks/LTX-2) is a separate optional community-license model with [native requirements](https://docs.ltx.video/open-source-model/getting-started/system-requirements) of at least 32 GB NVIDIA VRAM and 32 GB RAM. No automatic substitution.

Run from episode01 in the integrated source tree. Use a separate clean private WanGP checkout and its dedicated environment. Follow docs/INSTALLATION.md at this commit for the GPU-specific driver and Torch pair, Python 3.11.14 and requirements. Install FFmpeg and FFprobe. Do not run an engine from the web root.

    git clone --no-checkout https://github.com/deepbeepmeep/WanGP.git /private/WanGP
    git -C /private/WanGP checkout --detach 339dd1d7e6927d17ec4f2ef5838bf043996b3b58
    python assemble.py wangp doctor /private/WanGP
    python test_wangp.py
    python assemble.py wangp template > /private/bank.json
    python assemble.py wangp plan /private/bank.json /private/jobs

Doctor without a path checks the current folder. Exit 2 means prerequisites missing. Even success does not validate weights, terms, memory headroom or authorization. On an eligible host provision reviewed model files before mounting private inputs. Record their exact hashes and package lock locally. Run with external networking disabled when personal assets are present. No uploads or public sharing flags.

1. Start with one approved 3–5 second movement segment. Keep only the selected row in bank.json. For extra takes use T007-02 etc with unique seeds and distinct naturally timed driver cuts. Preserve speaker, action, board and camera. Design a sequence of seated, standing, walking, pointing, medium and close shots from original performances. Never loop a short take to fill a 59.5 s or longer sequence. Use a separately approved common scene for both speakers. A single-character shot cannot validate a two-shot.
2. In the pinned local UI export a single original Animate settings object with model_type animate, video_prompt_type, image_refs, video_guide, a shot-specific prompt and positive integer video_length. Check Animation versus Replacement in the UI and use a window of at least 81 frames when appropriate. In each row set portrait, driver, settings and optional approved speech to file paths relative to bank.json. Set rights to approved only after verifying rights. Plan writes per-shot private settings and job.json with media hashes and argv arrays. It retains only selected generation controls and sets control FPS. Confirm all chosen options in the native dry run before real rendering.
3. In the pinned WanGP directory run the validate argv, then render argv only after successful validation and operator approval. Example for the first shot

       python wgp.py --process /private/jobs/T001-01/settings.json --output-dir /private/jobs/T001-01/renders --dry-run
       python wgp.py --process /private/jobs/T001-01/settings.json --output-dir /private/jobs/T001-01/renders

   Time the process externally. Inspect frame count, FPS, resolution and duration using ffprobe -count_frames -show_streams. Reject identity drift, duplicated movement, hand defects, unstable display or wrong gaze. Check true resolution before claiming 1080p.
4. [MuseTalk 1.5](https://github.com/TMElyralab/MuseTalk/tree/69963839c0cdb66f63a6530c98a329dc3015138b) is a separate local lip-sync stage, not voice generation. Its README reports an FP16 test on a 4 GB RTX 3050 Ti. Code is MIT. Resolve HDTF and third-party weight/data terms before commercial use. In its separate environment set video_path and audio_path in configs/inference/test.yaml to the accepted single-face take and approved matching new speech, then run bash inference.sh v1.5 normal. Do not reuse reference speech or automatically target multiple faces. Review Arabic sync, duration and identity. No direct WanGP MuseTalk integration is assumed.
5. Conform approved unique takes to the full turn duration in private editing. Use assemble.py --template and copy the reviewed file path, measured trim, speaker and SHA-256 into the matching row. Leave all approvals pending until independently obtained. Existing assembly gates remain mandatory. The planner never runs inference or approves a shot.
