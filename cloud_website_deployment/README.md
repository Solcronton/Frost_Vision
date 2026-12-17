# Cloud & Website Deployment Engineer

**Input:** the browser files in `site/`, plus model output from the other roles.  
**Output:** a static website ZIP with `index.html` at its root. No account, server, API key, or AWS payment is needed to run it locally.

## Where AWS fits

We download NOAA's historical observations from its [public AWS S3 archive](https://registry.opendata.aws/noaa-isd/), train locally, and package the dashboard as static files. AWS Amplify Hosting is the proposed public deployment target. **This package does not create a live AWS site.** Do not describe a localhost demo as Amplify hosting.

For a read-only source demo with AWS CLI installed, from the project root run:

```powershell
python cloud_website_deployment/s3_source_demo.py
```

This uses an unsigned AWS CLI call to download one public NOAA CSV and checks the station and visibility columns; no login or cloud writes. It does not touch the training data. You can show the command and downloaded observation in a demo, alongside a real AWS deployment if your team has published one. Confirm with organizers if relying on public S3 use alone rather than a hosted demo.

## Publish only if your team has approved cloud costs and public release

1. Open **AWS Amplify Hosting** and start a new static hosting app. Use the [manual-deployment instructions](https://docs.aws.amazon.com/amplify/latest/userguide/manual-deploys.html) for the console version you see. Choose the option to deploy without a Git provider or upload a prebuilt site.
2. Upload **FrostVision_site.zip**, not the full project archive. On opening the ZIP, `index.html` should be immediately visible. There is no framework, build command, or private environment variable.
3. Deploy and open the returned HTTPS URL in a signed-out browser. Change stations and replay cases, and confirm actual values and the metrics table load on desktop and mobile. A blank page usually means a missing asset or zipped parent folder; check the browser console and ZIP layout.
4. Record the actual deployment URL and AWS workflow in the demo. Check billing before publishing. After the judging window, remove unused resources if the team no longer needs them.

Build a fresh site ZIP from the project root after regenerating both models: `python cloud_website_deployment/package.py`.
