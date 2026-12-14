// The enquiry form is open in local dev, or in a build only when PUBLIC_ENQUIRY_FORM=on. Production stays closed until release gates pass.
export const enquiryOpen = Boolean(import.meta.env.DEV) || import.meta.env.PUBLIC_ENQUIRY_FORM === 'on';

// The privacy notice stays a noindexed draft, out of the sitemap, and fails check:release until the owner and a
// qualified reviewer approve its final wording. Record that approval in docs/owner-confirmations.md before flipping.
export const privacyApproved = false;
