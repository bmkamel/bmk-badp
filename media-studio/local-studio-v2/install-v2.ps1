param([switch]$SkipLatentSync,[switch]$SkipWan,[switch]$SkipLivePortrait)
$ErrorActionPreference='Continue'
$Root='C:\BMKVideoStudio\v2'; New-Item -ItemType Directory -Force $Root|Out-Null
$Log="$Root\install-v2.log"
function Log($m){$t="[$(Get-Date -Format s)] $m";Write-Host $t;Add-Content $Log $t}
function Run($name,$cmd){Log "=== $name ===";Log $cmd;cmd /c "$cmd >> `"$Log`" 2>&1";if($LASTEXITCODE -ne 0){Log "FAILED $name exit $LASTEXITCODE (continuing; see log)";return $false};Log "OK $name";return $true}
# Refresh PATH
$env:Path=[Environment]::GetEnvironmentVariable('Path','Machine')+';'+[Environment]::GetEnvironmentVariable('Path','User')
Log "GPU:"; nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv 2>&1 | ForEach-Object{Log $_}
Log "WARNING: LatentSync 1.5 official min 8GB VRAM, Wan2.1 1.3B official 8.19GB; this PC has 6GB. Low-res/offload settings are experimental and may OOM."
# Tools venv (faster-whisper, rembg CPU, Kokoro EN, Piper)
if(!(Test-Path "$Root\tools\.venv\Scripts\python.exe")){Run 'tools venv' "py -3.10 -m venv `"$Root\tools\.venv`""}
$TP="$Root\tools\.venv\Scripts\python.exe"
Run 'pip pins' "`"$TP`" -m pip install --upgrade pip<25 setuptools<76 wheel"
Run 'faster-whisper+rembg' "`"$TP`" -m pip install faster-whisper rembg onnxruntime"
Run 'kokoro+piper' "`"$TP`" -m pip install kokoro piper-tts soundfile"
Run 'whisper model small' "`"$TP`" -c `"from faster_whisper import WhisperModel; WhisperModel('small',device='cpu',compute_type='int8')`""
Run 'rembg birefnet-lite' "`"$TP`" -c `"from rembg import new_session; new_session('birefnet-general-lite')`""
# LatentSync 1.5
if(!$SkipLatentSync){
 if(!(Test-Path "$Root\LatentSync\.git")){Run 'clone LatentSync' "git clone https://github.com/bytedance/LatentSync.git `"$Root\LatentSync`""}
 if(!(Test-Path "$Root\LatentSync\.venv\Scripts\python.exe")){Run 'latentsync venv' "py -3.10 -m venv `"$Root\LatentSync\.venv`""}
 $LP="$Root\LatentSync\.venv\Scripts\python.exe"
 Run 'latentsync torch' "`"$LP`" -m pip install torch==2.5.1 torchvision==0.20.1 torchaudio==2.5.1 --index-url https://download.pytorch.org/whl/cu121"
 Run 'latentsync req' "`"$LP`" -m pip install -r `"$Root\LatentSync\requirements.txt`" huggingface-hub"
 Run 'latentsync weights' "`"$LP`" -c `"from huggingface_hub import hf_hub_download; [hf_hub_download('ByteDance/LatentSync-1.5',f,local_dir=r'$Root\LatentSync\checkpoints') for f in ['latentsync_unet.pt','whisper/tiny.pt']]`""
}
# ComfyUI portable + Wan2.1 1.3B fp8 text encoder
if(!$SkipWan){
 $Comfy="$Root\ComfyUI_windows_portable"
 if(!(Test-Path "$Comfy\python_embeded\python.exe")){
   Run 'download ComfyUI portable' "curl -L -o `"$Root\comfyui.7z`" https://github.com/comfyanonymous/ComfyUI/releases/latest/download/ComfyUI_windows_portable_nvidia.7z"
   Run 'extract ComfyUI' "tar -xf `"$Root\comfyui.7z`" -C `"$Root`""
 }
 $M="$Comfy\ComfyUI\models"; @('diffusion_models','text_encoders','vae','clip_vision')|%{New-Item -ItemType Directory -Force "$M\$_"|Out-Null}
 $base='https://huggingface.co/Comfy-Org/Wan_2.1_ComfyUI_repackaged/resolve/main/split_files'
 if(!(Test-Path "$M\diffusion_models\wan2.1_t2v_1.3B_fp16.safetensors")){Run 'Wan 1.3B' "curl -L -o `"$M\diffusion_models\wan2.1_t2v_1.3B_fp16.safetensors`" $base/diffusion_models/wan2.1_t2v_1.3B_fp16.safetensors"}
 if(!(Test-Path "$M\text_encoders\umt5_xxl_fp8_e4m3fn_scaled.safetensors")){Run 'UMT5 fp8' "curl -L -o `"$M\text_encoders\umt5_xxl_fp8_e4m3fn_scaled.safetensors`" $base/text_encoders/umt5_xxl_fp8_e4m3fn_scaled.safetensors"}
 if(!(Test-Path "$M\vae\wan_2.1_vae.safetensors")){Run 'Wan VAE' "curl -L -o `"$M\vae\wan_2.1_vae.safetensors`" $base/vae/wan_2.1_vae.safetensors"}
 Log "Wan 6GB settings: 480x480 or 640x360, 33 frames, fp8 weight_dtype, --lowvram, close other GPU apps. Official need is 8.19GB."
}
# LivePortrait
if(!$SkipLivePortrait){
 if(!(Test-Path "$Root\LivePortrait\.git")){Run 'clone LivePortrait' "git clone https://github.com/KlingTeam/LivePortrait.git `"$Root\LivePortrait`""}
 Log "LivePortrait code/weights MIT, BUT InsightFace detector models non-commercial: replace detector before commercial use."
}
Log "DONE v2. Run verify-v2.ps1. Log: $Log"
