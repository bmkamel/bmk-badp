# خطوة بينا — Production brief
10 episodes, 5–10 minutes each, 9:16. Original fictional Egyptian romantic microdrama; Arabic Egyptian dialogue with accurate English subtitles in the later export. No guaranteed viral reach or employment promise.

## Shot design
- Open directly on the previous episode's final moment (except episode 1).
- Let conversations, pauses, work routines and consequences play at believable length; avoid artificially rapid cutting or compressed career progress.
- Each episode advances one relationship or career decision, then ends at a consequential but earned turn.
- Preserve plot continuity and facts from episode to episode; episode 10 resolves the season without promising outcomes viewers will receive.
- Disclose fictional/composite promotional nature in caption/end card; product mentions remain in-story and must be accurate.
- Portrait 1080x1920 target, cinematic natural light, real physical movement, restrained Egyptian acting. Keep faces and captions away from interface overlays.
- Record consistent character identity and wardrobe in a character reference sheet; retain approved reference images, seeds, model and workflow hashes per shot. Avoid turning a character reference into a claim of real identity.
- Actual reference-based visual generation (ComfyUI with image conditioning); generate short shots, then assemble. The LTX free demo is only a trial backend.
- First generate voice / dialogue by authorized speakers (Chatterbox or equivalent), review Egyptian pronunciation and emotional cadence; then apply lip synchronization with MuseTalk or comparable model to each speaking shot. Use reaction shots and cuts to avoid unreliable two-person simultaneous speech. Add room tone and original/licensed soundtrack.
- Check source assets and real platform screens: use only verified actual UI captures for product features; insert in post rather than asking a video model to hallucinate text.

## Quality gates (required for every scene)
1. Same face, hair, age, outfit, geography and light direction across consecutive shots.
2. No morphing, warped hands, extra limbs, floating objects, frame jumps or physically implausible gestures.
3. Blinks, breathing, gaze and emotion natural; no fixed stare or exaggerated expression.
4. Speaking shots: correct speaker, timing and visible phoneme correspondence; inspect pauses, mouth closure and jaw motion; regenerate failures. Verify sound and picture manually; no claim of verified lip sync based on a model name.
5. Native Egyptian Arabic intelligible and natural; no unintended dialogue. Subtitle EN faithful and readable, text added in editor.
6. Inspect final output full duration; FFprobe checks dimensions, fps, codec and audio. Review brand claims and commercial rights before release.
7. Test first episode before generating remaining nine; maintain an episode continuity log. Measure retention, completion and next-episode conversion only with actual analytics.

## Current evidence
Free LTX-2.3 community demo was paused. Official LTX-2.5 trial returned an error, then explicitly reported a free ZeroGPU quota limit: 120s requested vs 48s left, retry timer displayed. No usable scene generated. No paid credits used. The production manifest has been expanded to ten continuous 5–10 minute episodes with a composite-fiction disclaimer; no generated video is claimed. GPU inference / actual voice generation and lip sync remain to be tested.
