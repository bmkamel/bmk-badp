#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${GOOGLE_CLOUD_PROJECT:-}"
ZONE="${GOOGLE_CLOUD_ZONE:-me-central2-a}"
VM_NAME="${GOOGLE_CLOUD_VM_NAME:-bmk-media-pilot}"
CONFIRM="${BMK_GCP_DEPLOY_CONFIRM:-}"

if [[ -z "$PROJECT_ID" ]]; then
  echo "Set GOOGLE_CLOUD_PROJECT to the project you intend to bill." >&2
  exit 2
fi

if [[ "$CONFIRM" != "CREATE_ONE_HOUR_BILLABLE_GPU_VM" ]]; then
  echo "No resource created. To authorize this script, set:" >&2
  echo "BMK_GCP_DEPLOY_CONFIRM=CREATE_ONE_HOUR_BILLABLE_GPU_VM" >&2
  exit 2
fi

if ! command -v gcloud >/dev/null 2>&1; then
  echo "Google Cloud CLI (gcloud) is required; use authenticated Google Cloud Shell." >&2
  exit 2
fi

if [[ ! "$ZONE" =~ ^me-central2-[ac]$ ]]; then
  echo "Pilot zone must be me-central2-a or me-central2-c (G2/L4 availability is listed there)." >&2
  exit 2
fi

ACTIVE_ACCOUNT="$(gcloud auth list --filter=status:ACTIVE --format='value(account)' | head -n1)"
if [[ -z "$ACTIVE_ACCOUNT" ]]; then
  echo "No active Google Cloud account. Authenticate in Cloud Shell first." >&2
  exit 2
fi

echo "About to create one billable G2 VM:"
echo "  Project: $PROJECT_ID"
echo "  Zone:    $ZONE"
echo "  VM:      $VM_NAME"
echo "  Type:    g2-standard-4 (1 NVIDIA L4, 24 GB GPU memory)"
echo "  Image:   PyTorch 2.9 / CUDA 12.9 / Ubuntu 24.04"
echo "  Runtime: maximum 1 hour, then VM and boot disk are deleted"
echo
echo "This is NOT a total billing cap. Check the current Google Cloud estimate first."
echo "If you do not accept charges, press Ctrl+C now."
read -r -p "Type the exact project ID to continue: " typed_project
if [[ "$typed_project" != "$PROJECT_ID" ]]; then
  echo "Project confirmation did not match. No resource created." >&2
  exit 2
fi

gcloud compute instances create "$VM_NAME" \
  --project="$PROJECT_ID" \
  --zone="$ZONE" \
  --machine-type=g2-standard-4 \
  --image-family=pytorch-2-9-cu129-ubuntu-2404-nvidia-580 \
  --image-project=deeplearning-platform-release \
  --boot-disk-size=200GB \
  --boot-disk-type=pd-balanced \
  --boot-disk-auto-delete \
  --maintenance-policy=TERMINATE \
  --max-run-duration=1h \
  --instance-termination-action=DELETE \
  --labels=app=bmk-media-pilot,managed-by=manual

echo
echo "VM request submitted. Verify driver readiness with:"
echo "gcloud compute ssh $VM_NAME --zone=$ZONE --project=$PROJECT_ID --command='nvidia-smi'"
echo "To delete before the one-hour limit:"
echo "gcloud compute instances delete $VM_NAME --zone=$ZONE --project=$PROJECT_ID --quiet"
