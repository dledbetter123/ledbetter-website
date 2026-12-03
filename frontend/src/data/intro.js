// The home page's intro paragraph. It is hosted in S3 so it can be edited without redeploying:
// update s3://davidamosledbetter-portfolio/intro.txt and the change shows on the next page load.
// DEFAULT_INTRO is the offline fallback if the fetch fails.
export const INTRO_URL = 'https://davidamosledbetter-portfolio.s3.amazonaws.com/intro.txt';
export const DEFAULT_INTRO =
  "I train machine learning models and build multi-agent systems at Apple, and hold BS and MS degrees in Computer Science from UMBC. The work is below, and LedbetterLM at the bottom of the screen can answer questions about any of it.";
