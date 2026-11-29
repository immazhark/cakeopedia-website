// The enquiry form is open in local dev, or in a build only when PUBLIC_ENQUIRY_FORM=on. Production stays closed until release gates pass.
export const enquiryOpen = Boolean(import.meta.env.DEV) || import.meta.env.PUBLIC_ENQUIRY_FORM === 'on';
