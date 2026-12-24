# Google Cloud GPU pilot

This is an opt-in, one-hour GPU pilot for the first short cartoon/animated scene. It provisions one Compute Engine G2 VM with one NVIDIA L4 GPU in Dammam (`me-central2-a` by default), using Google's current PyTorch 2.9 / CUDA 12.9 / Ubuntu 24.04 Deep Learning VM image family. The G2 `g2-standard-4` has 4 vCPUs, 16 GB host RAM and one L4 with 24 GB GPU memory. Capacity and quota must be available in the selected zone.

**The VM is billable. This folder does not create a Google Cloud resource by itself.** No credentials or project are embedded. The deployment script requires both a project ID and a long explicit confirmation token. It automatically deletes the VM and its boot disk after one hour, but this is not a complete billing cap: network egress, other resources, taxes, and any user-created resources may still incur charges. Check the exact estimate shown by Google Cloud before authorizing creation.

## Why this pilot

A small, time-limited GPU VM is enough to validate installation and render one short scene. It is not a promise that a 5–10 minute episode will fit or finish in one hour. Model weights, revisions and commercial terms still need review. Do not download model weights until their licenses have been checked.

## Before launch

1. Open Google Cloud Console > Billing and confirm which billing account/project will be used.
2. Confirm an acceptable spend ceiling for a single one-hour pilot. Google's budgets and alerts are notifications, not a hard spending stop.
3. In Cloud Shell, select the intended project with `gcloud config set project PROJECT_ID`.
4. Verify the GPU quota and G2 availability in `me-central2-a` or `me-central2-c`. Google lists both zones for G2/L4, but availability and quota increases are not guaranteed.
5. Check the configuration in the Google Cloud Pricing Calculator (region, G2 VM, boot disk and one hour of use). The launch script does not calculate or display a price. Continue only if the estimate shown in the calculator is acceptable.

## Launch

Upload or clone this repository into Cloud Shell, then:

```sh
export GOOGLE_CLOUD_PROJECT="your-project-id"
export BMK_GCP_DEPLOY_CONFIRM="CREATE_ONE_HOUR_BILLABLE_GPU_VM"
bash deployment/gcp/create_gpu_vm.sh
```

The script creates VM `bmk-media-pilot` with a one-hour maximum runtime and deletion at the limit. Driver/CUDA are supplied by the named Deep Learning VM image family. The VM does not install ComfyUI, download model weights, or expose a ComfyUI port; those are subsequent steps after GPU verification and license review.

Connect after the driver initialization completes:

```sh
gcloud compute ssh bmk-media-pilot --zone=me-central2-a --project="$GOOGLE_CLOUD_PROJECT"
nvidia-smi
python3 -c 'import torch; print(torch.__version__, torch.cuda.is_available())'
```

If using another zone, set `GOOGLE_CLOUD_ZONE` and use that same zone in the SSH command. An instance with public SSH access should be protected with Google Cloud OS Login/IAP and restrictive firewall rules. Do not open ComfyUI's port to the public internet.

## Delete early

```sh
gcloud compute instances delete bmk-media-pilot --zone=me-central2-a --project="$GOOGLE_CLOUD_PROJECT" --quiet
```

Deleting the VM also deletes its boot disk. Export any wanted files before the one-hour limit; this pilot is intentionally disposable. Persistent disks, snapshots and storage buckets can continue to cost money even after a VM stops.

## Checks and known limits

- Check current prices in the [Google Cloud Pricing Calculator](https://cloud.google.com/products/calculator) immediately before launch; location and usage affect the total.
- Check [GPU locations and zones](https://docs.cloud.google.com/compute/docs/regions-zones/gpu-regions-zones) and current quotas.
- G2 provides an NVIDIA L4 with 24 GB GPU memory; this does not establish that every listed video model fits or runs at production quality.
- Free trial credit is not assumed. Do not enable billing or use trial credit without the owner's explicit cost approval.
- The current execution environment cannot authenticate to the owner's Google Cloud project. Deployment must be initiated in the owner's authenticated Cloud Shell or a properly connected Google Cloud integration.
