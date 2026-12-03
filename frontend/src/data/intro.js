// The home page's intro paragraph. It is hosted in S3 so it can be edited without redeploying:
// update s3://davidamosledbetter-portfolio/intro.txt and the change shows on the next page load.
// DEFAULT_INTRO is the offline fallback if the fetch fails.
export const INTRO_URL = 'https://davidamosledbetter-portfolio.s3.amazonaws.com/intro.txt';
export const DEFAULT_INTRO =
  "I'm David Ledbetter, I'm a machine learning and full-stack software engineer at Apple, training machine learning models, and building multi-agent systems. I hold BS and MS degrees in Computer Science from UMBC. Scroll the cards below to see my projects… or ask LedbetterLM hovering below anything about my work.";
