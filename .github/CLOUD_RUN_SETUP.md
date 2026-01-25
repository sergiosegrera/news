# Cloud Run Deployment Setup

This guide will help you set up GCP Cloud Run deployment via GitHub Actions.

## Prerequisites

- A GCP project with billing enabled
- GitHub repository with admin access

## Step 1: Enable Required GCP APIs

```bash
gcloud services enable \
  run.googleapis.com \
  containerregistry.googleapis.com \
  artifactregistry.googleapis.com \
  iamcredentials.googleapis.com
```

## Step 2: Create Artifact Registry Repository

```bash
# Set your project ID
export PROJECT_ID="your-project-id"
export REGION="us-central1"
export REPO_NAME="news-api"

gcloud artifacts repositories create $REPO_NAME \
  --repository-format=docker \
  --location=$REGION \
  --project=$PROJECT_ID
```

## Step 3: Set Up Workload Identity Federation (Recommended)

This is more secure than using service account keys.

### 3.1: Create Service Account

```bash
export SERVICE_ACCOUNT_NAME="github-actions-deployer"

gcloud iam service-accounts create $SERVICE_ACCOUNT_NAME \
  --display-name="GitHub Actions Deployer" \
  --project=$PROJECT_ID
```

### 3.2: Grant Required Permissions

```bash
export SERVICE_ACCOUNT_EMAIL="${SERVICE_ACCOUNT_NAME}@${PROJECT_ID}.iam.gserviceaccount.com"

# Grant Cloud Run Admin role
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role="roles/run.admin"

# Grant Storage Admin (for container images)
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role="roles/storage.admin"

# Grant Artifact Registry Writer
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role="roles/artifactregistry.writer"

# Grant Service Account User (required for Cloud Run)
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member="serviceAccount:${SERVICE_ACCOUNT_EMAIL}" \
  --role="roles/iam.serviceAccountUser"
```

### 3.3: Create Workload Identity Pool

```bash
export WORKLOAD_IDENTITY_POOL="github-pool"
export WORKLOAD_IDENTITY_PROVIDER="github-provider"
export GITHUB_REPO="your-github-username/your-repo-name"

# Create pool
gcloud iam workload-identity-pools create $WORKLOAD_IDENTITY_POOL \
  --location="global" \
  --display-name="GitHub Actions Pool" \
  --project=$PROJECT_ID

# Create provider
gcloud iam workload-identity-pools providers create-oidc $WORKLOAD_IDENTITY_PROVIDER \
  --location="global" \
  --workload-identity-pool=$WORKLOAD_IDENTITY_POOL \
  --display-name="GitHub Provider" \
  --attribute-mapping="google.subject=assertion.sub,attribute.actor=assertion.actor,attribute.repository=assertion.repository" \
  --issuer-uri="https://token.actions.githubusercontent.com" \
  --project=$PROJECT_ID

# Allow GitHub repo to use the service account
gcloud iam service-accounts add-iam-policy-binding $SERVICE_ACCOUNT_EMAIL \
  --role="roles/iam.workloadIdentityUser" \
  --member="principalSet://iam.googleapis.com/projects/$(gcloud projects describe $PROJECT_ID --format='value(projectNumber)')/locations/global/workloadIdentityPools/${WORKLOAD_IDENTITY_POOL}/attribute.repository/${GITHUB_REPO}" \
  --project=$PROJECT_ID
```

### 3.4: Get Workload Identity Provider Name

```bash
gcloud iam workload-identity-pools providers describe $WORKLOAD_IDENTITY_PROVIDER \
  --location="global" \
  --workload-identity-pool=$WORKLOAD_IDENTITY_POOL \
  --format="value(name)" \
  --project=$PROJECT_ID
```

This will output something like:
```
projects/123456789/locations/global/workloadIdentityPools/github-pool/providers/github-provider
```

## Step 4: Configure GitHub Secrets

Go to your GitHub repository → Settings → Secrets and variables → Actions → New repository secret

Add the following secrets:

1. **GCP_PROJECT_ID**
   - Value: Your GCP project ID (e.g., `my-project-123`)

2. **GCP_WORKLOAD_IDENTITY_PROVIDER**
   - Value: The full provider name from Step 3.4
   - Example: `projects/123456789/locations/global/workloadIdentityPools/github-pool/providers/github-provider`

3. **GCP_SERVICE_ACCOUNT**
   - Value: Your service account email
   - Example: `github-actions-deployer@my-project-123.iam.gserviceaccount.com`

## Step 5: Update Workflow Configuration (Optional)

In [.github/workflows/deploy-cloud-run.yml](workflows/deploy-cloud-run.yml), you can customize:

- `SERVICE_NAME`: Name of your Cloud Run service (default: `news-api`)
- `REGION`: GCP region (default: `us-central1`)
- `--allow-unauthenticated`: Remove this flag if you want authenticated-only access
- `--port 3000`: Change if your app uses a different port

## Step 6: Test Deployment

Push to the `main` branch and the workflow will automatically:
1. Build the Docker image
2. Push to Artifact Registry
3. Deploy to Cloud Run

## Alternative: Using Service Account Keys (Less Secure)

If you prefer using service account keys instead of Workload Identity Federation:

```bash
# Create a key
gcloud iam service-accounts keys create key.json \
  --iam-account=$SERVICE_ACCOUNT_EMAIL

# Base64 encode the key
cat key.json | base64
```

Then modify the workflow to use:
```yaml
- name: Authenticate to Google Cloud
  uses: google-github-actions/auth@v2
  with:
    credentials_json: ${{ secrets.GCP_SERVICE_ACCOUNT_KEY }}
```

And add the base64-encoded key as the `GCP_SERVICE_ACCOUNT_KEY` GitHub secret.

## Troubleshooting

### Build Context Issues
If the Docker build fails, ensure the Dockerfile context is correct. The workflow builds from the repository root with `-f apps/be/Dockerfile`.

### Permission Errors
Make sure the service account has all required roles. You can check with:
```bash
gcloud projects get-iam-policy $PROJECT_ID \
  --flatten="bindings[].members" \
  --format="table(bindings.role)" \
  --filter="bindings.members:$SERVICE_ACCOUNT_EMAIL"
```

### Cloud Run Service Not Found
The first deployment will create the service. Subsequent deployments will update it.

## Viewing Logs

```bash
# View Cloud Run logs
gcloud run services logs read $SERVICE_NAME --region=$REGION

# View GitHub Actions logs
# Go to your repository → Actions tab
```
