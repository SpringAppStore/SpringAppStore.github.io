/* Spring App Store - configuration
 * Leave supabaseUrl / supabaseAnonKey empty to run in DEMO MODE (accounts and submissions are stored in
 * the browser only). Fill them in to enable the real Spring ID (see README.md). */
window.SPRING_CONFIG = {
  supabaseUrl: "",        // e.g. "https://abcdxyz.supabase.co"
  supabaseAnonKey: "",    // the public "anon" key (safe to publish)
  launcherUrl: "",        // optional: where people can download Spring Launcher
  github: { owner: "", repo: "", workflow: "deploy.yml", ref: "main" }  // optional: "Deploy now" button for reviewers
};
