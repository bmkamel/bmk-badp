$Root='C:\BMKVideoStudio\v2'
nvidia-smi --query-gpu=name,memory.total --format=csv
$checks=@{
 'tools python'="$Root\tools\.venv\Scripts\python.exe";
 'LatentSync unet'="$Root\LatentSync\checkpoints\latentsync_unet.pt";
 'Wan 1.3B'="$Root\ComfyUI_windows_portable\ComfyUI\models\diffusion_models\wan2.1_t2v_1.3B_fp16.safetensors";
 'LivePortrait'="$Root\LivePortrait\inference.py"}
foreach($k in $checks.Keys){if(Test-Path $checks[$k]){"[PASS] $k"}else{"[FAIL] $k - $($checks[$k])"}}
& "$Root\tools\.venv\Scripts\python.exe" -c "import faster_whisper,rembg;print('[PASS] faster-whisper+rembg import')"
